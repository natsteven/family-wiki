"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 8; // space between the element and the edge of the bright hole

/**
 * A walkthrough "coach mark": darkens the page except for one element
 * (found by id), outlines it, and shows a card with an arrow pointing at it.
 * The highlighted element stays clickable; everything else is blocked until
 * the card is dismissed.
 */
export function Spotlight({
  targetId,
  title,
  children,
  dismissHref,
  dismissLabel = "Not now",
}: {
  targetId: string;
  title: string;
  children: React.ReactNode;
  /** Where "Not now" goes. */
  dismissHref: string;
  dismissLabel?: string;
}) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [open, setOpen] = useState(true);

  const measure = useCallback(() => {
    const el = document.getElementById(targetId);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [targetId]);

  // Bring the target into view once, then follow it as the page moves.
  useLayoutEffect(() => {
    document.getElementById(targetId)?.scrollIntoView({ block: "center" });
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [targetId, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure]);

  if (!open || !rect) return null;

  const shade = "fixed z-50 bg-black/60";
  const vw = typeof window === "undefined" ? 0 : window.innerWidth;
  const vh = typeof window === "undefined" ? 0 : window.innerHeight;
  const bottom = rect.top + rect.height;
  // Card goes below the target unless that would run off the screen.
  const below = bottom + 220 < vh || rect.top < 240;
  const cardWidth = Math.min(340, vw - 32);
  const cardLeft = Math.min(Math.max(16, rect.left + rect.width / 2 - cardWidth / 2), vw - cardWidth - 16);
  const arrowLeft = Math.min(Math.max(rect.left + rect.width / 2 - cardLeft - 8, 16), cardWidth - 32);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="spotlight-title">
      {/* Four shades around the hole, so the target itself stays clickable. */}
      <div className={shade} style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top) }} />
      <div className={shade} style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
      <div className={shade} style={{ top: rect.top, left: 0, width: Math.max(0, rect.left), height: rect.height }} />
      <div className={shade} style={{ top: rect.top, left: rect.left + rect.width, right: 0, height: rect.height }} />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-50 animate-pulse rounded-xl ring-4 ring-accent"
        style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
      />

      <div
        className="fixed z-50 rounded-xl bg-card p-5 text-foreground shadow-xl"
        style={{
          left: cardLeft,
          width: cardWidth,
          ...(below ? { top: bottom + 14 } : { bottom: vh - rect.top + 14 }),
        }}
      >
        <span
          aria-hidden="true"
          className="absolute h-4 w-4 rotate-45 bg-card"
          style={{ left: arrowLeft, ...(below ? { top: -8 } : { bottom: -8 }) }}
        />
        <h2 id="spotlight-title" className="font-serif text-xl font-medium">
          {title}
        </h2>
        <div className="mt-2 text-[15px] leading-6">{children}</div>
        <div className="mt-4 flex justify-end">
          <Link
            href={dismissHref}
            onClick={() => setOpen(false)}
            className="rounded-full px-3 py-2 text-sm text-muted hover:text-foreground"
          >
            {dismissLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
