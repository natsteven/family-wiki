# Media handling

## Storage: local filesystem, not blob storage

Files live under `data/media/` (`lib/storage.ts` `MEDIA_DIR =
process.cwd()/data/media`), addressed by a random UUID filename, not the
original filename. `Media.filename` in the DB preserves the original
upload name for display; `Media.storedPath` is the actual on-disk filename
used for reads. There's no S3/cloud storage abstraction — if that's ever
needed, `saveMediaFile`/`mediaFilePath` in `lib/storage.ts` are the only
two functions that would need to change.

## Type comes from the file's contents, not the browser

The upload route ignores the browser-supplied `file.type` for storage.
`detectMimeType()` in `lib/storage.ts` sniffs the bytes with `file-type`
and the result must map to a kind in `mediaKindForMimeType()` (the
`PHOTO_MIME_TYPES` / `VIDEO_MIME_TYPES` / `PDF_MIME_TYPES` /
`AUDIO_MIME_TYPES` / `DOCUMENT_MIME_TYPES` sets); otherwise the upload is
rejected with 400. The detected type is what gets stored in
`Media.mimeType`, picks the on-disk extension, and is served as
`Content-Type`. HTML, SVG, plain text and anything unrecognised are
refused even if the browser calls them an image.

Allowed: JPEG, PNG, WebP, GIF; MP4, MOV, WebM; MP3 (`audio/mpeg`) and
M4A (`audio/mp4`); PDF; `.docx`. M4A is the same MP4 container as video:
`file-type` reports `audio/x-m4a` for M4A-branded files (iPhone Voice
Memos), and `video/mp4` for audio-only files from some recorders, which are
stored as `audio/mp4` when the browser says `audio/*` or the name ends in
`.m4a`.

Adding a format means adding it to the relevant set *and* to
`extensionForMimeType`'s map, and checking what `file-type` reports for a
real sample.

Every response also carries `X-Content-Type-Options: nosniff` (set in
`next.config.ts`), so browsers won't reinterpret a served file as another
type.

Formats with no sharp/libvips decoder in this environment (HEIC, CR2 raw,
BMP) aren't in the upload allowlist at all — the bulk importer
(`scripts/import-nen-media.ts`) pre-converts those to JPEG via macOS
`sips` before calling `saveMediaFile`, so they land as ordinary `PHOTO`
media. There's no in-app upload path for them.

## Files are streamed, with Range support

`/api/media/[id]/full` and `/download` go through `serveFile()` in
`lib/serve-file.ts`, which streams from disk and answers a single
`Range: bytes=…` with `206 Partial Content`. Never `readFile()` a media file
into a response: interview audio is 90-150 MB, browsers request audio and
video repeatedly and in pieces, and buffering whole files (twice, with the
`Uint8Array` copy) pushed the production server to ~6 GB and got it
OOM-killed on telly (8 GB) with a couple of visitors. Safari also refuses to
play audio/video from a server without range support. `<video>`/`<audio>`
in the grids use `preload="metadata"` so a page full of them only fetches
headers until someone presses play. The thumbnail route
(now also streamed through `serveFile()`, for the ETag) serves only the
small `.webp` thumbnails: it returns 404 for media without one rather than
falling back to the original (that fallback once meant reading a 965 MB
video into memory for an `<img>`).

## Keeping the server's memory down

- `lib/storage.ts` turns off sharp's operation cache and runs libvips on one
  thread (`sharp.cache(false)`, `sharp.concurrency(1)`). Every sharp user
  imports that module, so it applies process-wide.
- `npm run start` sets `MALLOC_ARENA_MAX=2`. With glibc's default of many
  malloc arenas, sharp/libvips memory gets fragmented and the server's RSS
  keeps creeping up without being freed. If production is started some
  other way (a systemd unit, say), set it there too.
- Face detection runs in a separate process on a downscaled copy (below).

## Thumbnails only exist for PHOTO kind

Only images get a `.thumb.webp` generated via `sharp` (400x400,
inside-fit, no upscaling) by `writeThumbnail()` in `lib/storage.ts`, which
applies the EXIF orientation first (`autoOrient()`). Phones store most
photos sideways with an orientation tag; the thumbnail carries no metadata,
so without that step it came out sideways while the full photo (which the
browser orients itself) looked right. Thumbnails made before that fix are
rebuilt by `npm run fix-thumbnails` (`--dry-run` to list them). Video, PDF, AUDIO, and DOCUMENT media have
`thumbnailPath: null` always — there's no video-frame-extraction,
PDF-first-page-render, or waveform/icon generation step. The gallery
(`app/gallery/page.tsx`, `app/media-grid.tsx`) falls back to a generic
labeled tile ("PDF", "Document") or an inline `<audio>` player for these
kinds. If richer previews are ever needed, that's new work, not a bug.

## Rotating photos rewrites the file in place

`POST /api/media/[id]/rotate` with `{ degrees: 90 | 180 | 270 }`
(clockwise) runs `rotateMedia()` in `lib/rotate-media.ts`: it bakes the EXIF
orientation and the turn into the stored file (orientation becomes 1, the
rest of the EXIF and the colour profile are kept), rebuilds the thumbnail,
turns every `DetectedFace` box with `rotateBox()` and recuts the face crops.
Face embeddings don't change, since the faces themselves look the same. JPEG
and WebP are re-encoded (quality 92 / 90), so each turn loses a little
quality. GIFs aren't rotatable (sharp would keep only the first frame of an
animation). Any signed-in user can rotate, as with tagging. A second rotate
of the same photo while one is running gets 409.

