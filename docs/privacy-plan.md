# Privacy plan (proposal)

Status: proposal, 2026-12-21. Nothing here is built yet. Today every
signed-in member can see and edit everything (see [auth.md](./auth.md)).

## Summary

- Every photo, video, recording and page gets a **visibility level**. A new
  upload defaults to **Extended family**: the uploader's close family plus
  grandparents, grandchildren, aunts and uncles (and their spouses), first
  cousins, and nieces and nephews. The other choices are **Immediate
  family** and **Only me**.
- Who counts as family is **worked out from the tree** at the moment
  someone looks, so fixing the tree fixes access. It is never stored per
  photo.
- Divorce doesn't take anyone out: an ex-spouse keeps the access a spouse
  in that position would have.
- Each item also has a **side**: Paternal, Maternal or Both. Relatives who
  are only on the father's side see only Paternal and Both items, and
  likewise for the mother's side. Close family (parents, siblings,
  children, grandchildren, nieces and nephews) see every side. **Open
  question:** whether to store a side on each item at all (see that
  section).
- **Seeing and editing stay separate.** Anyone who can see an item can still
  edit its caption, text and tags, as now. Only its **owner** (or an admin)
  can change who sees it. An edit, a new tag or a tree change made by
  someone else can never widen an item's audience.
- **Admins** can see everything, change any item's settings, and preview
  the site as a given member. The "Only me" label says so honestly.
- **Existing content** (511 photos, 508 of them uploaded by Nat) is first
  set to a temporary **Whole family** level, matching today. It is then
  narrowed by a review, not switched in one go. See the last section for
  why.
- Build order: photos and other media first, then pages and albums, using
  the same rules.

## Visibility levels and the default

| Level | Who can see it |
|---|---|
| Only me | The owner. Admins too (the label says "Only you and the site admins"). |
| Immediate family | The owner, their spouse (or ex-spouse), parents, siblings (including half-siblings) and children. |
| **Extended family** (default) | Immediate family, plus grandparents, grandchildren, aunts and uncles and their spouses, first cousins, and nieces and nephews, subject to the side rule. |
| Whole family | Everyone with a login. This is how things work today. Used for existing content during the changeover, and for things meant for everyone (Alison's interview, say). Probably owner- or admin-chosen only. |

The default is set on upload and can be changed later by the owner (see
"View vs edit"). The upload form shows it as a sentence rather than a
dropdown: "Visible to your extended family (23 people). Change".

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
| Aunts and uncles | other children of A's grandparents, plus their spouses and ex-spouses |
| First cousins | children of those aunts and uncles |
| Nieces and nephews | children of A's siblings |

- **Immediate** is the first three rows. **Extended** adds the last four.
  It reaches two generations up and two down (grandparents to
  grandchildren), and one step sideways at each level.
- **Exes stay in.** A divorced relative keeps the access the marriage gave
  them: an anchor's ex is in Immediate, an aunt's ex-husband (Rodney, say)
  is in Extended. Only the ex themselves is included, not their own
  family. This differs on purpose from the tree *drawing*, which doesn't
  merge an ex's family in.
- A viewer sees the item if their linked Person is in the right circle.
  Members with no linked Person see only Whole family content and their own
  uploads.
- This is a few set lookups over about 60 people per request, so it's cheap
  enough to compute every time with nothing cached.

**Decided by Nat (2026-12-21):** nieces and nephews are in Extended;
aunts' and uncles' spouses are in Extended; ex-spouses are not removed.

**Still open:**
1. **"Once removed" relatives.** Nat said "once removed would be included,
   definitely". That could mean nieces and nephews (now in), or it could
   mean cousins once removed too (a cousin's children, a parent's cousins).
   Including those widens Extended noticeably. Needs confirming.
2. **Cousins' and grandchildren's spouses** (a cousin's husband, a
   granddaughter's wife). Not covered by the answers so far. [Leave them
   out for now. The owner can always widen an item.]

**Gaps in the tree mean less access, never more.** If a link is missing,
someone simply doesn't see an item. Admins fix that by fixing the tree
(see "Admin overrides").

## Maternal and paternal separation

Every relative in A's circle gets a side label:

- **Paternal:** reached through A's father (paternal grandparents, father's
  siblings, their children).
- **Maternal:** reached through A's mother.
- **Close:** parents, siblings, spouse or ex-spouse, children,
  grandchildren, nieces and nephews. They see every side.

Every item gets a **side**: Paternal, Maternal or Both. A viewer sees it
when the level lets them in AND (their label is Close, OR the item is Both,
OR the item matches their side).

**Example.** Nat uploads a photo of his Steven grandparents and marks it
Paternal:
- His Steven cousins see it.
- His Greenwood cousins don't.
- His parents and siblings do.

