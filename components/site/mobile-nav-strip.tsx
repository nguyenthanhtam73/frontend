"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { navStripEdges, navStripScrollLeft, type NavStrip } from "@/lib/site-nav";
import { cn } from "@/lib/utils";

/** Matches the chevron width and the scroller's `scroll-padding`. */
const EDGE_PX = 36;

function measure(scroller: HTMLElement) {
  const items = Array.from(scroller.querySelectorAll<HTMLElement>("li"));
  const origin = scroller.getBoundingClientRect().left - scroller.scrollLeft;
  const strip: NavStrip = {
    tabs: items.map((item) => {
      const box = item.getBoundingClientRect();
      return { left: box.left - origin, right: box.right - origin };
    }),
    width: scroller.clientWidth,
    maxScroll: scroller.scrollWidth - scroller.clientWidth,
    inset: EDGE_PX,
  };
  return { items, strip };
}

/**
 * One-line, swipeable tab row for phones and portrait tablets. A tab that would
 * be sliced by an edge is hidden, and that edge shows a chevron instead.
 */
export function MobileNavStrip({ layoutKey, children }: { layoutKey: string; children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ before: false, after: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const update = () => {
      if (scroller.clientWidth === 0) return;
      const { items, strip } = measure(scroller);
      const { before, after, clipped } = navStripEdges(strip, scroller.scrollLeft);
      items.forEach((item, index) => item.toggleAttribute("data-clipped", clipped[index]));
      setEdges((current) => (current.before === before && current.after === after ? current : { before, after }));
    };
    const align = () => {
      if (scroller.clientWidth === 0) return;
      const { items, strip } = measure(scroller);
      const active = items.findIndex((item) => item.querySelector('[aria-current="page"]'));
      scroller.scrollLeft = navStripScrollLeft(strip, active);
      update();
    };

    align();
    const frame = requestAnimationFrame(align);
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", align);
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) align();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", align);
    };
  }, [layoutKey]);

  const page = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    scroller?.scrollBy({ left: direction * (scroller.clientWidth - 2 * EDGE_PX), behavior: "smooth" });
  };

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-6xl">
      <div
        ref={scrollerRef}
        data-nav-strip
        className="w-full min-w-0 snap-x snap-mandatory scroll-px-9 overflow-x-auto overscroll-x-contain px-2.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {edges.before ? <Edge side="before" onClick={() => page(-1)} /> : null}
      {edges.after ? <Edge side="after" onClick={() => page(1)} /> : null}
    </div>
  );
}

/** Pointer shortcut only: keyboard and screen readers reach every tab already. */
function Edge({ side, onClick }: { side: "before" | "after"; onClick: () => void }) {
  const Icon = side === "before" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      data-testid={`site-header-nav-${side}`}
      onClick={onClick}
      className={cn(
        "absolute inset-y-0 flex w-9 items-center text-primary",
        side === "before"
          ? "left-0 justify-start bg-linear-to-r from-background from-55% to-transparent pl-1.5"
          : "right-0 justify-end bg-linear-to-l from-background from-55% to-transparent pr-1.5",
      )}
    >
      <Icon className="size-4" strokeWidth={2.5} />
    </button>
  );
}
