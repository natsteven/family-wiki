# Family tree view

`/people` shows one person's family as a pannable 2D chart. Code:
`lib/family-graph.ts` (who's in the tree, and the layout),
`app/people/page.tsx` (picks whose tree, runs it all server-side),
`app/people/tree-view.tsx` (the scrollable view and the selection card).

## Whose tree

1. `?focus=<person-slug>` if present ("Show their tree" links set this).
2. Otherwise the signed-in user's linked Person (`Person.userId`).
3. Otherwise a fallback: the person whose tree covers the most people,
   preferring people with parents recorded, then the fewest direct
   ancestors + descendants (a middle generation rather than the youngest
   grandchild). The admin account isn't linked to a Person, so it lands here.

## Who is in it (`treeScope`)

For the focus person F:

- F's ancestors (all generations),
- every descendant of those ancestors (siblings, aunts, cousins, F's own
  children…),
- the partners (spouse or ex) of everyone above,
- and the same again starting from F's **current** partner(s).

Partners' own parents are not followed. That is the point: a cousin on the
mother's side sees the mother's side plus the father as "married in", but
not the father's parents and siblings. F's children, having both parents
as ancestors, see both sides. The partner rule means parents see each
other's families, and someone who married in sees their spouse's family
rather than just the two of them. Ex-partners' families are not merged in.

There's no privacy here: this only decides what's *drawn*. Every person
page is still readable by URL. See [auth.md](./auth.md).

## Layout

Couples (people linked by SPOUSE_OF/EX_SPOUSE_OF within the scope) become
one side-by-side unit, chained so each sits next to the partner they're
linked to (e.g. `[ex, person, spouse]`). Units are laid out top-to-bottom
by `@dagrejs/dagre` with one edge per parent-unit → child-unit, so
generations land on rows even when two family lines meet in a marriage.
Afterwards each two-person unit is flipped if needed so each partner sits on
the side their own parents are on, which keeps lines from crossing.

Lines are drawn by us, not dagre: a horizontal link between partners
(dashed for exes), and for each child an orthogonal path from between their
parents (or the bottom of a single parent's card) down to a bus line above
the child's row. Card size lives in `lib/family-tree-size.ts` so the client
can use it without bundling dagre.

## View

The tree is a native scroll container (so touch swiping, trackpads and
momentum all work), padded by half a screen on every side so anyone can
be centred. Mouse users can also drag. Zoom is the +/− buttons, scaling the
content with a CSS transform while keeping the centre point fixed. Pinch
zoom is not implemented. Tapping a person smoothly scrolls them to the
centre of the space above the bottom card, which shows their photo (the
profile photo, else their newest tagged photo), years, and either their
short bio or the first paragraph of their page.
