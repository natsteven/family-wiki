import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { uniqueSlug } from "../lib/slug";

// One-off importer for a specific GEDCOM export. Imports only the blood
// relatives of a hardcoded root individual plus their spouses (not the
// spouses' own extended families) -- see prisma/schema.prisma and the
// project plan for why: this file has two intermarried family lines and
// only one should be imported.
const ROOT_INDI_XREF = "@35755656@"; // Samuel James Steven

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

interface GedcomLine {
  level: number;
  xref: string | null;
  tag: string;
  value: string;
}

function parseGedcomLines(raw: string): GedcomLine[] {
  const lines: GedcomLine[] = [];
  for (const rawLine of raw.split(/\r\n|\r|\n/)) {
    if (!rawLine.trim()) continue;
    const m = rawLine.match(/^(\d+) (@[^@]+@ )?(\S+)(?: (.*))?$/);
    if (!m) continue;
    const [, levelStr, xrefPart, tag, value] = m;
    lines.push({
      level: Number(levelStr),
      xref: xrefPart ? xrefPart.trim() : null,
      tag,
      value: value ?? "",
    });
  }
  return lines;
}

type Record_ = GedcomLine[]; // the level-0 line plus all its children, flat

function splitRecords(lines: GedcomLine[]): Map<string, Record_> {
  const records = new Map<string, Record_>();
  let current: Record_ | null = null;
  let currentXref: string | null = null;

  for (const line of lines) {
    if (line.level === 0) {
      if (current && currentXref) records.set(currentXref, current);
      current = [line];
      currentXref = line.xref;
    } else if (current) {
      current.push(line);
    }
  }
  if (current && currentXref) records.set(currentXref, current);
  return records;
}

function firstChildValue(
  record: Record_,
  path: string[],
): string | null {
  // path is a sequence of tags at increasing levels, e.g. ["BIRT", "DATE"]
  const baseLevel = record[0].level;
  let searchStart = 1;
  let searchLevel = baseLevel + 1;

  for (let p = 0; p < path.length; p++) {
    let found = -1;
    for (let i = searchStart; i < record.length; i++) {
      const line = record[i];
      if (line.level < searchLevel) break; // left the parent's scope
      if (line.level === searchLevel && line.tag === path[p]) {
        found = i;
        break;
      }
    }
    if (found === -1) return null;
    if (p === path.length - 1) return record[found].value;
    searchStart = found + 1;
    searchLevel = record[found].level + 1;
  }
  return null;
}

function resolveNote(
  noteRecords: Map<string, Record_>,
  xref: string,
): string | null {
  const rec = noteRecords.get(xref);
  if (!rec) return null;
  const parts: string[] = [];
  if (rec[0].value) parts.push(rec[0].value);
  for (const line of rec) {
    if (line.level === 1 && (line.tag === "CONT" || line.tag === "CONC")) {
      parts.push(line.value);
    }
  }
  return parts.join(" ").trim() || null;
}

function parseGedcomDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // MM/DD/YYYY or M/D/YYYY
  let m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const [, mo, day, year] = m;
    return new Date(Number(year), Number(mo) - 1, Number(day));
  }

  // MM/DD/YY or M/D/YY -- ambiguous century. Use a sliding window: if the
  // 2-digit year is <= current 2-digit year, treat it as 20XX (recent
  // births, e.g. "01/23/25" = 2025), otherwise 19XX.
  m = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (m) {
    const [, mo, day, yy] = m;
    const yyNum = Number(yy);
    const currentYY = new Date().getFullYear() % 100;
    const century = yyNum <= currentYY ? 2000 : 1900;
    return new Date(century + yyNum, Number(mo) - 1, Number(day));
  }

  // bare 4-digit year
  m = trimmed.match(/^(\d{4})$/);
  if (m) {
    return new Date(Number(m[1]), 0, 1);
  }

  console.warn(`  ! could not parse date: "${raw}"`);
  return null;
}

