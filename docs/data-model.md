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
it. See [auth.md](./auth.md) for how this ties into permissions (spoiler:
it currently doesn't gate anything).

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

## IDs and slugs

Every model uses a `uuid()` primary key. `Page` and `Person` additionally
have a unique `slug` used for URLs (`/pages/[slug]`, `/people/[slug]`) —
see [api-conventions.md](./api-conventions.md) for how slugs are generated
and kept unique.
