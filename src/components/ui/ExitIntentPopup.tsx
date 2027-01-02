"use client";

import { usePathname } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import { FaTimes, FaRocket, FaEnvelope, FaSpinner, FaCheck } from "react-icons/fa";
import Link from "next/link";
import { useOptionalUsageContext } from "@/context/UsageContext";

const SUPPRESSED_ROUTE_RE = /^\/(embed|pricing|upgrade|dashboard|sign-in|history|auth)(\/|$)/;

export default function ExitIntentPopup() {
  const pathname = usePathname();
  const usageCtx = useOptionalUsageContext();
  const isPro =
    Boolean(usageCtx?.isPro) ||
    (typeof document !== "undefined" && document.cookie.includes("yt_is_pro=1"));
  const isSuppressed = isPro || Boolean(pathname && SUPPRESSED_ROUTE_RE.test(pathname));

    const [isVisible, setIsVisible] = useState(false);
    const dialogRef = useRef<HTMLDivElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const [hasShown, setHasShown] = useState(() => {
        if (typeof window === "undefined") return false;

        try {
            return sessionStorage.getItem("exitPopupShown") === "true";
        } catch {
            return false;
        }
    });
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

    const handleMouseLeave = useCallback((e: MouseEvent) => {
        // Desktop exit intent only (clientY near top). Skip on touch devices & suppressed/Pro routes.
        if (isSuppressed || window.matchMedia("(pointer: coarse)").matches) return;
        if (e.clientY <= 5 && !hasShown) {
            previousFocusRef.current = document.activeElement as HTMLElement | null;
            setIsVisible(true);
            setHasShown(true);
            try {
                sessionStorage.setItem("exitPopupShown", "true");
            } catch { /* ignore */ }
        }
    }, [hasShown, isSuppressed]);

    useEffect(() => {
        if (hasShown || isSuppressed) return;

        const timer = setTimeout(() => {
            document.addEventListener("mouseleave", handleMouseLeave);
        }, 45000);

        return () => {
            clearTimeout(timer);
            document.removeEventListener("mouseleave", handleMouseLeave);
        };
    }, [handleMouseLeave, hasShown, isSuppressed]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;
        setStatus("loading");
        try {
            const res = await fetch("/api/newsletter", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            if (!res.ok) throw new Error("Failed");
            setStatus("success");
        } catch {
            setStatus("error");
        }
    };

    const handleClose = useCallback(() => {
        setIsVisible(false);
        previousFocusRef.current?.focus?.();
    }, []);

    useEffect(() => {
        if (!isVisible) return;
        const container = dialogRef.current;
        const focusables = container?.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        focusables?.[0]?.focus();

        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                handleClose();
                return;
            }
            if (e.key === "Tab" && focusables && focusables.length > 0) {
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [isVisible, handleClose]);

    if (isSuppressed || !isVisible) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9998] animate-fade-in"
                onClick={handleClose}
            />

            {/* Modal */}
            <div
                className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fade-in"
                role="dialog"
                aria-modal="true"
                aria-label="2027 YouTube SEO and High-CPM Niche Matrix signup"
            >
                <div
                    ref={dialogRef}
                    className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Close button */}
                    <button
                        type="button"
                        onClick={handleClose}
                        className="absolute top-4 right-4 p-2.5 min-w-11 min-h-11 flex items-center justify-center text-white/90 hover:text-white hover:bg-white/15 transition-colors z-10 rounded-xl cursor-pointer"
                        aria-label="Close popup"
                    >
                        <FaTimes className="w-5 h-5" />
                    </button>

                    {/* Gradient header */}
                    <div className="bg-gradient-to-br from-purple-600 via-fuchsia-600 to-pink-500 px-8 py-10 text-center">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-lg">
                            <FaRocket className="w-8 h-8 text-white" />
                        </div>
                        <span className="inline-block bg-white/20 text-white text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full mb-2 backdrop-blur-sm">
                            Free 2027 Creator Blueprint
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2 leading-tight">
                            2027 YouTube SEO &amp; High-CPM Niche Matrix
                        </h2>
                        <p className="text-purple-100 text-sm max-w-sm mx-auto">
                            The exact breakdown of $20–$50 CPM niches, 4-feed algorithm benchmarks &amp; B2B lead math.
                        </p>
                    </div>

                    {/* Content */}
                    <div className="px-8 py-8">
                        {status === "success" ? (
                            <div className="text-center py-4 space-y-4">
                                <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
                                    <FaCheck className="w-7 h-7 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-xl font-bold text-slate-900">Your 2027 Matrix Is Ready!</p>
                                    <p className="text-slate-500 text-sm mt-1">
                                        Open the full benchmark matrix right now or check your inbox for weekly creator data.
                                    </p>
                                </div>
                                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                                    <Link
                                        href="/blog/youtube-niche-finder-b2b-profitability-guide"
                                        onClick={handleClose}
                                        className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-bold text-sm text-center hover:from-purple-700 hover:to-fuchsia-700 transition-all"
                                    >
                                        Open 2027 Niche Matrix →
                                    </Link>
                                    <Link
                                        href="/resources/youtube-cpm-rates"
                                        onClick={handleClose}
                                        className="flex-1 py-3 px-4 rounded-xl bg-slate-100 text-slate-900 font-bold text-sm text-center hover:bg-slate-200 transition-all"
                                    >
                                        52-Country CPM Table
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="space-y-3 mb-6">
                                    <div className="flex items-center gap-3 text-sm text-slate-700">
                                        <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs font-bold flex-shrink-0">✓</span>
                                        <span><strong>Top 15 High-CPM Niches</strong> ($20–$50 per 1,000 views)</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm text-slate-700">
                                        <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs font-bold flex-shrink-0">✓</span>
                                        <span><strong>7 Psychological Title Formulas</strong> to double your CTR</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm text-slate-700">
                                        <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs font-bold flex-shrink-0">✓</span>
                                        <span><strong>0:00 Chapter & Tag Matrix</strong> for Google Key Moments</span>
                                    </div>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-3">
                                    <div className="relative">
                                        <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => {
                                                 setEmail(e.target.value);
                                                if (status === "error") setStatus("idle");
                                            }}
                                            placeholder="Enter your creator email"
                                            aria-label="Email address"
                                            className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
                                            required
                                            disabled={status === "loading"}
                                        />
                                    </div>
                                    {status === "error" && (
                                        <p className="text-sm text-red-600" role="alert">
                                            Couldn&apos;t save your email. Please try again or contact us.
                                        </p>
                                    )}
                                    <button
                                        type="submit"
                                        disabled={status === "loading"}
                                        className="w-full py-4 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/25 text-base hover:scale-[1.01]"
                                    >
                                        {status === "loading" ? (
                                            <><FaSpinner className="w-4 h-4 animate-spin" /> Preparing Download...</>
                                        ) : (
                                            "Get Free Growth Matrix (Instant Access) →"
                                        )}
                                    </button>
                                </form>

                                <div className="mt-4 text-center">
                                    <Link
                                        href="/tools"
                                        className="text-sm text-purple-600 hover:text-purple-700 font-medium transition-colors"
                                        onClick={handleClose}
                                    >
                                        Or explore our free tools →
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>


        </>
    );
}