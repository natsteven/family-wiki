// Shared helpers for the interview pipeline (see docs/interviews.md).
//
// Voice Memos on iOS 18+ / macOS 15+ transcribes recordings on-device and
// stores the result inside the audio file itself, as JSON in a metadata item
// keyed `com.apple.VoiceMemos.tsrp`. The JSON looks like:
//
//   { "locale": {...},
//     "attributedString": {
//       "runs": ["All", 0, " right.", 1, " You're ", 2, ...],
//       "attributeTable": [{ "timeRange": [1.68, 1.98] }, ...] } }
//
// `runs` alternates text and an index into `attributeTable`, which gives the
// start/end time in seconds of that piece of text. There are no speaker labels.

import { open, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

export interface Word {
  text: string;
  start: number;
  end: number;
}

export interface Segment {
  /** Position in the recording's segment list, used as a stable reference. */
  i: number;
  start: number;
  end: number;
  text: string;
  /** Filled in by set-speakers.ts; null until then. */
  speaker: string | null;
}

export interface Transcript {
  /** Audio file name the transcript came from. */
  source: string;
  /** Short id used in output file names and citations, e.g. "p1". */
  id: string;
  locale: string | null;
  durationSeconds: number;
  segments: Segment[];
}

/**
 * Find the Voice Memos transcript JSON inside an .m4a/.qta file. Reads the
 * file in chunks so 400MB recordings don't have to fit in memory at once.
 * Returns null if the recording has no (or an empty) transcript.
 */
export async function readAppleTranscript(
  filePath: string,
): Promise<{ locale: string | null; words: Word[] } | null> {
  // The JSON object's first key varies between recordings.
  const markers = [Buffer.from('{"locale"'), Buffer.from('{"attributedString"')];
  const handle = await open(filePath, "r");
  try {
    const { size } = await handle.stat();
    const chunkSize = 8 * 1024 * 1024;
    const overlap = 64;
    let best: { locale: string | null; words: Word[] } | null = null;

    for (let offset = 0; offset < size; offset += chunkSize - overlap) {
      const length = Math.min(chunkSize, size - offset);
      const buf = Buffer.alloc(length);
      await handle.read(buf, 0, length, offset);
      for (const marker of markers) {
        let at = buf.indexOf(marker);
        while (at >= 0) {
          const parsed = await parseAt(handle, offset + at, size);
          if (parsed && (!best || parsed.words.length > best.words.length)) {
            best = parsed;
          }
          at = buf.indexOf(marker, at + 1);
        }
      }
    }
    return best && best.words.length > 0 ? best : null;
  } finally {
    await handle.close();
  }
}

async function parseAt(
  handle: Awaited<ReturnType<typeof open>>,
  position: number,
  size: number,
): Promise<{ locale: string | null; words: Word[] } | null> {
  // The JSON is the payload of an MP4 `data` atom; read until the first NUL
  // byte, which can't occur inside the UTF-8 JSON text.
  const parts: Buffer[] = [];
  const step = 1024 * 1024;
  for (let pos = position; pos < size; pos += step) {
    const buf = Buffer.alloc(Math.min(step, size - pos));
    await handle.read(buf, 0, buf.length, pos);
    const nul = buf.indexOf(0);
    if (nul >= 0) {
      parts.push(buf.subarray(0, nul));
      break;
    }
    parts.push(buf);
  }

  let data: {
    locale?: { identifier?: string };
    attributedString?: {
      runs?: unknown[];
      attributeTable?: { timeRange?: [number, number] }[];
    };
  };
  try {
    data = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    return null;
  }

  const runs = data.attributedString?.runs;
  const table = data.attributedString?.attributeTable;
  if (!Array.isArray(runs) || !Array.isArray(table)) return null;

  const words: Word[] = [];
  for (let k = 0; k + 1 < runs.length; k += 2) {
    const text = runs[k];
    const attr = runs[k + 1];
    if (typeof text !== "string" || typeof attr !== "number") continue;
    const range = table[attr]?.timeRange;
    if (!range) continue;
    words.push({ text, start: range[0], end: range[1] });
  }
  return { locale: data.locale?.identifier ?? null, words };
}

/**
 * Group words into sentence-sized segments. Speaker changes in an interview
 * almost always fall on a sentence boundary or a pause, so these are the units
 * speakers get assigned to.
 */
export function segmentWords(words: Word[], pauseSeconds = 1.2): Segment[] {
  const segments: Segment[] = [];
  let current: Word[] = [];

  const flush = () => {
    const text = current.map((w) => w.text).join("").replace(/\s+/g, " ").trim();
    if (text) {
      segments.push({
        i: segments.length,
        start: current[0].start,
        end: current[current.length - 1].end,
        text,
        speaker: null,
      });
    }
    current = [];
  };

  for (let k = 0; k < words.length; k++) {
    const word = words[k];
    current.push(word);
    const next = words[k + 1];
    const endsSentence = /[.?!]["'”’)]?\s*$/.test(word.text);
    const longPause = next !== undefined && next.start - word.end >= pauseSeconds;
    if (endsSentence || longPause) flush();
  }
  if (current.length) flush();
  return segments;
}

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

/** Consecutive segments by the same speaker, merged into one turn. */
export interface Turn {
  speaker: string | null;
  start: number;
  end: number;
  text: string;
  firstSegment: number;
}

export function toTurns(segments: Segment[]): Turn[] {
  const turns: Turn[] = [];
  for (const seg of segments) {
    const last = turns[turns.length - 1];
    if (last && last.speaker === seg.speaker) {
      last.text += " " + seg.text;
      last.end = seg.end;
    } else {
      turns.push({
        speaker: seg.speaker,
        start: seg.start,
        end: seg.end,
        text: seg.text,
        firstSegment: seg.i,
      });
    }
  }
  return turns;
}

export function transcriptMarkdown(t: Transcript, title: string): string {
  const lines = [
    `# ${title}`,
    "",
    `Source: \`${t.source}\` · ${formatTime(t.durationSeconds)} · ` +
      (t.segments.some((s) => s.speaker)
        ? "speakers labelled from the text in a Claude Code session: spot-check before relying on them"
        : "Apple Voice Memos transcript, speakers not yet labelled"),
    "",
  ];
  for (const turn of toTurns(t.segments)) {
    const who = turn.speaker ? `**${turn.speaker}:** ` : "";
    lines.push(`[${t.id} ${formatTime(turn.start)}] ${who}${turn.text}`, "");
  }
  return lines.join("\n");
}

export async function readTranscript(file: string): Promise<Transcript> {
  return JSON.parse(await readFile(file, "utf8")) as Transcript;
}

export async function writeOutput(file: string, contents: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, contents);
  console.log(`  wrote ${path.relative(process.cwd(), file)}`);
}

/** Parse `--flag value` pairs plus positional arguments. */
export function parseArgs(argv: string[]): {
  flags: Record<string, string[]>;
  positional: string[];
} {
  const flags: Record<string, string[]> = {};
  const positional: string[] = [];
  for (let k = 0; k < argv.length; k++) {
    const arg = argv[k];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = argv[k + 1];
      if (value === undefined || value.startsWith("--")) {
        (flags[key] ??= []).push("true");
      } else {
        (flags[key] ??= []).push(value);
        k++;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}
