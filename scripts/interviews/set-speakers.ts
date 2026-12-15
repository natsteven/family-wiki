// Step 2: apply speaker labels to a transcript.
//
// Labels are worked out in a Claude Code session (see docs/interviews.md) and
// written to a small text file of segment ranges, one per line:
//
//   # comments and blank lines are ignored
//   0-3 N
//   4 A
//   5-12 A
//
// where the letter is a key given with --map. Ranges are inclusive and use the
// segment numbers `i` from the transcript .json. Later lines override earlier
// ones, so a correction can be appended at the end.
//
// Usage:
//   npx tsx scripts/interviews/set-speakers.ts \
//     --map N="Nathanael Steven" --map A="Alison Steven" [--map U=Unclear] \
//     interviews/Alison/transcripts/p1.json interviews/Alison/transcripts/p1.speakers.txt
//
// Updates the .json in place and rewrites its .md transcript.

import { readFile, writeFile } from "node:fs/promises";
import { parseArgs, readTranscript, transcriptMarkdown, writeOutput } from "./lib";

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const [transcriptFile, labelsFile] = positional;
  const maps = flags.map ?? [];
  if (!transcriptFile || !labelsFile || maps.length === 0) {
    throw new Error(
      'Usage: set-speakers.ts --map KEY="Name" [--map ...] <transcript.json> <labels.txt>',
    );
  }

  const names = new Map<string, string>();
  for (const m of maps) {
    const eq = m.indexOf("=");
    if (eq <= 0) throw new Error(`Expected --map KEY="Name", got: ${m}`);
    names.set(m.slice(0, eq), m.slice(eq + 1));
  }

  const transcript = await readTranscript(transcriptFile);
  const count = transcript.segments.length;
  const lines = (await readFile(labelsFile, "utf8")).split("\n");

  lines.forEach((raw, n) => {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) return;
    const match = /^(\d+)(?:\s*-\s*(\d+))?\s+(\S+)$/.exec(line);
    if (!match) throw new Error(`${labelsFile}:${n + 1}: can't read "${raw}"`);
    const from = Number(match[1]);
    const to = match[2] ? Number(match[2]) : from;
    const name = names.get(match[3]);
    if (!name) throw new Error(`${labelsFile}:${n + 1}: no --map for "${match[3]}"`);
    if (from > to || to >= count) {
      throw new Error(`${labelsFile}:${n + 1}: range ${from}-${to} outside 0-${count - 1}`);
    }
    for (let i = from; i <= to; i++) transcript.segments[i].speaker = name;
  });

  const unlabelled = transcript.segments.filter((s) => !s.speaker).map((s) => s.i);
  const counts = new Map<string, number>();
  for (const s of transcript.segments) {
    if (s.speaker) counts.set(s.speaker, (counts.get(s.speaker) ?? 0) + 1);
  }
  console.log(
    `${transcript.id}: ` + [...counts].map(([k, v]) => `${k} ${v}`).join(", ") +
      (unlabelled.length
        ? `; ${unlabelled.length} unlabelled (first: ${unlabelled.slice(0, 10).join(", ")})`
        : ""),
  );

  await writeFile(transcriptFile, JSON.stringify(transcript, null, 2));
  await writeOutput(
    transcriptFile.replace(/\.json$/, ".md"),
    transcriptMarkdown(transcript, `Transcript ${transcript.id}`),
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