The upload form can also turn a photo before it's sent (`rotation` form
field, same values); the route rotates the buffer before saving, so the
file, thumbnail and face detection all start upright.

Files keep their names and the media keeps its URLs, so the media, thumbnail
and face-crop routes send `Cache-Control: private, no-cache` with an `ETag`
from the file's mtime and size (`serveFile()`), answering 304 when it
matches. A rotated photo then shows up on the next page load for everyone.
On the page where it was rotated, the lightbox bumps a version in its
context and `LightboxThumbnail` adds `?v=` to the URL, because the browser
otherwise reuses the image it has already decoded.

## Tagging happens at upload time, atomically

`app/api/media/upload/route.ts` creates the `Media` row and its
`MediaTag`s in the same `prisma.media.create({ data: { tags: { create:
[...] } } })` call — there's no separate "tag this media" endpoint.
Untagging/retagging after upload isn't implemented; `PATCH
/api/media/[id]` only updates `title`.

## Max upload size is configurable, defaults to 95 MB

`MAX_UPLOAD_BYTES` reads `process.env.MAX_UPLOAD_BYTES`, falling back to
95 MB, just under Cloudflare's 100 MB request-body limit on the free plan.
The upload route rejects with 413 from the `Content-Length` header before
reading the body (with 1 MB of slack for multipart overhead), and again
from `file.size`.

`/api/media/upload` is excluded from the `proxy.ts` matcher: when the
proxy runs, Next.js buffers request bodies and only keeps the first 10 MB
(`proxyClientMaxBodySize`), which broke larger uploads with "Failed to
parse body as FormData". The route's own session check, done before the
body is read, is the only gate for that endpoint.

## Face detection runs at upload time, in a child process, for PHOTO kind only

`app/api/media/upload/route.ts` calls `detectFaces()` (`lib/face-recognition.ts`)
synchronously, right after `media.create()`, mirroring the existing
synchronous thumbnail-generation precedent — no job queue exists in this
codebase and one is disproportionate for a personal app's upload volume.
This means uploads with faces take noticeably longer (roughly 1-5s extra per
photo on CPU inference). If that becomes annoying, Next's `after()` is the
natural lighter-weight next step before reaching for a real queue.

`detectFaces()` doesn't run the model itself. It sends the image to
`lib/face-worker.mjs`, a plain-JS child process started with `fork()` the
first time it's needed and stopped after 60 s idle. TensorFlow and the models
take ~270 MB that is never given back once loaded, so they stay out of the
web server; the worker also handles one image at a time, so several uploads
at once don't multiply the peak. The worker is run from disk as-is
(`/* turbopackIgnore: true */` on the `fork()` path), never bundled.

Before sending, `detectFaces()` uses sharp to apply the EXIF rotation and
shrink the photo to at most 1600px, then scales the returned boxes back up
to the original's (rotated) coordinates. The SSD detector scales its input to
512x512 anyway, so the full 24-megapixel original found no more faces and
cost ~590 MB per photo, against ~260 MB at 1600px. On a sample of stored
faces, 24 of 25 were found again in the same place; the miss was a
0.51-confidence detection, just over the 0.5 cutoff. Embeddings move a
little (distance ≤ 0.26 from the full-size ones, against the 0.5/0.6
matching thresholds), so matches against faces stored before this change are
a bit less tight.

Detection uses `@vladmandic/face-api` (an actively maintained TypeScript
fork of the abandoned original `face-api.js`) running on
`@tensorflow/tfjs-node` for native CPU inference, with `canvas` (node-canvas)
polyfilling the `Image`/`Canvas`/`ImageData` APIs face-api.js expects from a
browser DOM (`faceapi.env.monkeyPatch(...)` in `lib/face-worker.mjs`).
Both are native modules requiring system libraries to compile — see the
README setup step — and are marked `serverExternalPackages` in
`next.config.ts` so Turbopack doesn't try to bundle them (they pull in
`@mapbox/node-pre-gyp`, which references optional `aws-sdk`/`nock` deps that
don't exist and aren't needed at runtime).

Model weights (SSD MobileNet v1 detector, 68-point landmark model, 128-d
face recognition/embedding model) are bundled with the `@vladmandic/face-api`
npm package itself under `node_modules/@vladmandic/face-api/model/` — they
were copied from there into `models/face-api/` and committed to the repo
(~12MB total), rather than fetched from an external URL at setup time.

For the matching/clustering algorithm, the `DetectedFace`/`FaceCluster`
schema, and the age-gap limitation this design works around, see
[data-model.md](./data-model.md).

## Face crops are generated eagerly, like the main thumbnail

Each detected face gets a small padded crop (`sharp().extract()` + resize to
120x120 webp, `saveFaceCrop()` in `lib/face-recognition.ts`), generated once
at detection time and stored as `DetectedFace.thumbnailPath`, served via
`/api/faces/[id]/thumbnail` — same pattern as `Media.thumbnailPath` /
`/api/media/[id]/thumbnail`. There's no client-side canvas/bounding-box
rendering anywhere in the app; face review UI always shows a pre-cropped
image, never a box drawn over the full photo.
