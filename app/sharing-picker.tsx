"use client";

import { useEffect, useState } from "react";
import type { VisibilityLevel } from "@/lib/privacy";
import { inputClass, labelClass } from "@/lib/ui";

export interface SharingValue {
  level: VisibilityLevel;
  /** Whose family the levels are counted from. */
  anchorId: string | null;
  added: string[];
  removed: string[];
}

interface Family {
  anchorId: string | null;
  viewerPersonId: string | null;
  immediate: string[];
  extended: string[];
  people: { id: string; name: string; deceased: boolean; hasLogin: boolean; isAdmin: boolean }[];
}

const LEVELS: { level: VisibilityLevel; label: string; text: string }[] = [
  {
    level: "IMMEDIATE",
    label: "Immediate family",
    text: "Parents, brothers and sisters, children, and their partners.",
  },
  {
    level: "EXTENDED",
    label: "Extended family",
    text: "Also grandparents, grandchildren, aunts, uncles, first cousins, nieces and nephews, cousins' children, and their partners.",
  },
  { level: "EVERYONE", label: "Everyone", text: "Everyone in the family with a login." },
];

function baseOf(value: SharingValue, family: Family): Set<string> {
  if (value.level === "EVERYONE") return new Set(family.people.map((p) => p.id));
  return new Set(value.level === "IMMEDIATE" ? family.immediate : family.extended);
}

// The same rules as lib/access.ts, for showing the names: the owner and
// admins always, then added people, then the level minus removed people.
function audienceOf(value: SharingValue, family: Family, ownerId: string | null) {
  const base = baseOf(value, family);
  return family.people.filter(
    (p) =>
      !p.deceased &&
      (p.id === ownerId ||
        p.isAdmin ||
        value.added.includes(p.id) ||
        (base.has(p.id) && !value.removed.includes(p.id))),
  );
}

// No value yet means the default, counted from the signed-in person.
const keyOf = (value: SharingValue | null) => (value ? (value.anchorId ?? "none") : "");

/**
 * Pick who can see something: a level, then the resulting people by name, to
 * remove or add to. `value` null shows the default (extended family), which is
 * also what the server uses when no settings are sent.
 */
