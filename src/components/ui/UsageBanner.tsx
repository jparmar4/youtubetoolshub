"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaCrown, FaBolt, FaImage, FaLock, FaTimes, FaUser } from "react-icons/fa";
import { useUsage } from "@/hooks/useUsage";

interface UsageBannerProps {
    type?: "ai" | "image" | "both";
    compact?: boolean;
    toolSlug?: string;
}

export default function UsageBanner({ type = "both", compact = false, toolSlug }: UsageBannerProps) {
    const { getStats, summary, loading } = useUsage();
    const pathname = usePathname();
    const [dismissed, setDismissed] = useState(false);

    if (dismissed || summary.isPro) return null;

    const signInHref =
        pathname && pathname !== "/sign-in" && !pathname.startsWith("/auth")
            ? `/sign-in?callbackUrl=${encodeURIComponent(pathname)}`
            : "/sign-in";

    // Handle single tool stats view
    if (toolSlug) {
        const stats = getStats(toolSlug);
        const remaining = stats.remaining === 'Unlimited' ? Infinity : stats.remaining;

        // Guard unlimited non-AI tools even while loading so they never show "0/Unlimited" or reserve height
        if (stats.limit === 'Unlimited' || typeof remaining !== 'number' || !Number.isFinite(remaining)) {
            return null;
        }

        if (loading) {
            if (compact) return null;
            return (
                <div
                    className="rounded-xl p-4 mb-6 border border-slate-200 bg-slate-50 min-h-[74px] animate-pulse"
                    aria-hidden="true"
                />
            );
        }

        if (!stats.isAuthenticated) {
            const guestRemaining = typeof stats.remaining === "number" ? stats.remaining : 0;
            const exhausted = guestRemaining <= 0;
            if (compact) {
                return (
                    <Link
                        href={signInHref}
                        className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-bold transition-colors ${
                            exhausted
                                ? "bg-purple-100 text-purple-800 hover:bg-purple-200"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                        }`}
                    >
                        <FaBolt className="w-3 h-3" aria-hidden="true" />
                        <span>
                            {exhausted
                                ? "Free trials used · Sign in for 5/day"
                                : `${guestRemaining}/${stats.limit} free guest trials left`}
                        </span>
                    </Link>
                );
            }

            return (
                <div className="relative rounded-xl p-4 mb-6 bg-gradient-to-r from-purple-50 via-white to-indigo-50 border border-purple-200">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className={`p-2.5 rounded-xl shrink-0 ${exhausted ? "bg-purple-100 text-purple-700" : "bg-emerald-100 text-emerald-700"}`}>
                                {exhausted ? <FaLock className="w-4 h-4" aria-hidden="true" /> : <FaBolt className="w-4 h-4" aria-hidden="true" />}
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-900">
                                    {exhausted
                                        ? "Guest AI Trials Used — Sign In Free for 5 Daily Credits"
                                        : `Instant Browser Trial: ${guestRemaining} of ${stats.limit} Free AI Runs Ready (No Signup)`}
                                </p>
                                <p className="text-xs text-slate-600">
                                    Try immediately without an account. Sign in free anytime for 5 daily credits + Cloud Vault, or go Pro for unlimited ad-free access.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Link
                                href={signInHref}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-purple-700 border border-slate-700 dark:border-purple-400/40 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-xs"
                            >
                                <FaUser className="w-3 h-3" aria-hidden="true" />
                                Sign In (+5/day)
                            </Link>
                            <Link
                                href="/pricing"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-xs sm:text-sm font-bold rounded-xl hover:from-purple-700 hover:to-fuchsia-700 transition-all shadow-sm"
                            >
                                <FaCrown className="w-3.5 h-3.5" aria-hidden="true" />
                                Pro Unlimited
                            </Link>
                        </div>
                    </div>
                </div>
            );
        }

        const isLow = remaining <= 0; // Show warning when 0 left
        const isWarning = isLow;

        // If compact view for single tool
        if (compact) {
            return (
                <div className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full ${isWarning
                    ? "bg-red-100 text-red-700"
                    : "bg-slate-100 text-slate-600"
                    }`}>
                    <span className="flex items-center gap-1">
                        <FaBolt className="w-3 h-3" />
                        {stats.remaining}/{stats.limit} in 24h
                    </span>
                </div>
            );
        }

        // Full banner for single tool
        return (
            <div className={`relative rounded-xl p-4 mb-6 pr-9 ${isWarning
                ? "bg-gradient-to-r from-red-50 to-orange-50 border border-red-200"
                : "bg-slate-50 border border-slate-200"
                }`}>
                <button
                    type="button"
                    onClick={() => setDismissed(true)}
                    aria-label="Dismiss usage banner"
                    className="absolute top-1.5 right-1.5 min-w-9 min-h-9 inline-flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
                >
                    <FaTimes className="w-3 h-3" aria-hidden="true" />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className={`p-2 rounded-lg ${isLow ? 'bg-red-100' : 'bg-blue-100'}`}>
                                <FaBolt className={`w-4 h-4 ${isLow ? 'text-red-600' : 'text-blue-600'}`} aria-hidden="true" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-900">
                                    Shared 24h AI Credits
                                </p>
                                <p className={`text-xs ${isLow ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                                    {stats.used}/{stats.limit} used in 24h · {stats.remaining} remaining across all AI tools
                                </p>
                            </div>
                        </div>
                    </div>

                    {isWarning && (
                        <Link
                            href="/pricing"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-sm font-semibold rounded-xl hover:from-purple-700 hover:to-fuchsia-700 transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaCrown className="w-4 h-4" />
                            Upgrade to Pro
                        </Link>
                    )}
                </div>
            </div>
        );
    }

    // Default Summary View (Legacy/Dashboard)
    if (loading) {
        if (compact) return null;
        return (
            <div
                className="rounded-xl p-4 mb-6 border border-slate-200 bg-slate-50 min-h-[74px] animate-pulse"
                aria-hidden="true"
            />
        );
    }

    const showAi = type === "ai" || type === "both";
    const showImage = type === "image" || type === "both";

    const totalLow = typeof summary.aiRemaining === "number" && summary.aiRemaining <= 2;
    const imageLow = typeof summary.imageRemaining === "number" && summary.imageRemaining <= 0;
    const isWarning = totalLow || imageLow;

    if (compact) {
        return (
            <div className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full ${isWarning
                ? "bg-yellow-100 text-yellow-700"
                : "bg-slate-100 text-slate-600"
                }`}>
                {showAi && (
                    <span className="flex items-center gap-1">
                        <FaBolt className="w-3 h-3" />
                        {summary.aiRemaining}/{summary.aiLimit}
                    </span>
                )}
                {showAi && showImage && <span>•</span>}
                {showImage && (
                    <span className="flex items-center gap-1">
                        <FaImage className="w-3 h-3" />
                        {summary.imageRemaining}/{summary.imageLimit}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className={`relative rounded-xl p-4 mb-6 ${isWarning
            ? "bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200"
            : "bg-slate-50 border border-slate-200"
            }`}>
            <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="Dismiss usage banner"
                className="absolute top-2 right-2 text-slate-500 hover:text-slate-700 p-1.5 rounded cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
            >
                <FaTimes className="w-3 h-3" aria-hidden="true" />
            </button>

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                    {showAi && (
                        <div className="flex items-center gap-2">
                            <div className={`p-2 rounded-lg ${totalLow ? 'bg-yellow-100' : 'bg-blue-100'}`}>
                                <FaBolt className={`w-4 h-4 ${totalLow ? 'text-yellow-600' : 'text-blue-600'}`} />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-900">
                                    Daily Uses
                                </p>
                                <p className={`text-xs ${totalLow ? 'text-yellow-600' : 'text-slate-500'}`}>
                                    {summary.aiUsed}/{summary.aiLimit} used today
                                </p>
                            </div>
                        </div>
                    )}

                    {showImage && (
                        <div className="flex items-center gap-2">
                            <div className={`p-2 rounded-lg ${imageLow ? 'bg-red-100' : 'bg-purple-100'}`}>
                                <FaImage className={`w-4 h-4 ${imageLow ? 'text-red-600' : 'text-purple-600'}`} />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-900">
                                    Image
                                </p>
                                <p className={`text-xs ${imageLow ? 'text-red-600' : 'text-slate-500'}`}>
                                    {summary.imageUsed}/{summary.imageLimit} used
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {isWarning && (
                    <Link
                        href="/pricing"
                        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-sm font-semibold rounded-xl hover:from-purple-700 hover:to-fuchsia-700 transition-all shadow-md shadow-purple-500/20"
                    >
                        <FaCrown className="w-4 h-4" />
                        Upgrade to Pro
                    </Link>
                )}
            </div>
        </div>
    );
}
