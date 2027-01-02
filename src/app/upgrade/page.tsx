"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FaCrown, FaCheck, FaArrowLeft, FaShieldAlt, FaCreditCard } from "react-icons/fa";
import PaymentButton from "@/components/payment/PaymentButton";
import { toolMeta } from "@/config/tool-meta";

function UpgradeContent() {
    const searchParams = useSearchParams();
    const plan = (searchParams.get("plan") as "monthly" | "yearly") || "monthly";

    const planDetails = {
        monthly: {
            price: "$6",
            period: "/month",
            billingNote: "Billed monthly in USD ($6.00)",
            save: null,
        },
        yearly: {
            price: "$59",
            period: "/year",
            billingNote: "Billed annually in USD ($59.00 · ~$4.92/mo)",
            save: "Save 17%",
        },
    };

    const currentPlan = planDetails[plan] || planDetails.monthly;

    const features = [
        "Unlimited AI text generations (priority Pro models)",
        "15 HD AI thumbnail renders / 24h (up to 450/mo)",
        `All ${toolMeta.length} YouTube tools + Cloud Vault (never expires)`,
        "100% Ad-free workspace (no AdSense or Grow ads)",
        "Cloud-synced Video Packs & 25-Channel Competitor Watchlist",
        "Up to 5 Developer & MCP API keys for automations",
        "Printable / White-label PDF client audit reports",
        "Cancel anytime · 7-day money-back guarantee",
    ];

    return (
        <div className="min-h-screen py-12 bg-gray-50">
            <div className="max-w-lg mx-auto px-4">
                {/* Back Link */}
                <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 text-slate-600 hover:text-purple-700 mb-6 font-semibold"
                >
                    <FaArrowLeft className="w-4 h-4" />
                    Back to Pricing
                </Link>

                {/* Upgrade Card */}
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200/80">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 p-6 text-white text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 rounded-2xl mb-4">
                            <FaCrown className="w-8 h-8" />
                        </div>
                        <h1 className="text-2xl font-bold mb-2">Upgrade to Pro</h1>
                        <div className="flex items-center justify-center gap-2">
                            <span className="text-4xl font-bold">{currentPlan.price}</span>
                            <span className="text-white/80">{currentPlan.period}</span>
                            <span className="text-xs font-extrabold uppercase tracking-wider bg-white/15 px-2 py-0.5 rounded">USD</span>
                        </div>
                        <p className="text-white/80 text-sm mt-1">{currentPlan.billingNote}</p>
                        {currentPlan.save && (
                            <span className="inline-block mt-2 bg-green-500 text-white text-sm font-medium px-3 py-1 rounded-full">
                                {currentPlan.save}
                            </span>
                        )}
                    </div>

                    {/* Plan Toggle */}
                    <div className="p-6 border-b border-gray-200">
                        <div className="flex items-center justify-center gap-2 bg-gray-100 rounded-xl p-1">
                            <Link
                                href="/upgrade?plan=monthly"
                                className={`flex-1 py-2 px-4 rounded-lg text-center font-medium transition-all ${plan === "monthly"
                                    ? "bg-white text-gray-900 shadow"
                                    : "text-gray-600"
                                    }`}
                            >
                                Monthly
                            </Link>
                            <Link
                                href="/upgrade?plan=yearly"
                                className={`flex-1 py-2 px-4 rounded-lg text-center font-medium transition-all ${plan === "yearly"
                                    ? "bg-white text-gray-900 shadow"
                                    : "text-gray-600"
                                    }`}
                            >
                                Yearly
                                <span className="ml-1 text-xs text-green-500">-17%</span>
                            </Link>
                        </div>
                    </div>

                    {/* Features */}
                    <div className="p-6">
                        <h2 className="font-semibold text-gray-900 mb-4">
                            What&apos;s included:
                        </h2>
                        <ul className="space-y-3 mb-6">
                            {features.map((feature, i) => (
                                <li key={i} className="flex items-center gap-3">
                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                                        <FaCheck className="w-3 h-3 text-white" />
                                    </span>
                                    <span className="text-gray-700">{feature}</span>
                                </li>
                            ))}
                        </ul>

                        {/* Payment Button */}
                        <PaymentButton plan={plan} className="w-full text-lg py-4" />

                        {/* Security Badge */}
                        <div className="flex items-center justify-center gap-4 mt-6 text-gray-500 text-sm">
                            <div className="flex items-center gap-1">
                                <FaShieldAlt className="w-4 h-4" />
                                <span>256-Bit Encrypted Checkout</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <FaCreditCard className="w-4 h-4" />
                                <span>Stripe &amp; Razorpay USD</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment Methods */}
                <div className="mt-6 text-center">
                    <p className="text-gray-500 text-sm mb-3">
                        Global cards, Apple Pay, Google Pay &amp; international wallets accepted
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-4 text-gray-500 font-medium">
                        <span className="text-xs">Visa</span>
                        <span className="text-xs">Mastercard</span>
                        <span className="text-xs">Amex</span>
                        <span className="text-xs">Apple Pay</span>
                        <span className="text-xs">Google Pay</span>
                    </div>
                </div>

                {/* Guarantee */}
                <div className="mt-6 bg-green-50 rounded-xl p-4 text-center">
                    <p className="text-green-700 text-sm">
                        <strong>7-Day Money-Back Guarantee</strong> — Not satisfied? Get a full refund, no questions asked.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default function UpgradePage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen py-12 bg-gray-50 flex items-center justify-center">
                <div className="animate-pulse">Loading...</div>
            </div>
        }>
            <UpgradeContent />
        </Suspense>
    );
}
