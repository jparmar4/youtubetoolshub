"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaCrown, FaCheck, FaRocket } from "react-icons/fa";
import confetti from "canvas-confetti";
import { useUsage } from "@/hooks/useUsage";

function SuccessContent() {
    const searchParams = useSearchParams();
    const paymentId = searchParams.get("payment_id") || searchParams.get("session_id");
    const isStripeReturn = searchParams.get("provider") === "stripe" || Boolean(searchParams.get("session_id"));
    const { isPro, refreshUsage } = useUsage();

    useEffect(() => {
        void refreshUsage();
        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ["#7c3aed", "#c026d3", "#10b981"],
        });
    }, [refreshUsage]);

    // Poll briefly when returning from Stripe Checkout in case the webhook arrives 500ms-4s later
    useEffect(() => {
        if (!isStripeReturn || isPro) return;
        let attempts = 0;
        const interval = setInterval(() => {
            attempts += 1;
            void refreshUsage();
            if (attempts >= 6) clearInterval(interval);
        }, 1500);
        return () => clearInterval(interval);
    }, [isStripeReturn, isPro, refreshUsage]);

    return (
        <div className="min-h-screen py-12 bg-slate-50 flex items-center justify-center">
            <div className="max-w-md w-full mx-auto px-4 text-center">
                {/* Success Icon */}
                <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full mb-6 shadow-lg shadow-emerald-500/30">
                    <FaCheck className="w-10 h-10 text-white" />
                </div>

                <h1 className="text-3xl font-black text-slate-900 mb-4 font-outfit">
                    Welcome to Pro!
                </h1>

                <p className="text-slate-600 mb-8">
                    Your payment is verified. Your workspace is now ad-free with unlimited Pro AI access.
                </p>

                {/* Pro Badge */}
                <div className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white px-6 py-3 rounded-full mb-8 shadow-md">
                    <FaCrown className="w-5 h-5" />
                    <span className="font-bold">Pro Member Active</span>
                </div>

                {/* What's Unlocked */}
                <div className="bg-white rounded-2xl shadow-lg border border-slate-200/80 p-6 mb-8 text-left">
                    <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <FaRocket className="text-purple-600" />
                        What&apos;s unlocked right now:
                    </h2>
                    <ul className="space-y-3">
                        {[
                            "Unlimited AI text generations with Pro models",
                            "Up to 15 HD AI thumbnail renders every 24h",
                            "100% ad-free workspace across all tools",
                            "Never-expiring Cloud Vault & synced workspaces",
                            "Competitor Watchlist & printable audit reports",
                        ].map((feature, i) => (
                            <li key={i} className="flex items-center gap-3">
                                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                    <FaCheck className="w-3 h-3 text-white" />
                                </span>
                                <span className="text-slate-700 text-sm">{feature}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                {paymentId && (
                    <p className="text-xs text-slate-500 mb-6 font-mono">
                        Reference ID: {paymentId}
                    </p>
                )}

                {/* CTA */}
                <div className="space-y-3">
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center justify-center gap-2 w-full py-4 px-6 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white rounded-xl font-bold text-lg shadow-lg shadow-purple-500/25 transition-all"
                    >
                        <FaRocket className="w-5 h-5" />
                        Open Creator Command Center
                    </Link>
                    <Link
                        href="/tools"
                        className="inline-block text-sm font-semibold text-purple-700 hover:underline"
                    >
                        Or jump straight into all tools →
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function UpgradeSuccessPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen py-12 bg-slate-50 flex items-center justify-center">
                <div className="animate-pulse text-slate-500">Activating Pro workspace...</div>
            </div>
        }>
            <SuccessContent />
        </Suspense>
    );
}
