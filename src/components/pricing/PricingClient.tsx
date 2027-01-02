"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FaCheck,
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

const freeFeatures = [
  `${FREE_BROWSER_TOOLS_COUNT} unlimited browser tools (Keyword SERP, Video X-Ray, Monetization, RPM, Loudness)`,
  `${AI_GUEST_DAILY_CREDITS} anonymous AI trials / 24h without login → ${AI_FREE_DAILY_CREDITS} credits / 24h with free Google sign-in`,
  "Track up to 3 competitor channels in Watchlist",
  "14-day Cloud Vault history + CSV, TXT & SRT exports",
  "Full 52-country CPM & RPM benchmarks with zero Chrome extension",
];

const proFeatures = [
  { text: "Unlimited AI text, Vision heatmap critique, hook & 5-platform repurposer runs", highlight: true },
  { text: `Priority Pro AI models + up to ${AI_PRO_DAILY_IMAGE_LIMIT} HD AI thumbnails / day`, highlight: true },
  { text: "100% Ad-Free workspace across every tool, guide & dashboard", highlight: true },
  { text: "Never-expiring Cloud Vault (200 items) & cloud-synced Multi-Project Video Packs", highlight: false },
  { text: "Track up to 25 competitor channels with title-swap & 2x+ outlier alerts", highlight: false },
  { text: "White-label printable PDF Channel Audits & Sponsor Rate Cards", highlight: false },
  { text: "Up to 5 Developer & MCP API keys + priority support", highlight: false },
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
    feature: "Competitor Watchlist & Swap Alerts",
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
    <div className="google-anno-skip min-h-screen py-12 bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-extrabold uppercase tracking-wider mb-4">
            Creator SaaS Pricing · 2027
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-4 font-outfit tracking-tight">
            Replace $97/mo of Creator Subscriptions for $6/mo
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-7">
            Use all {FREE_BROWSER_TOOLS_COUNT} core browser tools free forever — upgrade to Pro for unlimited Priority AI, zero ads, 25-channel competitor radar, and cloud-synced workflows.
          </p>

          {/* Competitor Stack Anchor Strip */}
          <div className="max-w-3xl mx-auto mb-8 rounded-2xl bg-white border border-slate-200 px-4 py-3 shadow-xs flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-600">
            <span>
              vidIQ Boost <s className="text-slate-400">$39/mo</s>
            </span>
            <span className="text-slate-300">+</span>
            <span>
              1of10 Outliers <s className="text-slate-400">$29/mo</s>
            </span>
            <span className="text-slate-300">+</span>
            <span>
              Thumbnail Critique <s className="text-slate-400">$29/mo</s>
            </span>
            <span className="text-slate-300">=</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold">
              All {toolMeta.length} Tools Included · $6/mo Pro
            </span>
          </div>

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
              <span>USD Global Billing · Stripe, Apple/Google Pay &amp; Cards</span>
            </div>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto mb-16 items-stretch">
          {/* Free Plan */}
          <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-lg flex flex-col">
            <div className="bg-gradient-to-r from-slate-800 to-slate-900 p-8 text-white">
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-white/15 rounded-xl">
                  <FaRocket className="w-6 h-6" />
                </div>
                <h2 className="text-3xl font-bold">Free</h2>
              </div>
              <div className="flex items-baseline gap-1 mt-6">
                <span className="text-4xl font-bold">$0</span>
                <span className="text-white/80 text-lg font-medium">forever</span>
                <span className="ml-1.5 text-xs font-extrabold uppercase tracking-wider text-white/75">
                  USD
                </span>
              </div>
              <p className="text-white/85 mt-4 font-medium text-sm">
                Start immediately with zero signup or browser extension.
              </p>
            </div>

            <div className="p-8 flex-1 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-4">
                  Included Free Forever
                </p>
                <ul className="space-y-3.5">
                  {freeFeatures.map((text, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-5 h-5 mt-0.5 rounded-full bg-emerald-100 flex items-center justify-center">
                        <FaCheck className="w-3 h-3 text-emerald-700" />
                      </span>
                      <span className="text-sm sm:text-base leading-snug text-slate-700">
                        {text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/tools"
                className="block w-full py-4 px-6 rounded-xl font-bold text-center transition-all bg-slate-100 hover:bg-slate-200 text-slate-900"
              >
                Explore All {toolMeta.length} Free Tools
              </Link>
            </div>
          </div>

          {/* Pro Plan */}
          <div className="relative bg-white rounded-2xl overflow-hidden ring-2 ring-purple-500 shadow-xl shadow-purple-500/20 flex flex-col">
            <div className="bg-gradient-to-r from-purple-600 to-fuchsia-600 p-8 text-white">
              <span className="absolute top-6 right-6 bg-white text-purple-700 text-xs font-extrabold px-3 py-1 rounded-full shadow-sm">
                Most Popular
              </span>
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-white/20 rounded-xl">
                  <FaCrown className="w-6 h-6" />
                </div>
                <h2 className="text-3xl font-bold">Creator Pro</h2>
              </div>
              <div className="flex items-baseline gap-1 mt-6">
                <span className="text-4xl font-bold">
                  {billingCycle === "yearly" ? "$59" : "$6"}
                </span>
                <span className="text-white/80 text-lg font-medium">
                  {billingCycle === "yearly" ? "/year" : "/month"}
                </span>
                <span className="ml-1.5 text-xs font-extrabold uppercase tracking-wider text-white/80">
                  USD
                </span>
              </div>
              <p className="text-sm text-white/85 mt-2 font-medium">
                {billingCycle === "yearly"
                  ? "Just $4.92/month USD · Save 17% annually"
                  : "Billed at $6.00 USD/month · Cancel anytime in Settings"}
              </p>
            </div>

            <div className="p-8 flex-1 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-purple-700 mb-4">
                  Everything in Free, plus:
                </p>
                <ul className="space-y-3.5">
                  {proFeatures.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span
                        className={`flex-shrink-0 w-5 h-5 mt-0.5 rounded-full flex items-center justify-center ${
                          feature.highlight ? "bg-purple-600" : "bg-purple-100"
                        }`}
                      >
                        <FaCheck
                          className={`w-3 h-3 ${feature.highlight ? "text-white" : "text-purple-600"}`}
                        />
                      </span>
                      <span
                        className={`text-sm sm:text-base leading-snug text-slate-800 ${
                          feature.highlight ? "font-semibold" : ""
                        }`}
                      >
                        {feature.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <PaymentButton plan={billingCycle} className="w-full" />
                <p className="mt-3 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                  <FaShieldAlt className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  <span>7-day money-back guarantee · Secure USD checkout · Cancel anytime</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="max-w-4xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-slate-900 text-center mb-10 font-outfit">
            Compare Plans
          </h2>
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
                      Creator Pro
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
                question: "Is Creator Pro really 100% ad-free?",
                answer:
                  "Yes. When your Pro subscription is active, display ad containers and ad scripts are automatically suppressed across all tools, guides, and your Creator Dashboard.",
              },
              {
                question: "What payment methods do you accept?",
                answer:
                  "All plans are billed in USD via Stripe or Razorpay international checkout, supporting Visa, Mastercard, American Express, Apple Pay, Google Pay, and global wallets.",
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
