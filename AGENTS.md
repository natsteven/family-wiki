<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Architecture docs

Before exploring the codebase cold, check `docs/` for a design doc on the
area you're touching — they capture non-obvious *why*, not just what the
code already shows:

- [docs/data-model.md](./docs/data-model.md) — Prisma schema, entity
  relations (Person↔Page, Person↔User, Relationship, media/page tagging)
- [docs/auth.md](./docs/auth.md) — NextAuth setup, session shape, what is
  and isn't permission-gated
- [docs/media.md](./docs/media.md) — upload/storage/thumbnailing pipeline
- [docs/api-conventions.md](./docs/api-conventions.md) — route handler
  patterns to follow for new endpoints
- [docs/onboarding.md](./docs/onboarding.md) — first-login welcome flow,
  the PersonEdit change log + undo, the feedback button, admin pages
- [docs/family-tree.md](./docs/family-tree.md) — whose tree `/people` shows,
  who's included (and why one side's cousins don't see the other side), layout
- [docs/privacy.md](./docs/privacy.md) — who can see pages, albums and media;
  every query for them must go through `lib/access.ts`. Read before touching
  any of those (background: [privacy-plan.md](./docs/privacy-plan.md))
- [docs/interviews.md](./docs/interviews.md) — extracting Voice Memos
  transcripts, labelling speakers and writing summaries in a session

Keep these updated when you change the behavior they describe.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
