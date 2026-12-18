// Step 3: build one person's dialogue script across several interviews.
//
// Lists everything the person said, in order, each turn preceded by the
// question or remark that prompted it, with [<id> <time>] references back to
// the recording.
//
// Usage:
//   npx tsx scripts/interviews/person-script.ts --person "Alison Steven" \
//     --out interviews/Alison/alison-steven.dialogue.md \
//     interviews/Alison/transcripts/p1.json interviews/Alison/transcripts/p2a.json [...]

import { formatTime, parseArgs, readTranscript, toTurns, writeOutput } from "./lib";

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const person = flags.person?.[0];
  const out = flags.out?.[0];
  if (!person || !out || positional.length === 0) {
    throw new Error(
      'Usage: person-script.ts --person "Name" --out <file.md> <transcript.json> [...]',
    );
  }

  const lines = [
    `# ${person}: interview dialogue`,
    "",
    "Everything this person says in the recordings below, with the question that " +
      "prompted it. Speaker labels were inferred from the text, and the " +
      "words come from automatic transcription, so names and places may be misspelt.",
    "",
  ];
  let total = 0;

  for (const file of positional) {
    const t = await readTranscript(file);
    if (!t.segments.some((s) => s.speaker)) {
      throw new Error(`${file} has no speaker labels yet; label it with set-speakers.ts first.`);
    }
    const turns = toTurns(t.segments);
    lines.push(`## ${t.id}: ${t.source} (${formatTime(t.durationSeconds)})`, "");

    turns.forEach((turn, k) => {
      if (turn.speaker !== person) return;
      const prompt = turns[k - 1];
      if (prompt && prompt.speaker !== person) {
        lines.push(`> **${prompt.speaker ?? "Unknown"}:** ${prompt.text}`, "");
      }
      lines.push(`[${t.id} ${formatTime(turn.start)}] ${turn.text}`, "");
      total += turn.text.split(/\s+/).length;
    });
  }

  if (total === 0) {
    throw new Error(`No turns labelled "${person}". Check the name matches the --map used in set-speakers.ts.`);
  }
  console.log(`${person}: ${total} words`);
  await writeOutput(out, lines.join("\n"));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
