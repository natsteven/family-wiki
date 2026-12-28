# Auth & permissions

## Stack

NextAuth (`lib/auth.ts`) with a single `Credentials` provider — email +
password checked against `User.passwordHash` (bcrypt). JWT session strategy,
no database sessions. `trustHost: true` is required because this runs
behind a reverse proxy (see the forwarded-origin workaround below) —
removing it reintroduces the `UntrustedHost` crash fixed in a past commit.

## Login is required everywhere

`proxy.ts` runs on every request except `/_next/static/*`,
`/favicon.ico` and `/api/media/upload` (excluded so large uploads aren't cut
off at 10 MB; see [media.md](./media.md); that route checks the session
itself). Only `/login`, `/api/auth/*`, invite/reset links (`/claim/*`,
`/api/account/redeem`) and the forgot-password form (`/forgot-password`,
`/api/account/forgot`) are public. Logged-out
requests to pages redirect to `/login?callbackUrl=<path>`; logged-out
requests to `/api/*` get a 401 JSON response. `/_next/image` is
deliberately left behind the login too.

Route handlers, including `GET`, also check the session themselves (see
[api-conventions.md](./api-conventions.md)), so a matcher mistake in
`proxy.ts` doesn't expose data on its own. If you add a public route, add
it to `isPublic()` in `proxy.ts`.

`app/login/page.tsx` only follows a `callbackUrl` that is a same-site path
(starts with `/`, not `//` or `/\`); anything else falls back to `/`.
After a successful sign-in it does a full page load (`window.location.assign`)
rather than `router.push` + `router.refresh`, which left people on `/login`;
the invite/reset form does the same. `proxy.ts` also redirects a signed-in
visitor away from `/login` to the same safe `callbackUrl` (or `/`).

## Sessions are re-checked against the database

The `jwt` callback in `lib/auth.ts` looks the user up on every request (the
proxy calls `auth()` for every route). The session is dropped (the callback
returns `null`, which clears the cookie) if the user is gone, has no
password, or their `User.sessionVersion` no longer matches the `sv` stored
in the token. `role`, `name` and `email` on the session are refreshed from
the database, so a role change takes effect on the next request.

Password change and reset increment `sessionVersion`, which signs out
every device for that account, including the one that made the change.

## Login rate limiting

`authorize` counts failed logins in memory (`lib/rate-limit.ts`): 5 per
email and 20 per IP in a 15-minute window, after which logins for that key
fail without checking the password. The IP comes from `CF-Connecting-IP`
(Cloudflare Tunnel), then `X-Forwarded-For`. Counts live in the single
`next start` process and reset on restart. Emails are lowercased on login,
invite and storage.

## Roles: admin-only actions

`User.role` is `MEMBER` or `ADMIN`. Admin-only, checked on the server:

- Deleting a Person, Page, or Album (`DELETE` on `/api/people/[id]`,
  `/api/pages/[slug]`, `/api/albums/[slug]`) returns 403 for members. The
  person form hides its delete button for members too.
- Adding or removing family links; members' changes become requests for an
  admin (see [privacy.md](./privacy.md)).
- Everything under `/admin/*` and `/api/admin/*`: accounts and invite
  links, feedback, the change log and undo (use
  `getAdminSession()` from `lib/auth.ts`; see [onboarding.md](./onboarding.md)).

Who can *see* a page, album or photo is set per item: see
[privacy.md](./privacy.md). Nobody can edit what they can't see.

Otherwise everything is open to any signed-in member: creating and editing
any content (person edits are logged and can be undone by an admin), tagging, rotating photos, removing items from albums and splitting face clusters.
There is still no ownership check ("only edit your own Person").

## Accounts, invites and password reset

There is no self-service signup. Accounts are created by
`scripts/create-person-accounts.ts` (one per unclaimed Person, linked via
`Person.userId`) with `passwordHash = null` and a placeholder
`person-<id8>@placeholder.local` email. A null hash can't sign in. The
`20261212200000_invites_and_session_version` migration cleared the old
shared temporary password from all placeholder accounts.

An admin makes a single-use link on `/admin/accounts` and sends it
themselves (there's no mail server):

- **Invite** (unclaimed account, lasts 14 days): `/claim/<token>` asks for
  an email and password, then signs the person in.
- **Reset** (claimed account, lasts 2 days): same page, password only.

Only the SHA-256 of the token is stored (`AuthToken.tokenHash`). Making a
new link marks any earlier unused link for that user as used. Redeeming
claims the token atomically, so a link works once. `/claim/*` and
`POST /api/account/redeem` are public in `proxy.ts`; the redeem endpoint is
limited to 10 attempts per IP per 15 minutes.

Signed-in users change their own password on `/account` (current password
required, 5 attempts per 15 minutes). Passwords must be at least 10
characters (`MIN_PASSWORD_LENGTH` in `lib/account-tokens.ts`).

## Forgot password

There's no mail server, so "Forgot password?" on `/login` can't send a link
itself. `/forgot-password` posts an email to `/api/account/forgot`, which
sets `User.passwordResetRequestedAt` on a claimed account with that email
and always answers the same way, so it doesn't reveal who has an account.
It's limited to 5 requests per IP per 15 minutes and 3 per email per hour.
Admins see pending requests at the top of `/admin/accounts` and in a notice
on the home page; making a reset link, redeeming one, or changing the
password clears the request. If a mail service is added later, this is the
endpoint to make send the link directly.

## Password fields

All password inputs use `app/password-input.tsx`, which has a show/hide
button. The login and forgot-password buttons stay disabled ("Loading…")
until the page's JavaScript runs, so a page whose scripts were blocked
(e.g. `next dev` reached from a host missing from `allowedDevOrigins`)
shows that instead of silently reloading.

## Reverse proxy origin handling

`useSecureCookies` in `lib/auth.ts` is set from `NODE_ENV`: `next start`
(production, only reachable through the https tunnel) always uses the
`__Secure-`/`__Host-` cookie names, and `next dev` never does. Don't let
Auth.js guess from the request URL: the auth route sees the forwarded
https origin (below) but `proxy.ts` sees `http://127.0.0.1`, so they
disagree about the cookie name and signed-in users bounce back to `/login`.
A consequence: the production server can't be signed into over plain http
from another machine (http://localhost still works in browsers).


`app/api/auth/[...nextauth]/route.ts` rewrites the incoming `NextRequest`'s
URL using `X-Forwarded-Host` / `X-Forwarded-Proto` before handing off to
NextAuth's handlers. This exists because `next dev`/`next start` don't
rewrite `NextRequest#url`'s origin from forwarded headers themselves, so
behind a tunnel (e.g. Cloudflare Tunnel) Auth.js would otherwise compute
callback/CSRF URLs against the server's bind address instead of the public
origin. If auth callbacks start failing behind a proxy, this is the first
place to check — don't just add `trustHost` or env vars as a fix without
checking whether the forwarded headers are actually reaching this handler.
