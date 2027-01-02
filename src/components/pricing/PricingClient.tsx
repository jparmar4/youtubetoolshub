"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FaCheck,
  FaTimes,
  FaCrown,
  FaRocket,
  FaInfinity,
  FaGlobe,
  FaShieldAlt,
} from "react-icons/fa";
import PaymentButton from "@/components/payment/PaymentButton";
import { toolMeta } from "@/config/tool-meta";
import {
  AI_CREDIT_TOOL_SLUGS,
  AI_FREE_DAILY_CREDITS,
  AI_GUEST_DAILY_CREDITS,
  AI_PRO_DAILY_IMAGE_LIMIT,
} from "@/lib/usage";
import FaqAccordion from "@/components/ui/FaqAccordion";

const AI_TOOLS_COUNT = AI_CREDIT_TOOL_SLUGS.size;
const FREE_BROWSER_TOOLS_COUNT = Math.max(0, toolMeta.length - AI_TOOLS_COUNT);

const plans = [
  {
    name: "Free",
    priceUSD: "$0",
    period: "forever",
    description: "No login needed for core tools — try AI instantly",
    icon: FaRocket,
    features: [
      {
        text: `${AI_GUEST_DAILY_CREDITS} anonymous AI trials / 24h → ${AI_FREE_DAILY_CREDITS} credits / 24h with free Google sign-in`,
        included: true,
        highlight: false,
      },
      {
        text: `${FREE_BROWSER_TOOLS_COUNT} unlimited browser tools (SERP, X-Ray, Monetization, RPM, Loudness)`,
        included: true,
        highlight: false,
      },
      { text: "Track up to 3 competitor channels in Watchlist", included: true, highlight: false },
      { text: "14-day Cloud Vault history + CSV, TXT & SRT exports", included: true, highlight: false },
      { text: "Unlimited AI prompts & Priority Pro models", included: false, highlight: false },
      { text: "100% Ad-Free workspace (zero display ads)", included: false, highlight: false },
      { text: "Never-expiring Vault + Developer/MCP API Keys", included: false, highlight: false },
    ],
    cta: "Start Free",
    href: "/tools",
    popular: false,
    isPaid: false,
  },
  {
    name: "Pro",
    priceUSD: "$6",
    period: "/month",
    yearlyPriceUSD: "$59",
    description: "Full Creator Command Center for serious growth",
    icon: FaCrown,
    features: [
      { text: "Unlimited AI text, Vision critique, hook & repurposer runs", included: true, highlight: true },
      { text: `Priority Pro AI models + up to ${AI_PRO_DAILY_IMAGE_LIMIT} HD AI thumbnails / day`, included: true, highlight: true },
      { text: "100% Ad-Free workspace across every tool & guide", included: true, highlight: true },
      { text: "Never-expiring Cloud Vault (200 items) & Cloud-Synced Video Packs", included: true, highlight: false },
      { text: "Track up to 25 competitor channels with swap & outlier alerts", included: true, highlight: false },
      { text: `All ${toolMeta.length} YouTube tools + Printable PDF Channel Audits`, included: true, highlight: false },
      { text: "Pro Developer & MCP API keys + priority support", included: true, highlight: false },
    ],
    cta: "Upgrade to Pro",
    href: "/sign-in?plan=pro",
    popular: true,
    isPaid: true,
  },
];

const comparison = [
  {
    feature: `AI Prompt Credits (All ${AI_TOOLS_COUNT} AI Tools)`,
    free: `${AI_GUEST_DAILY_CREDITS} guest / ${AI_FREE_DAILY_CREDITS} signed-in per 24h`,
    pro: "Unlimited",
  },
  {
    feature: "AI Model Tier",
    free: "Standard Flash models",
    pro: "Priority Pro models",
  },
  {
    feature: "AI Thumbnail Image Generations",
    free: `Shared in ${AI_FREE_DAILY_CREDITS} / 24h pool`,
    pro: `Up to ${AI_PRO_DAILY_IMAGE_LIMIT} HD images / day`,
  },
  {
    feature: "100% Ad-Free Experience",
    free: "Ad-supported",
    pro: "✓ Zero Ads",
  },
  {
    feature: "Cloud Vault Retention",
    free: "14 days (50 items)",
    pro: "Never Expires (200 items)",
  },
  {
    feature: "Competitor Watchlist & Alerts",
    free: "Up to 3 channels",
    pro: "Up to 25 channels",
  },
  {
    feature: "Multi-Project Cloud Video Packs",
    free: "Local browser storage",
    pro: "✓ Cloud-Synced Across Devices",
  },
  {
    feature: "Developer & MCP API Keys",
    free: "—",
    pro: "✓ Up to 5 Active Keys",
  },
];