export function SharingPicker({
  value,
  onChange,
  ownerPersonId,
  saved,
}: {
  value: SharingValue | null;
  onChange: (value: SharingValue) => void;
  /** Leave out for something the signed-in person is creating. */
  ownerPersonId?: string | null;
  /** Current settings, to point out when a change lets more people in. */
  saved?: SharingValue;
}) {
  const [families, setFamilies] = useState<Record<string, Family>>({});
  const [failed, setFailed] = useState(false);
  const key = keyOf(value);
  const family = families[key];

  useEffect(() => {
    if (family) return;
    let stale = false;
    fetch(`/api/sharing/family${key ? `?anchor=${encodeURIComponent(key)}` : ""}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: Family) => {
        if (!stale) setFamilies((prev) => ({ ...prev, [key]: data }));
      })
      .catch(() => {
        if (!stale) setFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [key, family]);

  // While another person's family loads, keep the form in place.
  const known = family ?? Object.values(families)[0];
  if (!known) {
    return (
      <p className="text-sm text-muted">
        {failed ? "Couldn't load the family list. Please try again." : "Loading…"}
      </p>
    );
  }

  const current: SharingValue = value ?? {
    level: "EXTENDED",
    anchorId: known.anchorId,
    added: [],
    removed: [],
  };
  const ownerId = ownerPersonId === undefined ? known.viewerPersonId : ownerPersonId;
  const anchor = known.people.find((p) => p.id === current.anchorId);

  const base = family ? baseOf(current, family) : null;
  const audience = family ? audienceOf(current, family, ownerId) : [];
  const withLogin = audience.filter((p) => p.hasLogin);
  const withoutLogin = audience.filter((p) => !p.hasLogin);
  const audienceIds = new Set(audience.map((p) => p.id));
  const others = known.people.filter((p) => !p.deceased && !audienceIds.has(p.id));
  const removed = others.filter((p) => base?.has(p.id) && current.removed.includes(p.id));

  const savedFamily = saved ? families[keyOf(saved)] : undefined;
  const before =
    saved && savedFamily
      ? new Set(audienceOf(saved, savedFamily, ownerId).map((p) => p.id))
      : null;
  const newcomers = before ? withLogin.filter((p) => !before.has(p.id)).length : 0;

  function remove(id: string) {
    onChange({
      ...current,
      added: current.added.filter((p) => p !== id),
      removed: base?.has(id) ? [...current.removed.filter((p) => p !== id), id] : current.removed,
    });
  }
  function add(id: string) {
    onChange({
      ...current,
      removed: current.removed.filter((p) => p !== id),
      added: base?.has(id) ? current.added : [...current.added.filter((p) => p !== id), id],
    });
  }

  const chip = (p: Family["people"][number]) => {
    const note =
      p.id === known.viewerPersonId
        ? "you"
        : p.id === ownerId
          ? "owner"
          : p.isAdmin
            ? "admin"
            : null;
    const fixed = p.id === ownerId || p.isAdmin;
    return (
      <li
        key={p.id}
        className="flex min-h-9 max-w-full items-center rounded-full border border-border bg-card pl-3 text-sm"
      >
        <span className={`min-w-0 truncate ${fixed ? "pr-3" : ""}`}>
          {p.name}
          {note && <span className="text-muted"> ({note})</span>}
        </span>
        {!fixed && (
          <button
            type="button"
            onClick={() => remove(p.id)}
            aria-label={`Remove ${p.name}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center text-base text-muted hover:text-foreground"
          >
            ×
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className={`${labelClass} mb-1`}>Who can see this</legend>
        {LEVELS.map((l) => (
          <label
            key={l.level}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
              current.level === l.level ? "border-accent bg-accent-soft" : "border-border bg-card"
            }`}
          >
            <input
              type="radio"
              checked={current.level === l.level}
              onChange={() => onChange({ ...current, level: l.level })}
              className="mt-1 shrink-0 accent-accent"
            />
            <span className="min-w-0 text-sm">
              <span className="font-medium">{l.label}</span>
              <span className="mt-0.5 block text-muted">{l.text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {current.level !== "EVERYONE" && (
        <label className="block text-sm">
          <span className={labelClass}>Whose family?</span>
          <select
            value={current.anchorId ?? ""}
            onChange={(e) => {
              setFailed(false);
              onChange({ ...current, anchorId: e.target.value || null });
            }}
            className={`${inputClass} mt-1`}
          >
            {!anchor && <option value="">Choose someone</option>}
            {known.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.id === known.viewerPersonId ? " (you)" : ""}
              </option>
            ))}
          </select>
        </label>
      )}

      {!family ? (
        <p className="text-sm text-muted">
          {failed ? "Couldn't load this family. Please try again." : "Loading…"}
        </p>
      ) : (
        <div>
          <p className="text-sm font-medium" aria-live="polite">
            {withLogin.length === 1 ? "1 person" : `${withLogin.length} people`} can see this
            {newcomers > 0 && (
              <span className="font-normal text-accent">
                {" "}
                ({newcomers} more than now)
              </span>
            )}
          </p>
          <ul className="mt-2 flex max-h-64 flex-wrap gap-2 overflow-y-auto">
            {withLogin.map(chip)}
          </ul>
          {withoutLogin.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer py-1 text-muted">
                {withoutLogin.length} more without a login, who could see it if they get one
              </summary>
              <ul className="mt-2 flex flex-wrap gap-2">{withoutLogin.map(chip)}</ul>
            </details>
          )}

          {removed.length > 0 && (
            <div className="mt-3">
              <p className="text-sm text-muted">Removed</p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {removed.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => add(p.id)}
                      className="min-h-9 rounded-full border border-dashed border-border px-3 text-sm text-muted hover:border-accent hover:text-accent"
                    >
                      <span className="line-through">{p.name}</span> · Add back
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {others.length > 0 && (
            <select
              aria-label="Add someone who can see this"
              value=""
              onChange={(e) => e.target.value && add(e.target.value)}
              className={`${inputClass} mt-3`}
            >
              <option value="">+ Add someone</option>
              {others.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <p className="mt-2 text-xs text-muted">
            The site admin can always see everything.
          </p>
        </div>
      )}
    </div>
  );
}
