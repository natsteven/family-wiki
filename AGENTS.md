<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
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

Keep these updated when you change the behavior they describe.
