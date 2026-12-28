# API route conventions

Routes live under `app/api/<resource>/route.ts` (collection) and
`app/api/<resource>/[id]/route.ts` (single item), following Next.js App
Router route handler conventions — see `node_modules/next/dist/docs/` per
AGENTS.md, this version has breaking changes from what you may expect.

## Every handler repeats the same auth check inline

There's no shared middleware or wrapper for the "require a session" check —
every handler, including `GET`, starts with:

```ts
const session = await auth();
if (!session?.user?.id) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```

Nothing is world-readable: `proxy.ts` also requires login for every route
(see [auth.md](./auth.md)), and this inline check is the second layer. This is duplicated
across every route file rather than factored into a helper — that's the
existing pattern, follow it rather than introducing a new wrapper
mid-codebase unless you're also refactoring all the existing routes.

Routes that touch pages, albums, media or faces use `getViewer()` from
`lib/access.ts` instead of `auth()` (null when signed out, same 401), because
they need the viewer to filter what's visible: see [privacy.md](./privacy.md).

## Body validation is manual, inline, and duck-typed

No schema library (zod, etc.) is used. Every handler manually checks
`typeof body.field === "string"` and trims/defaults inline. Follow this
style for new fields rather than introducing a validation library for one
route — see `app/api/people/route.ts` `POST` for the canonical pattern
(required field → 400, optional fields → coerce-or-null).

## Slugs: generate on create, never regenerate on update

`lib/slug.ts` exports `slugify()` (lossy, lowercase, dash-joined) and
`uniqueSlug(base, existsCheck, fallback)`, which appends `-2`, `-3`, etc.
until `existsCheck` returns false. Slugs are only computed at creation time
(`POST` handlers) — `PUT` handlers never regenerate or touch the slug, even
if the title/name changes. This is intentional: URLs stay stable once
published. Don't "fix" a stale-looking slug on update without checking
whether that's actually wanted.

## Route param shape: `RouteContext<"...">`

Dynamic route handlers type their second argument as
`RouteContext<"/api/people/[id]">` (a Next.js-generated type) and `await
ctx.params` to get `{ id }` — params are async in this Next.js version.
Don't destructure params synchronously.

## Person and Page creation/update are transactional together

Because every Person owns exactly one Page (see
[data-model.md](./data-model.md)), `POST /api/people` and `PUT
/api/people/[id]` wrap both the Page and Person writes in
`prisma.$transaction`. If you add a new field that lives on Page but is
edited from a Person-facing form (or vice versa), keep it inside that same
transaction rather than issuing a second unguarded write.

## Relationships have no update endpoint, only create/delete

`app/api/relationships/route.ts` only exports `POST` and `DELETE` — to
"change" a relationship's type, the client deletes and recreates it. There's
no `PUT`.
