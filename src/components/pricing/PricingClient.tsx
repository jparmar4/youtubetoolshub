"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaCheck, FaTimes, FaCrown, FaRocket, FaInfinity } from "react-icons/fa";
import PaymentButton from "@/components/payment/PaymentButton";
import { toolMeta } from "@/config/tool-meta";
import { AI_CREDIT_TOOL_SLUGS, AI_FREE_DAILY_CREDITS } from "@/lib/usage";
import FaqAccordion from "@/components/ui/FaqAccordion";

const AI_TOOLS_COUNT = AI_CREDIT_TOOL_SLUGS.size;
const FREE_BROWSER_TOOLS_COUNT = Math.max(0, toolMeta.length - AI_TOOLS_COUNT);

const plans = [
    {
        name: "Free",
        priceINR: "₹0",
        priceUSD: "$0",
        period: "forever",
        description: "Perfect for trying out our tools",
        icon: FaRocket,
        features: [
            { text: `${AI_FREE_DAILY_CREDITS} shared AI prompt credits / 24h (signed-in free members)`, included: true, highlight: false },
            { text: `${FREE_BROWSER_TOOLS_COUNT} unlimited browser tools + ${AI_TOOLS_COUNT} AI member tools`, included: true, highlight: false },
            { text: "Copy to clipboard", included: true, highlight: false },
            { text: "CSV, TXT & SRT exports", included: true, highlight: false },
            { text: "Unlimited AI generations", included: false, highlight: false },
            { text: "Priority AI processing", included: false, highlight: false },
            { text: "Ad-free experience", included: false, highlight: false },
        ],
        cta: "Start Free",
        href: "/tools",
        popular: false,
        gradient: "from-gray-600 to-gray-700",
        isPaid: false,
    },
    {
        name: "Pro",
        priceINR: "₹499",
        priceUSD: "$6",
        period: "/month",
        yearlyPriceINR: "₹4,999",
        yearlyPriceUSD: "$59",
        description: "For serious content creators",
        icon: FaCrown,
        features: [
            { text: "Unlimited AI generations", included: true, highlight: true },
            { text: "Unlimited image generations", included: true, highlight: true },
            { text: `All ${toolMeta.length} YouTube tools`, included: true, highlight: false },
            { text: "Copy to clipboard", included: true, highlight: false },
            { text: "CSV, TXT & SRT exports", included: true, highlight: false },
            { text: "Priority AI processing", included: true, highlight: false },
            { text: "Ad-free experience", included: true, highlight: true },
            { text: "Priority support", included: true, highlight: false },
        ],
        cta: "Upgrade to Pro",
        href: "/sign-in?plan=pro",
        popular: true,
        gradient: "from-purple-600 to-fuchsia-600",
        isPaid: true,
    },
];

const comparison = [
    { feature: `AI Prompt Credits (All ${AI_TOOLS_COUNT} AI Tools)`, free: `${AI_FREE_DAILY_CREDITS} total / 24h (signed-in)`, pro: "Unlimited" },
    { feature: "Image Generations", free: `Shared in ${AI_FREE_DAILY_CREDITS} / 24h credits`, pro: "Unlimited" },
    { feature: "All YouTube Tools", free: "✓", pro: "✓" },
    { feature: "Export & Download", free: "✓", pro: "✓" },
    { feature: "Priority Processing", free: "—", pro: "✓" },
    { feature: "Ad-Free Experience", free: "—", pro: "✓" },
    { feature: "Priority Support", free: "—", pro: "✓" },
];

