"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TreeLayout } from "@/lib/family-graph";
import { CARD_H, CARD_W } from "@/lib/family-tree-size";

export interface TreePerson {
  id: string;
  slug: string;
  name: string;
  years: string | null;
  photoId: string | null;
  excerpt: string | null;
  x: number;
  y: number;
}

const ZOOMS = [0.4, 0.55, 0.7, 0.85, 1, 1.2];
const SHEET_SPACE = 190; // room the selection card takes at the bottom

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
}

function Photo({ person, className }: { person: TreePerson; className: string }) {
  return person.photoId ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/media/${person.photoId}/thumbnail`}
      alt=""
      loading="lazy"
      draggable={false}
      className={`${className} object-cover`}
    />
  ) : (
    <div
      className={`${className} flex items-center justify-center bg-accent-soft font-serif text-accent`}
      aria-hidden
    >
      {initials(person.name)}
    </div>
  );
}

export function TreeView({
  people,
  focusId,
  viewerId,
  width,
  height,
  partnerLinks,
  childPaths,
}: {
  people: TreePerson[];
  focusId: string;
  viewerId: string | null;
  width: number;
  height: number;
  partnerLinks: TreeLayout["partnerLinks"];
  childPaths: TreeLayout["childPaths"];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);
  const [zoomIndex, setZoomIndex] = useState(4);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const zoom = ZOOMS[zoomIndex];

  // Padding of half a screen on every side, so even people at the edges of
  // the tree can be scrolled to the middle.
  const padX = viewport ? viewport.w / 2 : 0;
  const padY = viewport ? viewport.h / 2 : 0;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setViewport({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scrollToPoint = useCallback(
    (x: number, y: number, opts: { smooth: boolean; sheet: boolean }) => {
      const el = scrollRef.current;
      if (!el || !viewport) return;
      const visibleH = viewport.h - (opts.sheet ? SHEET_SPACE : 0);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({
        left: padX + x * zoom - viewport.w / 2,
        top: padY + y * zoom - visibleH / 2,
        behavior: opts.smooth && !reduce ? "smooth" : "auto",
      });
    },
    [viewport, padX, padY, zoom],
  );

  const byId = new Map(people.map((p) => [p.id, p]));
  const focus = byId.get(focusId);
  const selected = selectedId ? byId.get(selectedId) : undefined;

  // Start centred on the person whose tree this is.
  const centredOnce = useRef(false);
  useLayoutEffect(() => {
    if (!viewport || centredOnce.current || !focus) return;
    centredOnce.current = true;
    scrollToPoint(focus.x, focus.y, { smooth: false, sheet: false });
  }, [viewport, focus, scrollToPoint]);

  // Keep the same point in the middle of the screen when zooming.
  const pendingCentre = useRef<{ x: number; y: number } | null>(null);
  function changeZoom(delta: number) {
    const el = scrollRef.current;
    const next = Math.min(ZOOMS.length - 1, Math.max(0, zoomIndex + delta));
    if (!el || !viewport || next === zoomIndex) return;
    pendingCentre.current = {
      x: (el.scrollLeft + viewport.w / 2 - padX) / zoom,
      y: (el.scrollTop + viewport.h / 2 - padY) / zoom,
    };
    setZoomIndex(next);
  }
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const c = pendingCentre.current;
    if (!el || !viewport || !c) return;
    pendingCentre.current = null;
    el.scrollLeft = padX + c.x * zoom - viewport.w / 2;
    el.scrollTop = padY + c.y * zoom - viewport.h / 2;
  }, [zoom, viewport, padX, padY]);

  function select(person: TreePerson) {
    setSelectedId(person.id);
    scrollToPoint(person.x, person.y, { smooth: true, sheet: true });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Drag-to-pan with a mouse; touch and trackpads scroll natively.
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(
    null,
  );
  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || e.button !== 0 || !scrollRef.current) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      left: scrollRef.current.scrollLeft,
      top: scrollRef.current.scrollTop,
      moved: false,
    };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    const el = scrollRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    el.scrollLeft = d.left - dx;
    el.scrollTop = d.top - dy;
  }
  function onPointerUp() {
    // Let the click handler see `moved` before clearing.
    setTimeout(() => (drag.current = null), 0);
  }
  function onClickCapture(e: React.MouseEvent) {
    if (drag.current?.moved) {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  return (
    <div className="relative min-h-0 flex-1 border-t border-border">
      <div
        ref={scrollRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onClickCapture={onClickCapture}
        className="h-full w-full cursor-grab overflow-auto overscroll-contain select-none active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundAttachment: "local",
        }}
      >
        <div
          className="relative"
          style={{ width: width * zoom + padX * 2, height: height * zoom + padY * 2 }}
          onClick={() => setSelectedId(null)}
        >
          <div
            className="absolute origin-top-left"
            style={{ left: padX, top: padY, width, height, transform: `scale(${zoom})` }}
          >
            <svg width={width} height={height} className="absolute inset-0" aria-hidden>
              <g fill="none" stroke="var(--muted)" strokeOpacity={0.55} strokeWidth={1.5}>
                {childPaths.map((d, i) => (
                  <path key={i} d={d} />
                ))}
                {partnerLinks.map((l, i) => (
                  <line
                    key={i}
                    x1={l.x1}
                    x2={l.x2}
                    y1={l.y}
                    y2={l.y}
                    strokeDasharray={l.ex ? "4 4" : undefined}
                  />
                ))}
              </g>
            </svg>

            {people.map((person) => {
              const isSelected = person.id === selectedId;
              const isFocus = person.id === focusId;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    select(person);
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${person.name}${person.years ? `, ${person.years}` : ""}`}
                  className={`absolute flex flex-col items-center rounded-lg border bg-card px-2 pb-2 pt-2.5 text-center shadow-print transition-colors ${
                    isSelected
                      ? "border-accent ring-2 ring-accent"
                      : isFocus
                        ? "border-accent"
                        : "border-border hover:border-accent"
                  }`}
                  style={{
                    left: person.x - CARD_W / 2,
                    top: person.y - CARD_H / 2,
                    width: CARD_W,
                    height: CARD_H,
                  }}
                >
                  <Photo person={person} className="size-14 shrink-0 rounded-full text-lg" />
                  <span className="mt-2 line-clamp-2 shrink-0 font-serif text-[15px] leading-[1.2]">
                    {person.name}
                  </span>
                  {person.years && (
                    <span className="mt-0.5 text-[11px] text-muted">{person.years}</span>
                  )}
                  {isFocus && person.id === viewerId && (
                    <span className="absolute -top-2.5 rounded-full bg-accent px-2 text-[11px] font-medium text-accent-foreground">
                      You
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-full border border-border bg-card shadow-print">
        <button
          type="button"
          onClick={() => changeZoom(1)}
          disabled={zoomIndex === ZOOMS.length - 1}
          aria-label="Zoom in"
          className="size-10 text-lg disabled:opacity-30"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => changeZoom(-1)}
          disabled={zoomIndex === 0}
          aria-label="Zoom out"
          className="size-10 border-t border-border text-lg disabled:opacity-30"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            const target = selected ?? focus;
            if (target) scrollToPoint(target.x, target.y, { smooth: true, sheet: !!selected });
          }}
          aria-label="Centre the tree"
          className="flex size-10 items-center justify-center border-t border-border"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
          </svg>
        </button>
      </div>

      {selected && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3">
          <div
            role="dialog"
            aria-label={selected.name}
            className="pointer-events-auto w-full max-w-md rounded-xl border border-border bg-card p-4 shadow-print motion-safe:animate-[sheet-in_180ms_ease-out]"
          >
            <div className="flex gap-4">
              <div className="print w-20 shrink-0 -rotate-2">
                <Photo person={selected} className="aspect-[4/5] w-full text-2xl" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-serif text-xl leading-tight">{selected.name}</h2>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close"
                    className="-mr-1 -mt-1 size-8 shrink-0 rounded-full text-lg text-muted hover:bg-background"
                  >
                    ×
                  </button>
                </div>
                {selected.years && <p className="text-xs text-muted">{selected.years}</p>}
                <p className="mt-1.5 line-clamp-3 font-serif text-[15px] leading-snug text-muted">
                  {selected.excerpt ?? "No story written yet."}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href={`/people/${selected.slug}`}
                className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-foreground hover:opacity-90"
              >
                Open page
              </Link>
              {selected.id !== focusId && (
                <Link
                  href={`/people?focus=${selected.slug}`}
                  className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:border-accent hover:text-accent"
                >
                  Show their tree
                </Link>
              )}
              <Link
                href={`/people/${selected.slug}/edit`}
                className="ml-auto px-1 text-sm text-muted hover:text-accent"
              >
                Add a relative
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
