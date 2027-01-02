"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import GoogleAd from "./GoogleAd";
import { IN_FEED_LAYOUT_KEY } from "@/lib/adsense";
import { isLikelyGdprTimezone } from "@/config/index-policy";
import { useOptionalUsageContext } from "@/context/UsageContext";

/** Visual/behavioural presets for ad containers across the site. */
export type AdSlotPreset = "leaderboard" | "display" | "in-article" | "in-feed" | "multiplex" | "sidebar" | "bare";

interface AdSlotProps {
    slot: string;
    preset?: AdSlotPreset;
    /** AdSense format override (each preset has a sensible default). */
    format?: string;
    layout?: string;
    layoutKey?: string;
    responsive?: boolean;
    /** Load only when near viewport (default: true, except leaderboard). */
    lazy?: boolean;
    /** "Advertisement" label text; pass null to hide. */
    label?: string | null;
    className?: string;
}

const PRESET_DEFAULTS: Record<AdSlotPreset, { format: string; layout?: string; layoutKey?: string; lazy?: boolean }> = {
    leaderboard: { format: "auto", lazy: false },
    display: { format: "auto", lazy: true },
    "in-article": { format: "fluid", layout: "in-article" },
    "in-feed": { format: "fluid", layout: "in-feed", layoutKey: IN_FEED_LAYOUT_KEY },
    multiplex: { format: "autorelaxed" },
    sidebar: { format: "auto" },
    bare: { format: "auto" },
};

const PRESET_CHROME: Record<AdSlotPreset, string> = {
    // Reserved min-height containers + 24px (my-6) vertical breathing room prevent
    // Cumulative Layout Shift (CLS) and accidental taps across mobile & desktop.
    leaderboard:
        "my-6 rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white/95 px-3 py-2.5 min-h-[280px] md:min-h-[100px] flex flex-col items-center justify-center",
    display:
        "my-6 rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white/95 px-3 py-3 min-h-[280px] flex flex-col items-center justify-center",
    "in-article":
        "my-6 rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white/95 px-3 py-3 min-h-[280px] flex flex-col items-center justify-center",
    // In-feed units interleave card grids as full-width rows; same reserved
    // height + card chrome as in-article so an unfilled unit collapses from a
    // known box instead of shifting the grid beneath it.
    "in-feed":
        "my-6 rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white/95 px-3 py-3 min-h-[280px] flex flex-col items-center justify-center",
    multiplex:
        "my-6 rounded-2xl overflow-hidden shadow-xs border border-slate-200/80 bg-white/95 px-3 py-3 min-h-[280px] flex flex-col items-center justify-center",
    sidebar:
        "my-6 rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-xs min-h-[280px] flex flex-col items-center justify-center",
    bare: "",
};

/**
 * Unified ad container: one card treatment + "Advertisement" label for every
 * AdSense unit on the site. When AdSense marks the unit unfilled (or
 * unfill-optimized), the whole container collapses cleanly.
 */
const AD_FREE_ROUTES = ["/pricing", "/upgrade", "/sign-in", "/dashboard", "/history", "/auth"];

export default function AdSlot({
    slot,
    preset = "leaderboard",
    format,
    layout,
    layoutKey,
    responsive = true,
    lazy,
    label = "Advertisement",
    className = "",
}: AdSlotProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const pathname = usePathname();
    const usageCtx = useOptionalUsageContext();
    const hasProCookie =
        typeof document !== "undefined" && document.cookie.includes("yt_is_pro=1");
    const isPro = Boolean(usageCtx?.isPro) || hasProCookie;
    const isExcludedRoute = Boolean(
        pathname &&
            AD_FREE_ROUTES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)),
    );
    const [consentRev, setConsentRev] = useState(0);
    const currentKey = `${pathname ?? ""}:${slot}:${consentRev}`;
    const [unfilledKey, setUnfilledKey] = useState<string | null>(null);
    const unfilled = unfilledKey === currentKey;

    useEffect(() => {
        if (!isLikelyGdprTimezone()) return;
        const onConsentChanged = () => {
            setConsentRev((r) => r + 1);
        };
        window.addEventListener("cookie-consent-changed", onConsentChanged);
        return () => window.removeEventListener("cookie-consent-changed", onConsentChanged);
    }, []);

    // Collapse when AdSense reports no fill ("unfilled" or "unfill-optimized").
    useEffect(() => {
        const container = containerRef.current;
        if (!container || unfilled) return;

        const isUnfilled = () =>
            Boolean(
                container.querySelector(
                    "ins.adsbygoogle[data-ad-status='unfilled'], ins.adsbygoogle[data-ad-status='unfill-optimized']",
                ),
            );

        if (isUnfilled()) {
            const id = setTimeout(() => setUnfilledKey(currentKey), 0);
            return () => clearTimeout(id);
        }

        if (typeof MutationObserver === "undefined") return;

        const observer = new MutationObserver(() => {
            if (isUnfilled()) {
                setUnfilledKey(currentKey);
                observer.disconnect();
            }
        });
        observer.observe(container, {
            subtree: true,
            attributes: true,
            attributeFilter: ["data-ad-status"],
            childList: true,
        });
        return () => observer.disconnect();
    }, [currentKey, unfilled]);

    const defaults = PRESET_DEFAULTS[preset];
    const effectiveLazy = lazy ?? defaults.lazy ?? true;
    const [collapseBelowFold, setCollapseBelowFold] = useState(false);

    useEffect(() => {
        if (!unfilled || !effectiveLazy) return;
        const container = containerRef.current;
        if (!container || typeof window === "undefined") return;
        // Collapse only when strictly below the current scrolled viewport so
        // real users never experience an upward 280px layout shift (CLS).
        const rect = container.getBoundingClientRect();
        if (rect.top > window.innerHeight) {
            const id = setTimeout(() => setCollapseBelowFold(true), 0);
            return () => clearTimeout(id);
        }
    }, [unfilled, effectiveLazy]);

    if (isPro || isExcludedRoute || collapseBelowFold) return null;

    // Never collapse above-the-fold slots to h-0 (prevents 100-280px upward CLS jump).
    // When unfilled above the fold, keep reserved height with a compact house link.
    return (
        <div
            ref={containerRef}
            className={`${PRESET_CHROME[preset]} ${className}`}
            data-ad-slot-container={preset}
            data-unfilled={unfilled ? "true" : undefined}
        >
            {unfilled ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-center px-3 py-2">
                    <span className="text-xs font-semibold text-slate-600">
                        Want an ad-free studio with unlimited AI tools &amp; 15 HD thumbnails/day?
                    </span>
                    <Link
                        href="/pricing"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                        Go Pro · $6/mo →
                    </Link>
                </div>
            ) : (
                <>
                    {label && preset !== "bare" && (
                        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600 select-none">
                            {label}
                        </p>
                    )}
                    <GoogleAd
                        slot={slot}
                        format={format ?? defaults.format}
                        layout={layout ?? defaults.layout}
                        layoutKey={layoutKey ?? defaults.layoutKey}
                        responsive={responsive}
                        lazy={effectiveLazy}
                    />
                </>
            )}
        </div>
    );
}