export default function PricingClient() {
    const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
    // Default to USD globally (US, UK, CA, AU, EU & search crawlers); auto-switch to INR for Indian visitors
    const [currency, setCurrency] = useState<"USD" | "INR">("USD");

    useEffect(() => {
        try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
            if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") {
                const id = setTimeout(() => setCurrency("INR"), 0);
                return () => clearTimeout(id);
            }
        } catch {
            /* keep USD default */
        }
    }, []);

    return (
        <div className="min-h-screen py-12 bg-slate-50">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-4 font-outfit tracking-tight">
                        Simple, Honest Pricing
                    </h1>
                    <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
                        Start free, upgrade when you need more. No hidden fees, cancel anytime.
                    </p>

                    {/* Billing & Currency Toggles */}
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <div className="inline-flex items-center bg-white rounded-xl p-1 shadow-md border border-slate-200/80" role="group" aria-label="Billing cycle">
                            <button
                                type="button"
                                onClick={() => setBillingCycle("monthly")}
                                aria-pressed={billingCycle === "monthly"}
                                className={`px-6 py-2 min-h-11 rounded-lg font-medium transition-all cursor-pointer ${billingCycle === "monthly"
                                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm"
                                    : "text-slate-700 hover:text-slate-900"
                                    }`}
                            >
                                Monthly
                            </button>
                            <button
                                type="button"
                                onClick={() => setBillingCycle("yearly")}
                                aria-pressed={billingCycle === "yearly"}
                                className={`px-6 py-2 min-h-11 rounded-lg font-medium transition-all cursor-pointer ${billingCycle === "yearly"
                                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm"
                                    : "text-slate-700 hover:text-slate-900"
                                    }`}
                            >
                                Yearly
                                <span className="ml-2 text-xs bg-emerald-700 text-white px-2 py-0.5 rounded-full">
                                    Save 17%
                                </span>
                            </button>
                        </div>

                        <div className="inline-flex items-center bg-white rounded-xl p-1 shadow-md border border-slate-200/80" role="group" aria-label="Display currency">
                            <button
                                type="button"
                                onClick={() => setCurrency("USD")}
                                aria-pressed={currency === "USD"}
                                className={`px-3.5 py-2 min-h-11 rounded-lg text-sm font-bold transition-all cursor-pointer ${currency === "USD"
                                    ? "bg-slate-900 text-white shadow-sm"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                USD ($)
                            </button>
                            <button
                                type="button"
                                onClick={() => setCurrency("INR")}
                                aria-pressed={currency === "INR"}
                                className={`px-3.5 py-2 min-h-11 rounded-lg text-sm font-bold transition-all cursor-pointer ${currency === "INR"
                                    ? "bg-slate-900 text-white shadow-sm"
                                    : "text-slate-600 hover:text-slate-900"
                                    }`}
                            >
                                INR (₹)
                            </button>
                        </div>
                    </div>
                </div>

                {/* Pricing Cards */}
                <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16">
                    {plans.map((plan) => {
                        const Icon = plan.icon;
                        const isPro = plan.name === "Pro";
                        // Override gradient relative to old plan for safety, but we can just force it if we want
                        const gradient = isPro ? "from-purple-600 to-fuchsia-600 shadow-purple-500/30" : "from-slate-700 to-slate-800";

                        return (
                            <div
                                key={plan.name}
                                className={`
                                    relative bg-white rounded-2xl overflow-hidden
                                    ${plan.popular
                                        ? "ring-2 ring-purple-500 shadow-xl shadow-purple-500/20"
                                        : "border border-slate-200 shadow-lg"
                                    }
                                `}
                            >
                                {/* Header */}
                                <div className={`bg-gradient-to-r ${gradient} p-8 text-white`}>
                                    {plan.popular && (
                                        <span className="absolute top-6 right-6 bg-white text-purple-700 text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                                            Most Popular
                                        </span>
                                    )}
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className="p-3 bg-white/20 rounded-xl">
                                            <Icon className="w-6 h-6" />
                                        </div>
                                        <h2 className="text-3xl font-bold">{plan.name}</h2>
                                    </div>
                                    <div className="flex items-baseline gap-1 mt-6">
                                        <span className="text-4xl font-bold">
                                            {plan.isPaid
                                                ? currency === "USD"
                                                    ? billingCycle === "yearly"
                                                        ? plan.yearlyPriceUSD
                                                        : plan.priceUSD
                                                    : billingCycle === "yearly"
                                                        ? plan.yearlyPriceINR
                                                        : plan.priceINR
                                                : currency === "USD"
                                                    ? plan.priceUSD
                                                    : plan.priceINR}
                                        </span>
                                        <span className="text-white/80 text-lg font-medium">
                                            {plan.isPaid
                                                ? billingCycle === "yearly"
                                                    ? "/year"
                                                    : plan.period
                                                : plan.period}
                                        </span>
                                    </div>
                                    {plan.isPaid && (
                                        <p className="text-sm text-white/75 mt-2 font-medium">
                                            {currency === "USD"
                                                ? billingCycle === "yearly"
                                                    ? `Approx. ${plan.yearlyPriceINR}/year · Save 17%`
                                                    : `Billed at ${plan.priceINR}/month via card or UPI`
                                                : billingCycle === "yearly"
                                                    ? `Approx. ${plan.yearlyPriceUSD}/year USD · Save 17%`
                                                    : `Approx. ${plan.priceUSD}/month USD`}
                                        </p>
                                    )}
                                    <p className="text-white/90 mt-4 font-medium">{plan.description}</p>
                                </div>

                                {/* Features */}
                                <div className="p-8">
                                    <ul className="space-y-4 mb-8">
                                        {plan.features.map((feature, i) => (
                                            <li key={i} className="flex items-start gap-3">
                                                {feature.included ? (
                                                    <span className={`flex-shrink-0 w-5 h-5 mt-0.5 rounded-full flex items-center justify-center ${feature.highlight ? 'bg-purple-600' : 'bg-purple-100'}`}>
                                                        {feature.highlight ? (
                                                            <FaCheck className="w-3 h-3 text-white" />
                                                        ) : (
                                                            <FaCheck className="w-3 h-3 text-purple-600" />
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span className="flex-shrink-0 w-5 h-5 mt-0.5 rounded-full bg-slate-100 flex items-center justify-center">
                                                        <FaTimes className="w-3 h-3 text-slate-500" />
                                                    </span>
                                                )}
                                                <span className={`text-base leading-tight ${feature.included ? 'text-slate-700' : 'text-slate-500'} ${feature.highlight ? 'font-semibold' : ''}`}>
                                                    {feature.text}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>

                                    {plan.isPaid ? (
                                        <PaymentButton
                                            plan={billingCycle}
                                            className="w-full"
                                        />
                                    ) : (
                                        <Link
                                            href={plan.href}
                                            className="block w-full py-4 px-6 rounded-xl font-bold text-center transition-all bg-slate-100 hover:bg-slate-200 text-slate-900"
                                        >
                                            {plan.cta}
                                        </Link>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Comparison Table */}
                <div className="max-w-4xl mx-auto mb-12">
                    <h2 className="text-3xl font-bold text-slate-900 text-center mb-10">
                        Compare Plans
                    </h2>
                    <div className="bg-white rounded-2xl shadow-xl shadow-purple-900/5 overflow-hidden border border-slate-100">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/50">
                                    <th scope="col" className="text-left py-5 px-8 font-bold text-slate-900">Feature</th>
                                    <th scope="col" className="text-center py-5 px-8 font-bold text-slate-900">Free</th>
                                    <th scope="col" className="text-center py-5 px-8 font-bold text-purple-600">
                                        <span className="inline-flex items-center gap-2">
                                            <FaCrown />
                                            Pro
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {comparison.map((row, i) => (
                                    <tr key={i} className={i !== comparison.length - 1 ? "border-b border-slate-50" : ""}>
                                        <td className="py-5 px-8 text-slate-700 font-medium text-sm md:text-base">
                                            {row.feature}
                                        </td>
                                        <td className="py-5 px-8 text-center text-slate-500 text-sm md:text-base">
                                            {row.free}
                                        </td>
                                        <td className="py-5 px-8 text-center text-sm md:text-base">
                                            {row.pro === "Unlimited" ? (
                                                <span className="inline-flex items-center gap-1.5 text-purple-600 font-bold bg-purple-50 px-3 py-1 rounded-full">
                                                    <FaInfinity className="w-3 h-3" />
                                                    Unlimited
                                                </span>
                                            ) : (
                                                <span className={row.pro === "✓" ? "text-purple-600 font-bold text-lg" : "text-slate-500"}>
                                                    {row.pro}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* FAQ Section */}
                <div className="max-w-3xl mx-auto">
                    <h2 className="text-2xl font-bold text-slate-900 text-center mb-8 font-outfit">
                        Frequently Asked Questions
                    </h2>
                    <FaqAccordion
                        headingLevel="h3"
                        items={[
                            {
                                question: "What payment methods do you accept?",
                                answer: "We accept all major credit/debit cards (Visa, Mastercard, Amex), UPI, Paytm, Google Pay, and net banking via Razorpay."
                            },
                            {
                                question: "What counts as an AI generation?",
                                answer: "Each time you use one of our AI-powered tools (title generator, description writer, tag generator, etc.), it counts as one generation. Free users get 2 generations per day, plus 1 AI thumbnail image per week.",
                            },
                            {
                                question: "When do my daily limits reset?",
                                answer: "Your usage limits reset every 24 hours from your first generation of the day."
                            },
                            {
                                question: "Can I cancel my Pro subscription?",
                                answer: "Yes! You can cancel anytime. You'll keep Pro access until the end of your billing period."
                            },
                            {
                                question: "Is there a refund policy?",
                                answer: "Yes, we offer a 7-day money-back guarantee if you're not satisfied with Pro."
                            },
                        ]}
                    />
                </div>
            </div>
        </div>
    );
}
