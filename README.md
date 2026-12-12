# Family Wiki

A small self-hosted family wiki: photos and videos, a family tree, and free-form
story pages. Any signed-in family member can create and edit content — there is
no moderation queue. Built with Next.js (App Router), Prisma + SQLite, and
NextAuth (Credentials).

## Setup

1. Install system libraries needed to build `canvas` (used by the face
   detection pipeline — see [docs/media.md](./docs/media.md)):

   ```bash
   # macOS
   brew install pkg-config cairo pango libpng jpeg giflib librsvg
   ```

   On Debian/Ubuntu: `apt-get install pkg-config libcairo2-dev libpango1.0-dev
   libpng-dev libjpeg-dev libgif-dev librsvg2-dev`.

2. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the env file and fill in real values:

   ```bash
   cp .env.example .env
   ```

   - `AUTH_SECRET` — generate one with `npx auth secret`.
   - `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` — used once
     by the seed script to create the first admin account. You can change the
     password later on `/account`.

3. Create the database and run migrations:

   ```bash
   npx prisma migrate deploy
   ```

4. Seed the first admin user:

   ```bash
   npm run seed
   ```

5. Start the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) and sign in with the
   seeded admin account. There's no public self-registration: run
   `npx tsx scripts/create-person-accounts.ts` to create an account for each
   Person, then make invite links for them on `/admin/accounts` (see
   `docs/auth.md`).

## Data & storage

- Database: SQLite file at `data/db.sqlite`.
- Uploaded photos/videos: `data/media/`. Both are gitignored — back them up
  manually (e.g. copy the `data/` directory somewhere safe periodically).
- Max upload size defaults to 95 MB (under Cloudflare's 100 MB limit); override with `MAX_UPLOAD_BYTES` in `.env`.
- Face detection model weights live in `models/face-api/` and are committed
  to the repo (~12MB, no download step needed) — see
  [docs/media.md](./docs/media.md) for details on the face recognition
  pipeline.

## Exposing it on the internet with p2claw

This app is meant to run on-prem — e.g. a laptop at home — with almost no
traffic. [p2claw](https://github.com/phact/p2claw-skill) is a P2P tunneling
tool that maps a local port to a public, shareable URL, so you don't need to
configure port forwarding, a static IP, or a domain.

1. Build and start the app for real usage:

   ```bash
   npm run build
   npm run start
   ```

   By default this serves on `http://localhost:3000`.

2. From Claude Code (with the p2claw skill installed), ask it to share port
   `3000`. It will install the `p2claw` binary if needed, launch the daemon,
   and give you a public URL + QR code that anyone with the link can open.

Notes:

- The public URL from p2claw is **not a persistent domain** — it can change
  across restarts. If people want a stable bookmark, re-share the new link
  when it changes, or look into pairing it with a fixed hostname later.
- Because this runs over a home connection, big video uploads/downloads are
  bounded by your upload bandwidth. Keep the `MAX_UPLOAD_BYTES` cap
  conservative, and consider compressing large videos before upload.
- Only people with the shared link (and a valid family account) can use the
  app — there's no public listing.

## Notes for future contributors

This project targets **Next.js 16**, which changed several conventions from
earlier versions (async `params`/`cookies`/`headers`, `proxy.ts` instead of
`middleware.ts`, Prisma 7's driver-adapter model instead of a schema-level
`url`). See `AGENTS.md` before assuming APIs match older docs or training
data.
