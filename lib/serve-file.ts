import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";

/**
 * Stream a file from disk as a Response, honouring a single HTTP Range
 * ("bytes=start-end", "bytes=start-" or "bytes=-suffix").
 *
 * Never read whole media files into memory: audio and video can be
 * hundreds of MB, and browsers fetch them repeatedly (and in pieces, to
 * seek), so buffering them ran telly out of memory with only a couple of
 * visitors. Safari also won't play audio/video without range support.
 */
export async function serveFile(
  request: Request,
  filePath: string,
  headers: Record<string, string>,
): Promise<Response> {
  const { size, mtimeMs } = await stat(filePath);
  // Files can change in place (a rotated photo keeps its URL), so callers
  // send "no-cache" and the browser revalidates with this tag: a cheap 304
  // when nothing changed, the new file when it did.
  const etag = `"${Math.floor(mtimeMs).toString(36)}-${size.toString(36)}"`;
  const base: Record<string, string> = {
    ...headers,
    "Accept-Ranges": "bytes",
    ETag: etag,
  };

  if (etagMatches(request.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers: base });
  }

  const range = parseRange(request.headers.get("range"), size);
  if (range === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: { ...base, "Content-Range": `bytes */${size}` },
    });
  }

  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body =
    size === 0
      ? null
      : (Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream<Uint8Array>);

  return new Response(body, {
    status: range ? 206 : 200,
    headers: {
      ...base,
      "Content-Length": String(size === 0 ? 0 : end - start + 1),
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}

/**
 * Returns the byte range to send, null to send the whole file (no header,
 * or a form we don't handle such as several ranges), or "unsatisfiable".
 */
export function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | null | "unsatisfiable" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  const [, startStr, endStr] = m;
  if (startStr === "" && endStr === "") return null;

  let start: number;
  let end: number;
  if (startStr === "") {
    // Suffix range: the last N bytes.
    const suffix = Number(endStr);
    if (suffix === 0) return "unsatisfiable";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(startStr);
    end = endStr === "" ? size - 1 : Math.min(Number(endStr), size - 1);
  }

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
  if (start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

function etagMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  if (header.trim() === "*") return true;
  return header
    .split(",")
    .map((t) => t.trim().replace(/^W\//, ""))
    .includes(etag);
}
