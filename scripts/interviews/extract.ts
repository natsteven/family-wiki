// Step 1: pull Apple's on-device transcript out of Voice Memos recordings.
//
// Usage:
//   npx tsx scripts/interviews/extract.ts --out <dir> <id>=<audio file> [...]
//
// Example:
//   npx tsx scripts/interviews/extract.ts --out interviews/Alison/transcripts \
//     p1="interviews/Alison/Alision interview p1.qta" \
//     p2a="interviews/Alison/Alison interview p2.1 (phone).qta"
//
// Writes <out>/<id>.json (segments with timestamps, no speakers yet) and
// <out>/<id>.md (readable transcript). Reads the audio files, never changes them.

import path from "node:path";
import {
  parseArgs,
  readAppleTranscript,
  segmentWords,
  transcriptMarkdown,
  writeOutput,
  type Transcript,
} from "./lib";

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const outDir = flags.out?.[0];
  if (!outDir || positional.length === 0) {
    throw new Error(
      "Usage: npx tsx scripts/interviews/extract.ts --out <dir> <id>=<audio file> [...]",
    );
  }

  for (const pair of positional) {
    const eq = pair.indexOf("=");
    if (eq <= 0) throw new Error(`Expected <id>=<audio file>, got: ${pair}`);
    const id = pair.slice(0, eq);
    const file = pair.slice(eq + 1);

    console.log(`${id}: reading ${file}`);
    const apple = await readAppleTranscript(file);
    if (!apple) {
      console.warn(
        `  no Voice Memos transcript in this file. Open it in Voice Memos and ` +
          `choose "View Transcript" to have Apple create one, then re-run.`,
      );
      continue;
    }

    const segments = segmentWords(apple.words);
    const transcript: Transcript = {
      source: path.basename(file),
      id,
      locale: apple.locale,
      durationSeconds: apple.words[apple.words.length - 1].end,
      segments,
    };
    console.log(`  ${apple.words.length} words, ${segments.length} segments`);

    await writeOutput(path.join(outDir, `${id}.json`), JSON.stringify(transcript, null, 2));
    await writeOutput(
      path.join(outDir, `${id}.md`),
      transcriptMarkdown(transcript, `Transcript ${id}`),
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
