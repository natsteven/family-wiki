// Who counts as whose family, worked out from the tree. Pure functions; the
// database side is in lib/access.ts. The rules and why: docs/privacy.md.
import type { Rel } from "./family-graph";

export const VISIBILITY_LEVELS = ["IMMEDIATE", "EXTENDED", "EVERYONE"] as const;
export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];

export interface Circles {
  immediate: Set<string>;
  extended: Set<string>;
}

/** Family circles for any anchor person. Both include the anchor. */
export function circleFinder(rels: Rel[]): (anchorId: string) => Circles {
  const parents = new Map<string, Set<string>>();
  const children = new Map<string, Set<string>>();
  const partners = new Map<string, Set<string>>();
  const link = (map: Map<string, Set<string>>, from: string, to: string) => {
    const set = map.get(from);
    if (set) set.add(to);
    else map.set(from, new Set([to]));
  };
  for (const r of rels) {
    if (r.type === "PARENT_OF") {
      link(children, r.personAId, r.personBId);
      link(parents, r.personBId, r.personAId);
    } else {
      // Exes count as partners here on purpose: divorce doesn't take anyone
      // out of a circle.
      link(partners, r.personAId, r.personBId);
      link(partners, r.personBId, r.personAId);
    }
  }
  const step = (from: Iterable<string>, map: Map<string, Set<string>>) => {
    const out = new Set<string>();
    for (const id of from) for (const next of map.get(id) ?? []) out.add(next);
    return out;
  };
  // Partners join last and only themselves: their own family doesn't follow.
  const withPartners = (ids: Set<string>) => new Set([...ids, ...step(ids, partners)]);

  return (anchorId) => {
    const self = [anchorId];
    const myParents = step(self, parents);
    const myChildren = step(self, children);
    const siblings = step(myParents, children); // one shared parent is enough
    const immediate = new Set([anchorId, ...myParents, ...myChildren, ...siblings]);

    const grandparents = step(myParents, parents);
    const auntsAndUncles = step(grandparents, children);
    const cousins = step(auntsAndUncles, children);
    // `siblings` includes the anchor and `cousins` the siblings, so nieces,
    // nephews and grandchildren are partly covered twice; sets don't mind.
    const extended = new Set([
      ...immediate,
      ...grandparents,
      ...step(myChildren, children), // grandchildren
      ...step(siblings, children), // nieces and nephews
      ...auntsAndUncles,
      ...cousins,
      ...step(cousins, children),
    ]);
    return { immediate: withPartners(immediate), extended: withPartners(extended) };
  };
}
