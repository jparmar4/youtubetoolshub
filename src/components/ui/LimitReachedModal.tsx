"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaCrown, FaLock, FaTimes, FaUser } from "react-icons/fa";
import { getToolMetaBySlug } from "@/config/tool-meta";
import { AI_CREDIT_TOOL_SLUGS, AI_FREE_DAILY_CREDITS } from "@/lib/usage";

import { useUsage } from "@/hooks/useUsage";
import { useFocusTrap } from "@/hooks/useFocusTrap";

interface LimitReachedModalProps {
    isOpen: boolean;
    onClose: () => void;
    toolSlug: string | null;
}

export default function LimitReachedModal({ isOpen, onClose, toolSlug }: LimitReachedModalProps) {
    const { isAuthenticated, limitReason } = useUsage();
    const pathname = usePathname();

    // Traps Tab inside the dialog, closes on Escape, and restores focus on close.
    const dialogRef = useFocusTrap(Boolean(isOpen && toolSlug), { onEscape: onClose });

    if (!isOpen || !toolSlug) return null;

    const tool = getToolMetaBySlug(toolSlug);
    const toolName = tool?.name || "AI Tool";
    const needsAuth = limitReason === "auth" || !isAuthenticated;
    const signInHref =
        pathname && pathname !== "/sign-in" && !pathname.startsWith("/auth")
            ? `/sign-in?callbackUrl=${encodeURIComponent(pathname)}`
            : "/sign-in";

    return (
        <div ref={dialogRef} className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="limit-reached-title">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative glass-premium border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-200">
                <button
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="absolute top-4 right-4 p-2.5 min-w-11 min-h-11 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors rounded-lg cursor-pointer"
                >
                    <FaTimes className="w-5 h-5" />
                </button>

                {/* Icon */}
                <div className="flex justify-center mb-4">
                    <div className={`p-4 rounded-full border ${needsAuth ? "bg-purple-50 border-purple-100" : "bg-red-50 border-red-100"}`}>
                        {needsAuth ? (
                            <FaUser className="w-8 h-8 text-purple-600" />
                        ) : (
                            <FaLock className="w-8 h-8 text-red-500" />
                        )}
                    </div>
                </div>

                {/* Content */}
                <div className="text-center mb-6">
                    <h3 id="limit-reached-title" className="text-xl font-bold text-slate-900 mb-2">
                        {needsAuth ? "Unlock 5 Free Daily AI Credits" : "24-Hour AI Credit Limit Reached"}
                    </h3>
                    <p className="text-slate-600 text-sm leading-relaxed">
                        {needsAuth
                            ? `You've used your free guest browser trials on ${toolName}. Sign in with Google free for ${AI_FREE_DAILY_CREDITS} shared AI credits every 24 hours plus Cloud Vault history.`
                            : `You've used all ${AI_FREE_DAILY_CREDITS} shared AI prompt credits in your 24-hour free member allowance across all AI tools.`}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                        {needsAuth
                            ? "Or upgrade to Pro anytime for unlimited Pro AI models, ad-free tools & cloud workspaces."
                            : `Your ${AI_FREE_DAILY_CREDITS} shared AI credits reset in 24 hours, or upgrade now for unlimited ad-free access.`}
                    </p>
                </div>

                {/* Pro Benefits */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
                    <div className="flex items-center gap-2 mb-3">
                        <FaCrown className="text-amber-500" />
                        <span className="font-semibold text-slate-900">Pro Benefits</span>
                    </div>
                    <ul className="space-y-2 text-sm text-slate-600 text-left">
                        <li>✓ Unlimited AI text generations across all {AI_CREDIT_TOOL_SLUGS.size} AI tools</li>
                        <li>✓ Up to 15 HD AI thumbnail renders every 24h</li>
                        <li>✓ 100% Ad-free workspace &amp; priority Pro AI models</li>
                        <li>✓ Never-expiring Cloud Vault &amp; Watchlist alerts</li>
                    </ul>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-3">
                    {needsAuth && (
                        <Link
                            href={signInHref}
                            onClick={onClose}
                            className="flex items-center justify-center gap-2 w-full py-3 px-6 bg-slate-900 hover:bg-purple-700 text-white font-bold rounded-xl transition-all shadow-md"
                        >
                            <FaUser />
                            Sign In Free ({AI_FREE_DAILY_CREDITS} AI Credits / 24h)
                        </Link>
                    )}
                    <Link
                        href="/pricing"
                        onClick={onClose}
                        className="flex items-center justify-center gap-2 w-full py-3 px-6 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white font-bold rounded-xl hover:from-purple-700 hover:to-fuchsia-700 transition-all shadow-lg shadow-purple-500/20"
                    >
                        <FaCrown />
                        Upgrade to Pro — $6/mo
                    </Link>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full py-2.5 px-6 text-slate-600 hover:text-slate-900 transition-colors hover:bg-slate-50 rounded-xl cursor-pointer text-sm font-medium"
                    >
                        Maybe later
                    </button>
                </div>
            </div>
        </div>
    );
}
