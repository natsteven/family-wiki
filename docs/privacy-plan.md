# Privacy plan (proposal)

Status: proposal, 2026-12-21. Nothing here is built yet. Today every
signed-in member can see and edit everything (see [auth.md](./auth.md)).

**Who decides what:**
- **Nat decides who is on the wiki at all.** Nobody gets in without a
  personal sign-in link from Nat, and Nat can revoke an account at any
  time.
- **Each person decides who sees what they make.** The pages and photos
  they add follow the rules below, and they can change the setting.

This plan is about the second part.

## Summary

- Every photo, video, recording and page gets a **visibility level**. A new
  upload defaults to **Extended family**: the uploader's close family plus
  grandparents, grandchildren, aunts and uncles, first cousins and their
  children, and nieces and nephews, each with their spouse or partner. The other choices
  are **Immediate family**, **Only me**, **Everyone** (all logins) and
  **Specific people**. Whichever is picked, the form shows the actual list
  of people who'll have access.
- Who counts as family is **worked out from the tree** at the moment
  someone looks, so fixing the tree fixes access. It is never stored per
  photo.
- **Spouses and partners go wherever their partner goes.** If someone is in
  a circle, so is their spouse or partner. Divorce doesn't take anyone
  out: an ex-spouse keeps the access a spouse in that position would have.
- **No maternal/paternal setting.** Measuring Extended family from each
  item's anchor already keeps the two sides apart. Nat's maternal cousins
  and paternal cousins aren't in each other's extended family, so by
  default neither sees the other's items.
- **Seeing and editing stay separate.** Anyone who can see an item can still
  edit its caption, text and tags, as now. Only its **owner** (or an admin)
  can change who sees it. An edit, a new tag or a tree change made by
  someone else can never widen an item's audience.
- **Admins** can see everything, change any item's settings, and preview
  the site as a given member. The "Only me" label says so honestly.
- **Existing content** (511 photos, 508 of them uploaded by Nat) is first
  set to **Everyone**, matching today. It is then
  narrowed by a review, not switched in one go. See the last section for
  why.
- Build order: photos and other media first, then pages and albums, using
  the same rules.

## Visibility levels and the default

