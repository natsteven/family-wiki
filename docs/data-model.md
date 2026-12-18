# Data model

Schema source of truth: `prisma/schema.prisma`. This doc explains the *why*
behind relations that aren't obvious from the field list alone.

## Person ↔ Page: every Person is a Page

`Person.pageId` is a **required, unique** FK to `Page`. Every Person has
exactly one backing Page, created transactionally alongside it (see
`app/api/people/route.ts` `POST`). There's no such thing as a Person without
a Page — the Page holds the freeform `bodyMarkdown` content (biography prose,
etc.) and the Person holds structured fields (`birthDate`, `deathDate`,
`residence`, `bio` short field, photo, relationships).

Practically: editing a person's name updates `Page.title` too (see the `PUT`
handler), and deleting a Page that backs a Person is not a supported flow —
delete the Person instead, which cascades appropriately per the schema.

Pages can also exist standalone (no linked Person) — general wiki content.

## Person ↔ User: optional account link

`Person.userId` is optional and unique — a Person *may* be claimed by a
User account (so a family member can log in and edit their own page), but
most Person records won't have one, especially freshly-imported genealogy
data. `scripts/create-person-accounts.ts` is the bulk-provisioning path: it
finds every `userId: null` Person and creates a placeholder-email User for
it, with no password until it's claimed through an invite link. See
[auth.md](./auth.md) for invites, resets and roles.

`Person` also has `nickname`, `birthPlace` and `ownWords` (a favorite
memory, from the welcome flow), and `photoMediaId` (the page photo). Changes
to a Person's fields or page body are logged in `PersonEdit`; welcome-flow
progress is on `User` (`onboarding*At`, `lastLoginAt`); `Feedback` holds
help-button submissions; `SiteSetting` is a key/value store for admin
settings (none in use right now). See [onboarding.md](./onboarding.md).

`AuthToken` holds single-use invite/reset links (hashed) for a User;
`User.sessionVersion` is bumped on password change/reset to sign out other
sessions.

## Relationships are directed pairs, not a tree

