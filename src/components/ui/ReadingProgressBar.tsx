"use client";

import { useEffect, useRef } from "react";

/**
 * 4K Editorial Reading Progress Bar.
 * Uses pure GPU compositor CSS scroll-driven animation (`animation-timeline: scroll(root block)`)
 * on modern browsers, with a lightweight passive scroll fallback for older engines.
 */
export default function ReadingProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    // Modern browsers handle scroll progress natively off the main thread via CSS.
    if (typeof CSS !== "undefined" && CSS.supports("animation-timeline", "scroll()")) {
      return;
    }

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      el.style.transform = `scaleX(${pct.toFixed(4)})`;
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[65] h-[3px] pointer-events-none bg-transparent print:hidden"
    >
      <div
        ref={barRef}
        className="reading-progress-fill h-full w-full origin-left bg-gradient-to-r from-purple-600 via-fuchsia-500 to-emerald-400 shadow-[0_0_12px_rgba(168,85,247,0.75)]"
      />
    </div>
  );
}
