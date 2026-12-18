// Family-tree scoping and layout. Pure functions over people + relationships,
// so the tree page can compute everything server-side and hand the client a
// finished layout. See docs/family-tree.md for the rules and why.
import dagre from "@dagrejs/dagre";
import { CARD_H, CARD_W } from "./family-tree-size";

export type RelType = "PARENT_OF" | "SPOUSE_OF" | "EX_SPOUSE_OF";

export interface Rel {
  personAId: string;
  personBId: string;
  type: RelType;
}

interface Index {
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, { id: string; ex: boolean }[]>;
}

function push<V>(map: Map<string, V[]>, key: string, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function indexRelationships(rels: Rel[]): Index {
  const index: Index = { parents: new Map(), children: new Map(), partners: new Map() };
  for (const r of rels) {
    if (r.type === "PARENT_OF") {
      push(index.children, r.personAId, r.personBId);
      push(index.parents, r.personBId, r.personAId);
    } else {
      const ex = r.type === "EX_SPOUSE_OF";
      push(index.partners, r.personAId, { id: r.personBId, ex });
      push(index.partners, r.personBId, { id: r.personAId, ex });
    }
  }
  return index;
}

/**
 * Who appears in `focusId`'s tree: their ancestors, every descendant of those
 * ancestors (so aunts, uncles, cousins, siblings, their own children…), and
 * the partners of everyone in that set, plus the same for the focus's
 * current partner. Other partners' own parents are *not* followed, which is
 * what keeps a cousin on one side from seeing the other side of the family.
 */
export function treeScope(focusId: string, index: Index): Set<string> {
  // A current partner's family is your family too: parents see both sides,
  // and someone who married in sees their spouse's tree. Ex-partners' trees
  // aren't merged in.
  const scope = bloodlineScope(focusId, index);
  for (const partner of index.partners.get(focusId) ?? []) {
    if (!partner.ex) for (const id of bloodlineScope(partner.id, index)) scope.add(id);
  }
  return scope;
}

function bloodlineScope(focusId: string, index: Index): Set<string> {
  const ancestors = new Set<string>([focusId]);
  const stack = [focusId];
  while (stack.length) {
    const id = stack.pop()!;
    for (const p of index.parents.get(id) ?? []) {
      if (!ancestors.has(p)) {
        ancestors.add(p);
        stack.push(p);
      }
    }
  }

  const blood = new Set<string>(ancestors);
  const queue = [...ancestors];
  while (queue.length) {
    const id = queue.pop()!;
    for (const c of index.children.get(id) ?? []) {
      if (!blood.has(c)) {
        blood.add(c);
        queue.push(c);
      }
    }
  }

  const scope = new Set(blood);
  for (const id of blood) {
    for (const partner of index.partners.get(id) ?? []) scope.add(partner.id);
  }
  return scope;
}

/** Number of direct ancestors plus direct descendants. */
export function countLineal(id: string, index: Index): number {
  return walk(id, index.parents) + walk(id, index.children);
}

function walk(id: string, edges: Map<string, string[]>): number {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    for (const c of edges.get(stack.pop()!) ?? []) {
      if (!seen.has(c)) {
        seen.add(c);
        stack.push(c);
      }
    }
  }
  return seen.size;
}

// ---------------------------------------------------------------------------
// Layout

const COUPLE_GAP = 20;
const RANK_SEP = 72;

export interface LaidOutPerson {
  id: string;
  x: number; // card centre
  y: number;
}

export interface TreeLayout {
  width: number;
  height: number;
  people: LaidOutPerson[];
  /** Horizontal links between partners (card mid-height). */
  partnerLinks: { x1: number; x2: number; y: number; ex: boolean }[];
  /** Orthogonal SVG paths from parents down to each child. */
  childPaths: string[];
}

/** Group partners into side-by-side units, e.g. [ex, person, spouse]. */
function partnerUnits(scope: Set<string>, index: Index): string[][] {
  const seen = new Set<string>();
  const units: string[][] = [];
  for (const start of scope) {
    if (seen.has(start)) continue;
    const component: string[] = [];
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const id = stack.pop()!;
      component.push(id);
      for (const p of index.partners.get(id) ?? []) {
        if (scope.has(p.id) && !seen.has(p.id)) {
          seen.add(p.id);
          stack.push(p.id);
        }
      }
    }
    units.push(orderUnit(component, scope, index));
  }
  return units;
}

