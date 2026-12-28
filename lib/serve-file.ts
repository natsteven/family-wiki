import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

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
  const body = size === 0 ? null : fileStream(filePath, start, end);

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

/**
 * A web stream over part of a file, read only as fast as the client takes
 * it. Not Readable.toWeb(): when a browser aborts a request (it does this
 * all the time with media, and with images scrolled past), that adapter
 * keeps pushing chunks into the closed stream and throws
 * ERR_INVALID_STATE as an uncaught exception.
 */
function fileStream(filePath: string, start: number, end: number): ReadableStream<Uint8Array> {
  const file = createReadStream(filePath, { start, end });
  const chunks = file[Symbol.asyncIterator]();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await chunks.next();
        if (done) controller.close();
        else controller.enqueue(new Uint8Array(value as Buffer));
      } catch (err) {
        file.destroy();
        // Throws only if the stream was cancelled meanwhile; nothing to tell.
        try {
          controller.error(err);
        } catch {}
      }
    },
    cancel() {
      file.destroy();
    },
  });
}
