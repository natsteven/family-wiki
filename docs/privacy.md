# Privacy: who can see what

Every page, album and piece of media has an audience. The background and
Nat's decisions are in [privacy-plan.md](./privacy-plan.md); this describes
what's built.

## The rules

An item has a **level** (`visibility`), an **anchor person**
(`anchorPersonId`, "Whose family?" in the UI) and, on top of the level,
individual people **added or removed** by hand (`AccessChange` rows).

| Level | Who |
|---|---|
| `IMMEDIATE` | the anchor's parents, siblings (one shared parent is enough) and children |
| `EXTENDED` (default for new items) | also grandparents, grandchildren, aunts, uncles, first cousins and their children, nieces and nephews |
| `EVERYONE` | every login |

- Partners, **including exes**, are in whatever circle their partner is in.
  Only the partner, not the partner's own family.
- In order: the owner and admins always see an item; then an added person
  does; a removed person doesn't; otherwise the level decides.
- Circles are worked out from the tree on every request (`lib/privacy.ts`),
  never stored, so fixing the tree fixes access. They aren't symmetrical: a
  cousin's child is in, a parent's cousin isn't. Always start from the anchor.
- A missing link, or no anchor, means fewer people, never more.
- The plan's "Only me" and "Specific people" levels were dropped (Nat,
  2026-12-27) for the three levels plus adding and removing names.

**Owner:** the uploader, the album's creator, or a page's author. A person's
page belongs to that person once they've claimed their login. Only the owner
and admins change the audience. Everyone who can see an item can edit it, as
before; edits, tags and albums never widen an audience.

## Where it's enforced

`lib/access.ts` is the only place that decides. **Any query for pages, albums,
media or faces must include `pageWhere` / `albumWhere` / `mediaWhere(viewer)`**
(or use `findVisible*`), including nested ones such as an album's items or a
person's tagged photos. Hidden items answer 404, the same as missing ones.

- An album shows each viewer only the items they can see, and a hidden cover
  gives way to the first visible photo (`lib/album-cover.ts`).
- A person's name, years and family links are open to every member so the
  tree has no holes. Everything else on their page follows the page.
- Naming a face group only touches faces in photos the viewer can see.
- Changing the audience of a page doesn't touch `updatedAt`.

## Family links need an admin

Links decide who counts as family, so a member adding or removing one sends
a request (`FamilyLinkChange`, `PENDING`) that an admin approves or declines
on `/admin/family-links`; the home page tells admins when some are waiting.
Admins' own changes apply at once and are recorded there too. All of it goes
through `lib/family-links.ts`; nothing else may write `Relationship`.

## UI and API

`app/sharing-picker.tsx` shows the level and the resulting names;
`app/sharing-button.tsx` opens it for existing items. It repeats the audience
rules to list names, so change both together. `GET /api/sharing/family` gives
it the circles; `GET`/`PUT /api/sharing/[media|page|album]/[id]` read and save.
Saving an album can apply the same settings to the items in it.

Items from before this existed were set to `EVERYONE`.

## Known gaps

- Not built from the plan: "Preview as" a member, logging audience changes,
  and hints when someone tagged can't see the item.
