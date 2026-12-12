# Auth & permissions

## Stack

NextAuth (`lib/auth.ts`) with a single `Credentials` provider — email +
password checked against `User.passwordHash` (bcrypt). JWT session strategy,
no database sessions. `trustHost: true` is required because this runs
behind a reverse proxy (see the forwarded-origin workaround below) —
removing it reintroduces the `UntrustedHost` crash fixed in a past commit.

## Login is required everywhere

`proxy.ts` runs on every request except `/_next/static/*` and
`/favicon.ico`. Only `/login` and `/api/auth/*` are public. Logged-out
requests to pages redirect to `/login?callbackUrl=<path>`; logged-out
requests to `/api/*` get a 401 JSON response. `/_next/image` is
deliberately left behind the login too.

Route handlers, including `GET`, also check the session themselves (see
[api-conventions.md](./api-conventions.md)), so a matcher mistake in
`proxy.ts` doesn't expose data on its own. If you add a public route, add
it to `isPublic()` in `proxy.ts`.

`app/login/page.tsx` only follows a `callbackUrl` that is a same-site path
(starts with `/`, not `//` or `/\`); anything else falls back to `/`.

## Role exists on the session but nothing checks it yet

`User.role` (`MEMBER` | `ADMIN`) is threaded through the `jwt` and `session`
callbacks in `lib/auth.ts`, so `session.user.role` is available everywhere.
**No route or page currently branches on it.** Every API handler's
authorization check is just "is there a session at all":

```ts
const session = await auth();
if (!session?.user?.id) return 401;
```

Any logged-in user — MEMBER or ADMIN — can create/edit/delete any Person,
Page, Relationship, or Media, including ones they don't own. If you're
adding a feature that should be admin-only or owner-only, that check does
not exist anywhere yet and needs to be added from scratch; don't assume an
existing pattern to copy.

## Person ↔ User linking

A `User` may optionally be linked to a `Person` (`Person.userId`, see
[data-model.md](./data-model.md)). This is how a family member's login maps
to "their" page, but currently nothing in the app restricts editing to only
your own linked Person — see above, there's no ownership check yet.

Accounts are provisioned in bulk via `scripts/create-person-accounts.ts`,
which creates one User per unclaimed Person with a shared temporary
password and a placeholder `person-<id8>@placeholder.local` email (real
emails aren't on file for imported genealogy data). There's no self-service
signup route — accounts are only created by this script or manually.

## Reverse proxy origin handling

`app/api/auth/[...nextauth]/route.ts` rewrites the incoming `NextRequest`'s
URL using `X-Forwarded-Host` / `X-Forwarded-Proto` before handing off to
NextAuth's handlers. This exists because `next dev`/`next start` don't
rewrite `NextRequest#url`'s origin from forwarded headers themselves, so
behind a tunnel (e.g. Cloudflare Tunnel) Auth.js would otherwise compute
callback/CSRF URLs against the server's bind address instead of the public
origin. If auth callbacks start failing behind a proxy, this is the first
place to check — don't just add `trustHost` or env vars as a fix without
checking whether the forwarded headers are actually reaching this handler.