**How an item's side is set:**
- **On upload,** it's suggested from the tags. If everyone tagged sits on
  one side of the anchor, that side is suggested; otherwise Both. The owner
  confirms it with one tap.
- **After that, it's stored.** Later tags added by other people don't
  change it. Recomputing it from tags would let anyone who can tag flip
  which side sees an item.
- **Untagged uploads** default to Both. For an archive photo, the upload
  form asks "Which side of the family is this?", with Both preselected.

**Open question: store a side, or work it out from tags?** Nat questioned
whether items need a maternal/paternal tag at all. Three options:

- **A. Stored side (as above).** The owner confirms the side on upload.
  - For: predictable. Nobody else's edit changes who sees the item.
  - Against: one more thing to set on every upload, and untagged archive
    photos need a side chosen by hand during the review.
- **B. No stored side; work it out from who's tagged, each time someone
  looks.** The side follows whoever is tagged in the item, so tagging only
  Steven relatives makes it Paternal, and tagging people from both sides
  makes it Both.
  - For: nothing extra to set, and the side always matches the tags.
  - Against: tags become a privacy control that anyone who can see the
    item can change. Tagging one maternal relative in a paternal photo
    opens it to the whole maternal side. Untagged items are Both, so
    the archive is open to both sides until it's tagged. If B is chosen,
    tag edits that would widen an item should need the owner's OK, or at
    least show up in the owner's notifications.
- **C. No side rule at all.** Extended family is just the circle, both
  sides. Simplest, but a maternal cousin sees photos of the paternal
  grandparents.

[No recommendation yet; this needs Nat's call. A is the safest. B is the
least work for uploaders.]

**Where the side rule applies.** Only at the Extended level. Immediate and
Only me are already inside close family. Whole family ignores sides.

**Half-relatives** follow the parent they're reached through. A half-sibling
through the father is Close anyway, being a sibling. A half-uncle on the
father's side is Paternal.

## View vs edit permissions

Using one setting for both would break in two directions:
- **If you need edit rights to view,** then "anyone can edit" means
  everyone sees everything, and the privacy is gone.
- **If being able to view gives full control,** then anyone in the circle
  can widen it ("make it Whole family") or delete it. The privacy holds
  only until the least careful relative touches it.

So there are three separate permissions:

| Permission | Who |
|---|---|
| **View** | Decided by level, anchor and side, as above. |
| **Edit content** (caption, page text, dates, tags, rotate, add to an album) | Anyone who can view it, exactly as today. Every change goes in the change log with undo. You can't edit what you can't see. |
| **Control** (visibility level, side, anchor, delete) | The **owner** and admins. The owner is the uploader for media, the author for pages, and for a person page the person themselves once they have a login (before that, the author and admins). |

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
- **Change any item's level, side, anchor or owner.** Each change is logged
  in the change log like other edits, so it can be undone.
- **"Preview as".** Browse the site as a chosen member, read-only, to check
  what they see. This is also how the feature gets tested before launch.
- **Fix access by fixing the tree.** Missing parent links are the usual
  reason someone can't see something. The admin people list should flag
  members with no linked Person or no parents recorded, since they see the
  least.
- **Bulk tools for the changeover:** set the anchor, side or level for a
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

1. **Migration:** give every existing item the level Whole family, side
   Both, anchor = uploader or the page's person. Nobody loses access on day
   one, and only new uploads get the Extended default.
2. **Admin review, album by album.** Using the bulk tools, set each album's
   anchor to the family it's about (the Greenwood albums on Alison or
   Phillip, the Steven ones on Peter), its side, and Extended. Tagged
   photos get a suggested anchor and side from their tags to speed this
   up.
3. **Person pages** move to Extended, anchored on the person, unless the
   review says otherwise. Alison's interview recordings probably stay Whole
   family.
4. **Members can narrow** their own uploads and their own page at any
   time.
5. **After the review, retire Whole family as a choice for members.** It
   stays available to admins.

Before the migration, back up the database to
`~/Projects/family-wiki-backups`, as for any schema change. The migration
adds four columns:
- `visibility` (`OWNER`, `IMMEDIATE`, `EXTENDED`, `FAMILY`), default
  `FAMILY` for existing rows
- `side` (`PATERNAL`, `MATERNAL`, `BOTH`)
- `anchorPersonId`
- `ownerId`

They go on Media, Page and Album. Nothing is deleted.

## Build order

1. Media: the columns, `canView`, the file routes, gallery and album
   filtering, the upload form, owner controls, and Preview as.
2. Pages and albums, using the same columns and checks.
3. The review tools, then the review itself, then retiring Whole family
   for members.

Check every new screen at phone width (390 and 360 px), as with other UI
work.