export default function PricingClient() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="min-h-screen py-12 bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-4 font-outfit tracking-tight">
            Simple, Honest Pricing
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
            Use all {FREE_BROWSER_TOOLS_COUNT} core browser tools free forever — upgrade to Pro for unlimited Priority AI, zero ads, competitor tracking, and never-expiring cloud workflows.
          </p>

          {/* Billing Cycle Toggle + USD Global Badge */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div
              className="inline-flex items-center bg-white rounded-xl p-1 shadow-md border border-slate-200/80"
              role="group"
              aria-label="Billing cycle"
            >
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                aria-pressed={billingCycle === "monthly"}
                className={`px-6 py-2 min-h-11 rounded-lg font-medium transition-all cursor-pointer ${
                  billingCycle === "monthly"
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
                className={`px-6 py-2 min-h-11 rounded-lg font-medium transition-all cursor-pointer ${
                  billingCycle === "yearly"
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

            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 shadow-sm text-xs font-bold text-slate-700">
              <FaGlobe className="w-3.5 h-3.5 text-purple-600" aria-hidden="true" />
              <span>USD ($) Global Billing · Stripe &amp; International Cards</span>
            </div>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16">
          {plans.map((plan) => {
            const Icon = plan.icon;
            const isPro = plan.name === "Pro";
            const gradient = isPro
              ? "from-purple-600 to-fuchsia-600 shadow-purple-500/30"
              : "from-slate-700 to-slate-800";

            return (
              <div
                key={plan.name}
                className={`relative bg-white rounded-2xl overflow-hidden ${
                  plan.popular
                    ? "ring-2 ring-purple-500 shadow-xl shadow-purple-500/20"
                    : "border border-slate-200 shadow-lg"
                }`}
              >
                <div className={`bg-gradient-to-r ${gradient} p-8 text-white`}>
                  {plan.popular && (
                    <span className="absolute top-6 right-6 bg-white text-purple-700 text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                      Best Value vs $39+ Suites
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
                        ? billingCycle === "yearly"
                          ? plan.yearlyPriceUSD
                          : plan.priceUSD
                        : plan.priceUSD}
                    </span>
                    <span className="text-white/80 text-lg font-medium">
                      {plan.isPaid
                        ? billingCycle === "yearly"
                          ? "/year"
                          : plan.period
                        : plan.period}
                    </span>
                    <span className="ml-1.5 text-xs font-extrabold uppercase tracking-wider text-white/80">
                      USD
                    </span>
                  </div>
                  {plan.isPaid && (
                    <p className="text-sm text-white/80 mt-2 font-medium">
                      {billingCycle === "yearly"
                        ? "Equivalent to $4.92/month USD · Save 17%"
                        : "Billed at $6.00 USD/month · Cancel anytime in Settings"}
                    </p>
                  )}
                  <p className="text-white/90 mt-4 font-medium">{plan.description}</p>
                </div>

                <div className="p-8">
                  <ul className="space-y-4 mb-8">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-start gap-3">
                        {feature.included ? (
                          <span
                            className={`flex-shrink-0 w-5 h-5 mt-0.5 rounded-full flex items-center justify-center ${
                              feature.highlight ? "bg-purple-600" : "bg-purple-100"
                            }`}
                          >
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
                        <span
                          className={`text-sm sm:text-base leading-tight ${
                            feature.included ? "text-slate-700" : "text-slate-500"
                          } ${feature.highlight ? "font-semibold" : ""}`}
                        >
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {plan.isPaid ? (
                    <>
                      <PaymentButton plan={billingCycle} className="w-full" />
                      <p className="mt-3 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                        <FaShieldAlt className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        <span>Secure USD checkout · Visa, Mastercard, Amex &amp; Apple/Google Pay</span>
                      </p>
                    </>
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
          <h2 className="text-3xl font-bold text-slate-900 text-center mb-10">Compare Plans</h2>
          <div className="bg-white rounded-2xl shadow-xl shadow-purple-900/5 overflow-x-auto border border-slate-100">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th scope="col" className="text-left py-5 px-6 sm:px-8 font-bold text-slate-900">
                    Feature
                  </th>
                  <th scope="col" className="text-center py-5 px-6 font-bold text-slate-900">
                    Free
                  </th>
                  <th scope="col" className="text-center py-5 px-6 font-bold text-purple-600">
                    <span className="inline-flex items-center gap-2">
                      <FaCrown />
                      Pro
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row, i) => (
                  <tr
                    key={i}
                    className={i !== comparison.length - 1 ? "border-b border-slate-50" : ""}
                  >
                    <td className="py-4 px-6 sm:px-8 text-slate-700 font-medium text-sm md:text-base">
                      {row.feature}
                    </td>
                    <td className="py-4 px-6 text-center text-slate-500 text-xs sm:text-sm">
                      {row.free}
                    </td>
                    <td className="py-4 px-6 text-center text-xs sm:text-sm">
                      {row.pro === "Unlimited" ? (
                        <span className="inline-flex items-center gap-1.5 text-purple-600 font-bold bg-purple-50 px-3 py-1 rounded-full">
                          <FaInfinity className="w-3 h-3" />
                          Unlimited
                        </span>
                      ) : (
                        <span
                          className={
                            row.pro.startsWith("✓")
                              ? "text-purple-700 font-bold"
                              : "text-slate-900 font-semibold"
                          }
                        >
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
                question: "Can I try AI tools before signing in?",
                answer: `Yes! Every visitor gets ${AI_GUEST_DAILY_CREDITS} free anonymous AI runs per 24 hours without creating an account. Signing in with Google unlocks ${AI_FREE_DAILY_CREDITS} daily AI credits, a 3-channel Competitor Watchlist, and 14-day Cloud Vault sync for free.`,
              },
              {
                question: "Is Pro really 100% ad-free?",
                answer:
                  "Yes. When your Pro subscription is active, display ad containers and ad scripts are automatically suppressed across tools, calculators, and guides.",
              },
              {
                question: "What payment methods do you accept?",
                answer:
                  "All plans are billed in USD via Stripe or Razorpay international checkout, supporting Visa, Mastercard, American Express, and supported global wallets.",
              },
              {
                question: "Can I cancel my Pro subscription anytime?",
                answer:
                  "Yes. Manage billing, download invoices, or cancel anytime from Workspace Settings. You retain full Pro access through the end of your paid period, backed by a 7-day money-back guarantee.",
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
