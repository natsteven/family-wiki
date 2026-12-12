import { prisma } from "@/lib/db";
import type { Prisma } from "@/app/generated/prisma/client";

// Fields of a Person (plus its page body) that edits are logged for and
// that an admin can undo. Values travel as strings (dates as YYYY-MM-DD) or
// null.
export const PERSON_EDIT_FIELDS = [
  "name",
  "nickname",
  "birthDate",
  "deathDate",
  "birthPlace",
  "residence",
  "bio",
  "ownWords",
  "photoMediaId",
  "bodyMarkdown",
] as const;
export type PersonEditField = (typeof PERSON_EDIT_FIELDS)[number];
export type PersonChanges = Partial<Record<PersonEditField, string | null>>;

export const FIELD_LABELS: Record<PersonEditField, string> = {
  name: "Name",
  nickname: "Known as",
  birthDate: "Birth date",
  deathDate: "Death date",
  birthPlace: "Birthplace",
  residence: "Lives in",
  bio: "Bio",
  ownWords: "In their own words",
  photoMediaId: "Photo",
  bodyMarkdown: "Page text",
};

type PersonWithPage = Prisma.PersonGetPayload<{ include: { page: true } }>;

function dateString(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function currentValue(person: PersonWithPage, field: PersonEditField): string | null {
  switch (field) {
    case "birthDate":
      return dateString(person.birthDate);
    case "deathDate":
      return dateString(person.deathDate);
    case "bodyMarkdown":
      return person.page.bodyMarkdown;
    default:
      return person[field];
  }
}

/** Empty strings become null so "cleared" is one value, not two. */
export function normalize(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Apply `changes` to a Person (and its page body) inside a transaction and
 * write one PersonEdit row per field that actually changed. Fields not
 * present in `changes` are left alone. Returns the fields that changed.
 */
export async function applyPersonChanges(
  personId: string,
  changes: PersonChanges,
  editorId: string,
  source: "welcome" | "edit" | "undo",
): Promise<PersonEditField[]> {
  return prisma.$transaction(async (tx) => {
    const person = await tx.person.findUniqueOrThrow({
      where: { id: personId },
      include: { page: true },
    });

    const changed: { field: PersonEditField; oldValue: string | null; newValue: string | null }[] = [];
    for (const field of PERSON_EDIT_FIELDS) {
      if (!(field in changes)) continue;
      const oldValue = currentValue(person, field);
      // The page body keeps its whitespace; everything else is trimmed.
      const newValue =
        field === "bodyMarkdown" ? (changes[field] ?? "") : normalize(changes[field]);
      if (field === "name" && !newValue) continue; // a name can't be cleared
      if ((oldValue ?? null) !== (newValue ?? null)) {
        changed.push({ field, oldValue, newValue });
      }
    }
    if (changed.length === 0) return [];

    const personData: Prisma.PersonUpdateInput = {};
    let bodyMarkdown: string | undefined;
    for (const { field, newValue } of changed) {
      if (field === "birthDate" || field === "deathDate") {
        personData[field] = newValue ? new Date(newValue) : null;
      } else if (field === "bodyMarkdown") {
        bodyMarkdown = newValue ?? "";
      } else if (field === "photoMediaId") {
        personData.photoMedia = newValue
          ? { connect: { id: newValue } }
          : { disconnect: true };
      } else if (field === "name") {
        if (newValue) personData.name = newValue; // never cleared (skipped above)
      } else {
        personData[field] = newValue;
      }
    }

    const name = changed.find((c) => c.field === "name")?.newValue;
    if (bodyMarkdown !== undefined || name) {
      await tx.page.update({
        where: { id: person.pageId },
        data: {
          ...(bodyMarkdown !== undefined ? { bodyMarkdown } : {}),
          ...(name ? { title: name } : {}),
        },
      });
    }
    if (Object.keys(personData).length > 0) {
      await tx.person.update({ where: { id: personId }, data: personData });
    }

    await tx.personEdit.createMany({
      data: changed.map((c) => ({
        personId,
        editorId,
        field: c.field,
        oldValue: c.oldValue,
        newValue: c.newValue,
        source,
      })),
    });

    return changed.map((c) => c.field);
  });
}

/** Put a field back to the value it had before `editId`. Logged as "undo". */
export async function undoPersonEdit(editId: string, adminId: string) {
  const edit = await prisma.personEdit.findUnique({ where: { id: editId } });
  if (!edit || !PERSON_EDIT_FIELDS.includes(edit.field as PersonEditField)) {
    return null;
  }
  const field = edit.field as PersonEditField;
  if (field === "photoMediaId" && edit.oldValue) {
    const media = await prisma.media.findUnique({ where: { id: edit.oldValue } });
    if (!media) return null;
  }
  return applyPersonChanges(edit.personId, { [field]: edit.oldValue }, adminId, "undo");
}
