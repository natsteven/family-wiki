# Media handling

## Storage: local filesystem, not blob storage

Files live under `data/media/` (`lib/storage.ts` `MEDIA_DIR =
process.cwd()/data/media`), addressed by a random UUID filename, not the
original filename. `Media.filename` in the DB preserves the original
upload name for display; `Media.storedPath` is the actual on-disk filename
used for reads. There's no S3/cloud storage abstraction — if that's ever
needed, `saveMediaFile`/`mediaFilePath` in `lib/storage.ts` are the only
two functions that would need to change.

## Kind is derived from MIME type, not user choice

`mediaKindForMimeType()` maps a fixed allowlist of MIME types to
`PHOTO`/`VIDEO`/`PDF`/`AUDIO`/`DOCUMENT` (see the `PHOTO_MIME_TYPES` /
`VIDEO_MIME_TYPES` / `PDF_MIME_TYPES` / `AUDIO_MIME_TYPES` /
`DOCUMENT_MIME_TYPES` sets in `lib/storage.ts`). Anything not in those sets
is rejected at upload (`app/api/media/upload/route.ts` returns 400 for
"Unsupported file type"). Adding support for a new format means adding it
to the relevant set *and* to `extensionForMimeType`'s map — missing the
extension map just means the stored file gets a generic `.bin` extension,
which won't break anything but will look wrong on disk. `AUDIO` currently
only covers `audio/mpeg` (mp3); `DOCUMENT` only covers `.docx`
(`application/vnd.openxmlformats-officedocument.wordprocessingml.document`).

Formats with no sharp/libvips decoder in this environment (HEIC, CR2 raw,
BMP) aren't in the upload allowlist at all — the bulk importer
(`scripts/import-nen-media.ts`) pre-converts those to JPEG via macOS
`sips` before calling `saveMediaFile`, so they land as ordinary `PHOTO`
media. There's no in-app upload path for them.

## Thumbnails only exist for PHOTO kind

Only images get a `.thumb.webp` generated via `sharp` (400x400,
inside-fit, no upscaling). Video, PDF, AUDIO, and DOCUMENT media have
`thumbnailPath: null` always — there's no video-frame-extraction,
PDF-first-page-render, or waveform/icon generation step. The gallery
(`app/gallery/page.tsx`, `app/media-grid.tsx`) falls back to a generic
labeled tile ("PDF", "Document") or an inline `<audio>` player for these
kinds. If richer previews are ever needed, that's new work, not a bug.

## Tagging happens at upload time, atomically

`app/api/media/upload/route.ts` creates the `Media` row and its
`MediaTag`s in the same `prisma.media.create({ data: { tags: { create:
[...] } } })` call — there's no separate "tag this media" endpoint.
Untagging/retagging after upload isn't implemented; `PATCH
/api/media/[id]` only updates `title`.

## Max upload size is configurable, defaults to 200MB

`MAX_UPLOAD_BYTES` reads `process.env.MAX_UPLOAD_BYTES`, falling back to
`200 * 1024 * 1024`. Enforced in the upload route after reading `file.size`
from the `FormData` entry, before the buffer is written to disk.