function nameOf(record: Record_): string {
  const nameLine = record.find((l) => l.level === 1 && l.tag === "NAME");
  if (!nameLine) return "(unnamed)";
  return nameLine.value.replace(/\//g, "").replace(/\s+/g, " ").trim();
}

function famMembers(
  famRecords: Map<string, Record_>,
  fxref: string,
): { husb: string | null; wife: string | null; chil: string[] } {
  const rec = famRecords.get(fxref);
  if (!rec) return { husb: null, wife: null, chil: [] };
  let husb: string | null = null;
  let wife: string | null = null;
  const chil: string[] = [];
  for (const line of rec) {
    if (line.level !== 1) continue;
    if (line.tag === "HUSB") husb = line.value;
    else if (line.tag === "WIFE") wife = line.value;
    else if (line.tag === "CHIL") chil.push(line.value);
  }
  return { husb, wife, chil };
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    throw new Error("Usage: tsx scripts/import-gedcom.ts <path-to-ged-file>");
  }

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) {
    throw new Error("No ADMIN user found -- run `npm run seed` first.");
  }

  const raw = readFileSync(filePath, "utf-8");
  const lines = parseGedcomLines(raw);
  const allRecords = splitRecords(lines);

  const indiRecords = new Map<string, Record_>();
  const famRecords = new Map<string, Record_>();
  const noteRecords = new Map<string, Record_>();

  for (const [xref, rec] of allRecords) {
    const type = rec[0].tag;
    if (type === "INDI") indiRecords.set(xref, rec);
    else if (type === "FAM") famRecords.set(xref, rec);
    else if (type === "NOTE") noteRecords.set(xref, rec);
  }

  console.log(
    `Parsed ${indiRecords.size} individuals, ${famRecords.size} families, ${noteRecords.size} notes.`,
  );

  if (!indiRecords.has(ROOT_INDI_XREF)) {
    throw new Error(
      `Root individual ${ROOT_INDI_XREF} not found in this GEDCOM file.`,
    );
  }

  // BFS from root: FAMC (parents) and FAMS/CHIL (own family) are blood
  // traversal; spouses from FAMS are included as leaves, not traversed.
  const blood = new Set<string>();
  const marriedIn = new Set<string>();
  const queue: string[] = [ROOT_INDI_XREF];

  while (queue.length > 0) {
    const cur = queue.pop()!;
    if (blood.has(cur) || !indiRecords.has(cur)) continue;
    blood.add(cur);

    const rec = indiRecords.get(cur)!;
    for (const line of rec) {
      if (line.level !== 1) continue;
      if (line.tag === "FAMC") {
        const { husb, wife, chil } = famMembers(famRecords, line.value);
        for (const member of [husb, wife, ...chil]) {
          if (member && !blood.has(member)) queue.push(member);
        }
      } else if (line.tag === "FAMS") {
        const { husb, wife, chil } = famMembers(famRecords, line.value);
        const spouse = husb === cur ? wife : husb;
        if (spouse && !blood.has(spouse)) marriedIn.add(spouse);
        for (const child of chil) {
          if (child && !blood.has(child)) queue.push(child);
        }
      }
    }
  }

  const inScope = new Set([...blood, ...marriedIn]);
  console.log(
    `In scope: ${blood.size} blood relatives + ${marriedIn.size} married-in spouses = ${inScope.size} unique people.`,
  );

  // --- Import people ---
  const xrefToPersonId = new Map<string, string>();

  for (const xref of inScope) {
    const rec = indiRecords.get(xref)!;
    const name = nameOf(rec);

    const birthDateRaw = firstChildValue(rec, ["BIRT", "DATE"]);
    const birthDate = birthDateRaw ? parseGedcomDate(birthDateRaw) : null;

    const residenceRaw = firstChildValue(rec, ["RESI", "PLAC"]);
    const residence = residenceRaw
      ? residenceRaw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .join(", ")
      : null;

    const noteXref = firstChildValue(rec, ["NOTE"]);
    const bio = noteXref ? resolveNote(noteRecords, noteXref) : null;

    const slug = await uniqueSlug(
      name,
      async (candidate) =>
        (await prisma.person.findUnique({ where: { slug: candidate } })) !== null,
      "person",
    );

    const person = await prisma.$transaction(async (tx) => {
      const page = await tx.page.create({
        data: {
          title: name,
          slug,
          bodyMarkdown: bio ?? "",
          authorId: admin.id,
        },
      });
      return tx.person.create({
        data: { name, slug, birthDate, residence, pageId: page.id },
      });
    });
    xrefToPersonId.set(xref, person.id);
    console.log(`  created Person: ${name}`);
  }

  // --- Import relationships ---
  let spouseCount = 0;
  let parentCount = 0;

  for (const [fxref, rec] of famRecords) {
    const { husb, wife, chil } = famMembers(famRecords, fxref);
    void rec;

    if (husb && wife && inScope.has(husb) && inScope.has(wife)) {
      const personAId = xrefToPersonId.get(husb)!;
      const personBId = xrefToPersonId.get(wife)!;
      await prisma.relationship
        .create({ data: { personAId, personBId, type: "SPOUSE_OF" } })
        .catch(() => {});
      spouseCount++;
    }

    for (const parentXref of [husb, wife]) {
      if (!parentXref || !inScope.has(parentXref)) continue;
      for (const childXref of chil) {
        if (!inScope.has(childXref)) continue;
        const personAId = xrefToPersonId.get(parentXref)!;
        const personBId = xrefToPersonId.get(childXref)!;
        await prisma.relationship
          .create({ data: { personAId, personBId, type: "PARENT_OF" } })
          .catch(() => {});
        parentCount++;
      }
    }
  }

  console.log(
    `\nDone. Created ${inScope.size} people, ${spouseCount} spouse relationships, ${parentCount} parent/child relationships.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