**This is the direction, not a finished design** (Nat, 2026-12-21: "we'll
kind of figure it out from there"). Each item defaults to Extended family;
the owner can narrow it to Immediate family, just themselves, or specific
people they pick, and the picker always shows who will have access under
the current choice. The exact defaults get tuned by looking at those lists
once there's something to try.

| Level | Who can see it |
|---|---|
| Only me | The owner. Admins too (the label says "Only you and the site admins"). |
| Immediate family | The owner, their parents, siblings (including half-siblings) and children, and the spouse or partner of each of them. |
| **Extended family** (default) | Immediate family, plus grandparents, grandchildren, aunts and uncles, first cousins, first cousins' children, and nieces and nephews, and the spouse or partner of each of them. |
| Everyone | Everyone with a login. This is how things work today. Used for existing content during the changeover, and for things meant for everyone (Alison's interview, say). |
| Specific people | A list the owner picks by name. Useful for, say, a photo only the siblings should see. |

The default is set on upload and can be changed later by the owner (see
"View vs edit"). Whichever level is chosen, the form shows **the list of
people who'll have access**, by name: "Visible to your extended family (23
people): Peter, Alison, Sam… Change". That list is how the owner checks
the default does what they expect, and it's the starting point for
"Specific people" (tick and untick names). The defaults themselves can be
tuned later by looking at these lists in practice.

**Whose family? The anchor person.** Visibility is measured from one Person
in the tree, the item's **anchor**:
- **Media:** the uploader's linked Person by default.
- **Person pages:** the person the page is about. Their family sees it, not
  the family of whoever typed it in. This also works for people who have
  died or have no login (Gladys, Hull Nana).
- **Other pages:** the author's Person.

The owner can move the anchor. This matters more than it sounds: Nat
uploaded nearly all of the photo archive, so a photo of Brenda's family
anchored on Nat is hidden from Brenda's own daughters, who are further from
Nat than first cousins. Anchoring that photo on Brenda, or on Alison, puts
it in front of the people it's about. See "Existing content".

## Working out relatedness from the tree

Everything comes from the PARENT_OF and SPOUSE_OF links already used by
`lib/family-graph.ts`. For anchor A, the circles are:

| Relation | From the graph |
|---|---|
| Parents, children | direct PARENT_OF links |
| Spouse | SPOUSE_OF or EX_SPOUSE_OF |
| Siblings | other children of A's parents (one shared parent is enough) |
| Grandparents, grandchildren | two PARENT_OF steps |
| Aunts and uncles | other children of A's grandparents |
| First cousins | children of those aunts and uncles |
| Nieces and nephews | children of A's siblings |
| First cousins' children | children of those first cousins |

- **Immediate** is the first three rows. **Extended** adds the last five.
- **Then add partners.** Every spouse or partner (SPOUSE_OF or
  EX_SPOUSE_OF) of anyone in the circle joins that same circle: a
  sister-in-law is in Immediate, a cousin's husband or a granddaughter's
  wife is in Extended. Only the partner is added, not the partner's own
  family.
  It reaches two generations up and two down (grandparents to
  grandchildren), sideways to aunts, uncles, cousins, nieces and nephews,
  and down one more from the cousins. It stops there. Parents' cousins
  (great-aunts' children) are **not** included; they aren't on the tree
  today anyway.
- **Exes stay in.** A divorced partner keeps the access the marriage gave
  them: an anchor's ex is in Immediate, an aunt's ex-husband (Rodney, say)
  is in Extended. This differs on purpose from the tree *drawing*, which
  doesn't merge an ex's family in.
- A viewer sees the item if their linked Person is in the right circle.
  Members with no linked Person see only Everyone content, their own
  uploads, and items they're named on as Specific people.
- This is a few set lookups over about 60 people per request, so it's cheap
  enough to compute every time with nothing cached.

**Decided by Nat (2026-12-21):**
- Extended includes nieces and nephews and first cousins' children. It
  stops there; parents' cousins are out.
- Spouses and partners are in whatever circle their partner is in. Ex-spouses
  are not removed.
- Nat decides who gets a login; each person decides who sees what they
  make.
- Members can choose Immediate, Extended, Everyone, Only me or specific
  people.

**Still open:**
- **Is "Everyone" a choice members get?** Nat listed it once as a
   choice and left it out the second time. It's needed either way for
   existing content during the changeover. [Offer it, below the others.]

**Gaps in the tree mean less access, never more.** If a link is missing,
someone simply doesn't see an item. Admins fix that by fixing the tree
(see "Admin overrides").

## Why there's no maternal/paternal setting

An earlier draft gave each item a side (Paternal, Maternal or Both). That's
been dropped (Nat, 2026-12-21). The point was that one side of someone's
family shouldn't see the other side's things. The anchor already does that.

**Example:**
- Nat's maternal cousin John Greenwood uploads a photo. It's measured from
  John, so it reaches John's grandparents, aunts, uncles and cousins.
- That includes Nat, but not Nat's Steven cousins, who aren't related to
  John.
- The same works in reverse for the Steven cousins' uploads.

Only people related to both sides see across: Nat and Nat's siblings and
parents. That's because the two families genuinely meet in them.

**One case to watch:** Nat's own uploads. Measured from Nat, both sets of
Nat's cousins are in Nat's extended family. Measured from Peter, only the
Steven side is in; measured from Alison, only the Greenwood side. So an archive photo of the Steven grandparents should be anchored
on Peter, not on Nat (see "Existing content"). An item can still be
narrowed to Immediate family or Only me.

## View vs edit permissions

Using one setting for both would break in two directions:
- **If you need edit rights to view,** then "anyone can edit" means
  everyone sees everything, and the privacy is gone.
- **If being able to view gives full control,** then anyone in the circle
  can widen it ("make it Everyone") or delete it. The privacy holds
  only until the least careful relative touches it.

So there are three separate permissions:

| Permission | Who |
|---|---|
| **View** | Decided by level and anchor, as above. |
| **Edit content** (caption, page text, dates, tags, rotate, add to an album) | Anyone who can view it, exactly as today. Every change goes in the change log with undo. You can't edit what you can't see. |
| **Control** (visibility level, anchor, delete) | The **owner** and admins. The owner is the uploader for media, the author for pages, and for a person page the person themselves once they have a login (before that, the author and admins). |

Rules that keep editing from leaking:
- **No edit can widen the audience.** Tags, captions, album membership and
  tree edits change what an item says, never who can see it. One exception
  is unavoidable: fixing the tree changes who is a cousin. Tree edits
  already show up in the change log.
- **Albums don't override their photos.** An album has its own visibility,
  and shows each viewer only the photos they can see. A hidden cover photo
  falls back to the next visible one.
- **Tagging someone doesn't give them access.** If they're outside the
  audience, the owner gets a "tagged someone who can't see this, share
  with them?" hint, and the owner decides.
- **The change log follows the content.** Old values of a page you can't
  see don't appear in history, the admin change log excepted.
- **Narrowing is always safe.** The owner can tighten at any time. Widening
  is shown as a confirmation: "23 more people will see this".

## Admin overrides

- **See everything.** This is needed for moderation, undo and fixing the
  tree, and it's true at the database level anyway. Admin views of content
  they otherwise couldn't see carry a small "visible to you as admin"
  marker.
- **Change any item's level, anchor or owner.** Each change is logged
  in the change log like other edits, so it can be undone.
- **"Preview as".** Browse the site as a chosen member, read-only, to check
  what they see. This is also how the feature gets tested before launch.
- **Fix access by fixing the tree.** Missing parent links are the usual
  reason someone can't see something. The admin people list should flag
  members with no linked Person or no parents recorded, since they see the
  least.
- **Bulk tools for the changeover:** set the anchor or level for a
  whole album or a selection.

## Where it has to be enforced

All checks go through one server-side function, something like
`canView(viewer, item)`. A hidden item has to be missing everywhere, not
just from one page:
- **Pages and the people list:** person pages, galleries, albums, home-page
  "recent" lists, search, and people's tagged-photo lists.
- **File routes:** `/api/media/[id]/full`, `/thumbnail`, `/download`.
  These are guessable by id today, so they must check too.
- **Trees and faces:** the family-tree selection card (photo and the first
  paragraph of the page), face clusters and suggestions.
- **History and previews:** the change log, and page metadata used for
  link previews.

Plan for the **person in the tree**: the name, years and links stay
visible to anyone whose tree includes that person (as today), so the tree
doesn't develop holes. The page **body** and photos follow the page's
level. A page set to Only me shows its card and "This page is private".

## Existing content

Today:
- 511 media items: 508 uploaded by Nat, 66 tagged.
- 8 albums.
- One page per person, nearly all seeded by Nat or the member themselves.

Applying the new default straight away would anchor almost the whole
archive on Nat and hide much of it from the people in the photos (the
Brenda example above). So, in this order:

1. **Migration:** give every existing item the level Everyone, and
   anchor = uploader or the page's person. Nobody loses access on day
   one, and only new uploads get the Extended default.
2. **Admin review, album by album.** Using the bulk tools, set each album's
   anchor to the family it's about (the Greenwood albums on Alison or
   Phillip, the Steven ones on Peter), and set it to Extended. Tagged
   photos get a suggested anchor from their tags to speed this up.
3. **Person pages** move to Extended, anchored on the person, unless the
   review says otherwise. Alison's interview recordings probably stay Whole
   family.
4. **Members can narrow** their own uploads and their own page at any
   time.

Before the migration, back up the database to
`~/Projects/family-wiki-backups`, as for any schema change. The migration
adds three columns:
- `visibility` (`OWNER`, `IMMEDIATE`, `EXTENDED`, `EVERYONE`, `CHOSEN`),
  default `EVERYONE` for existing rows
- `anchorPersonId`
- `ownerId`

They go on Media, Page and Album, plus one new table listing the people
picked for `CHOSEN` items (item, person). Nothing is deleted.

## Build order

1. Media: the columns, `canView`, the file routes, gallery and album
   filtering, the upload form with its "who'll have access" list, owner
   controls, and Preview as.
2. Pages and albums, using the same columns and checks.
3. The review tools, then the review itself.

Check every new screen at phone width (390 and 360 px), as with other UI
work.