// Lay a partner group out as a chain so each person sits next to the
// partner(s) they're linked to: start from an end of the chain.
function orderUnit(members: string[], scope: Set<string>, index: Index): string[] {
  if (members.length < 3) return members;
  const degree = (id: string) =>
    (index.partners.get(id) ?? []).filter((p) => scope.has(p.id)).length;
  const start = members.find((m) => degree(m) === 1) ?? members[0];
  const ordered = [start];
  const used = new Set(ordered);
  while (ordered.length < members.length) {
    const last = ordered[ordered.length - 1];
    const next =
      (index.partners.get(last) ?? []).find((p) => scope.has(p.id) && !used.has(p.id))?.id ??
      members.find((m) => !used.has(m))!;
    ordered.push(next);
    used.add(next);
  }
  return ordered;
}

function unitWidth(n: number) {
  return n * CARD_W + (n - 1) * COUPLE_GAP;
}

export function layoutTree(scope: Set<string>, index: Index): TreeLayout {
  const units = partnerUnits(scope, index);
  const unitOf = new Map<string, number>();
  units.forEach((u, i) => u.forEach((id) => unitOf.set(id, i)));

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 36, ranksep: RANK_SEP, marginx: 24, marginy: 24 });
  g.setDefaultEdgeLabel(() => ({}));
  units.forEach((u, i) => g.setNode(String(i), { width: unitWidth(u.length), height: CARD_H }));

  const inScopeParents = (id: string) =>
    (index.parents.get(id) ?? []).filter((p) => scope.has(p));

  for (const id of scope) {
    for (const p of inScopeParents(id)) {
      const from = String(unitOf.get(p));
      const to = String(unitOf.get(id));
      if (from !== to && !g.hasEdge(from, to)) g.setEdge(from, to);
    }
  }

  dagre.layout(g);

  const unitCentre = (i: number) => g.node(String(i));

  // Within a couple, put each person on the side their own parents are on,
  // so lines from two families don't cross over each other.
  units.forEach((unit, i) => {
    if (unit.length !== 2) return;
    const parentX = (id: string) => {
      const ps = inScopeParents(id);
      if (!ps.length) return null;
      return unitCentre(unitOf.get(ps[0])!).x;
    };
    const [a, b] = unit;
    const ax = parentX(a);
    const bx = parentX(b);
    const here = unitCentre(i).x;
    if (
      (ax !== null && bx !== null && ax > bx) ||
      (ax !== null && bx === null && ax > here) ||
      (ax === null && bx !== null && bx < here)
    ) {
      unit.reverse();
    }
  });

  const pos = new Map<string, LaidOutPerson>();
  units.forEach((unit, i) => {
    const c = unitCentre(i);
    const left = c.x - unitWidth(unit.length) / 2;
    unit.forEach((id, j) => {
      pos.set(id, { id, x: left + j * (CARD_W + COUPLE_GAP) + CARD_W / 2, y: c.y });
    });
  });

  const partnerLinks: TreeLayout["partnerLinks"] = [];
  for (const unit of units) {
    for (let j = 0; j + 1 < unit.length; j++) {
      const a = pos.get(unit[j])!;
      const b = pos.get(unit[j + 1])!;
      const ex = (index.partners.get(unit[j]) ?? []).some((p) => p.id === unit[j + 1] && p.ex);
      partnerLinks.push({ x1: a.x + CARD_W / 2, x2: b.x - CARD_W / 2, y: a.y, ex });
    }
  }

  const childPaths: string[] = [];
  for (const id of scope) {
    const ps = inScopeParents(id).map((p) => pos.get(p)!);
    if (!ps.length) continue;
    const child = pos.get(id)!;
    const sameRow = ps.every((p) => p.y === ps[0].y);
    const ox = ps.reduce((sum, p) => sum + p.x, 0) / ps.length;
    // Two parents side by side: drop from the gap between them. One parent
    // (or parents a card apart): drop from the bottom of the card.
    const startsInGap = ps.length > 1 && sameRow && ps.length % 2 === 0;
    const oy = startsInGap ? ps[0].y : ps[0].y + CARD_H / 2;
    const childTop = child.y - CARD_H / 2;
    const busY = childTop - RANK_SEP / 2;
    childPaths.push(`M${ox},${oy} V${busY} H${child.x} V${childTop}`);
  }

  const graph = g.graph();
  return {
    width: graph.width ?? 0,
    height: graph.height ?? 0,
    people: [...pos.values()],
    partnerLinks,
    childPaths,
  };
}
