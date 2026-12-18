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
- [docs/family-tree.md](./docs/family-tree.md) — whose tree `/people` shows,
  who's included (and why one side's cousins don't see the other side), layout
- [docs/interviews.md](./docs/interviews.md) — extracting Voice Memos
  transcripts, labelling speakers and writing summaries in a session

Keep these updated when you change the behavior they describe.