`Relationship` is a single table with `personAId` / `personBId` / `type`,
where `type` is `PARENT_OF` or `SPOUSE_OF`. There is no separate "family" or
"couple" grouping entity — the family tree is *derived* at read time by
walking `relationshipsAsA` / `relationshipsAsB` from a given Person. `A
PARENT_OF B` reads as "A is the parent of B"; `SPOUSE_OF` is symmetric in
meaning but only stored in one direction (no reverse row is auto-created —
check both `relationshipsAsA` and `relationshipsAsB` when querying a
person's spouse).

The `@@unique([personAId, personBId, type])` constraint prevents duplicate
edges but does **not** prevent the inverse duplicate (B PARENT_OF A when A
PARENT_OF B already exists) — that's an app-level invariant, not enforced by
the DB.

## Media tagging and PersonPhoto are separate concepts

- `MediaTag` (join table `Media` ↔ `Person`) is a many-to-many "this person
  appears in this media" tag, attributable (`taggedById`) and used for the
  gallery.
- `Person.photoMediaId` is a distinct one-to-one pointer ("this is the
  profile photo for this person"), unrelated to whether that Media is also
  tagged. A person's profile photo need not be (and often isn't) tagged via
  `MediaTag`.

## PageTag mirrors MediaTag

Same shape, same purpose, but for tagging people within Page content
(e.g. mentioning a relative in a page's markdown body). Kept as a separate
table rather than a polymorphic one so each has its own FK/cascade
semantics.

## Albums: curated Media collections, not derived from tags

`Album` is its own model (own slug, own `/albums/[slug]` route) — it does
**not** reuse `Page` the way `Person` does, because it needs
gallery-specific fields (`coverMediaId`, ordered membership) that don't fit
Page's markdown-document shape. Albums are flat; there's no
parent-album/nesting concept.

Three things that look like they could collapse into one but are kept
deliberately separate, mirroring the Media/PersonPhoto split above:

- **`AlbumItem`** (join table, `Album` ↔ `Media`) is explicit,
  manually-curated membership — adding a photo to an album is a distinct
  action from tagging people in it. It carries a `position` (int) for
  manual ordering and is *not* derived from `MediaTag`; a photo can be in
  an album without every tagged person being "about" that album, and vice
  versa.
- **`AlbumTag`** (join table, `Album` ↔ `Person`) is a separate explicit
  tagging step — same shape as `MediaTag`/`PageTag` — that controls which
  people's pages show the album (see the "Albums" section on
  `/people/[slug]`). Tagging an album to a person does not tag that person
  on every photo inside it, and adding a tagged person's photo to the
  album doesn't auto-tag the album to them.
- **`Album.coverMediaId`** is optional and independent of membership order:
  if unset, the UI falls back to the first `AlbumItem` by `position`.
  Setting it explicitly (via `PUT /api/albums/[slug]` with
  `coverMediaId`) does not change item order or require the cover to stay
  the first item. `app/api/albums/[slug]/items/route.ts`'s `POST` handler
  auto-sets it to the first photo ever added to an empty album; `DELETE`
  reassigns it to the new first item if the cover photo is removed.

## Face detection: DetectedFace and FaceCluster

`DetectedFace` records one face found in a `PHOTO` Media item (bounding box,
detection confidence, a 128-d embedding stored as a JSON-encoded
`number[]` — SQLite has no vector type, and JSON is fine at family-archive
scale since matching is brute-force, not backed by a vector DB). Its
`status` (`PENDING`/`CONFIRMED`/`REJECTED`) tracks review state independent
of `personId` — a face can be `PENDING` with no person yet (freshly
detected), `PENDING` while grouped into a `FaceCluster`, `CONFIRMED` once a
user assigns it to a Person, or `REJECTED` as a kept tombstone for a false
positive (kept, not deleted, so the detector doesn't get asked about it
again — detection runs once per photo at upload time and is never re-run).

`FaceCluster` groups `DetectedFace` rows the matching algorithm believes are
the same *unidentified* person (nearest-centroid assignment at detection
time, persisted rather than recomputed on read — recomputing on every page
load would make cluster membership visibly shift mid-review, which is
confusing). A cluster is "promoted" by setting its `personId`, either to an
existing Person or a newly created one, which bulk-confirms every member
face and bulk-creates the corresponding `MediaTag`s in one transaction (see
`PATCH /api/face-clusters/[id]`).

**Why nearest-neighbor, not a per-person centroid, for suggestions:**
`suggestPerson()` (`lib/face-matching.ts`) compares a new face against every
individually confirmed face example for each Person, not an averaged
embedding. Averaging a Person's baby and adult photos would produce a
meaningless blended vector that matches nothing well — face embeddings
don't reliably bridge large age gaps, and that's treated as an accepted
limitation, not a bug to solve. Nearest-neighbor lets a new adult photo
match if *any* confirmed adult-era example is close enough, and simply
yields no suggestion otherwise — failing safe to "unidentified" rather than
a confident wrong guess.

**Why `SetNull`, not `Cascade`, on `personId`/`clusterId`:** deleting a
Person or dissolving a cluster shouldn't destroy the underlying detection
data (bounding box + embedding, still tied to a Media item that still
exists) — it should just unlink the face back to reviewable/`PENDING`. Only
`mediaId` cascades (deleting the photo deletes its face detections),
mirroring `MediaTag`'s cascade-on-Media behavior exactly.

**Known gap:** `refreshClusterCentroid()` (`lib/face-matching.ts`) auto-deletes
a `FaceCluster` once its last member is explicitly removed via the
split/reject API paths, but a `Media` deletion cascades its `DetectedFace`
rows directly at the DB level and does not currently call this cleanup — a
cluster whose only members belonged to a since-deleted photo can be left as
an empty orphan row. Harmless (it just won't show up in `/faces`, since that
page only renders clusters with `PENDING` members), but worth a follow-up
if a `DELETE /api/media/[id]` endpoint is ever added.

## IDs and slugs

Every model uses a `uuid()` primary key. `Page` and `Person` additionally
have a unique `slug` used for URLs (`/pages/[slug]`, `/people/[slug]`) —
see [api-conventions.md](./api-conventions.md) for how slugs are generated
and kept unique.
