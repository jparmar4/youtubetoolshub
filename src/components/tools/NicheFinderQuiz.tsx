"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FaArrowRight, FaCompass, FaDollarSign, FaFilter, FaMagic, FaRedo } from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import UsageBanner from "@/components/ui/UsageBanner";
import { useUsage } from "@/hooks/useUsage";

type Strength = "teach" | "research" | "entertain" | "review" | "create" | "b2b";
type Format = "long-form" | "shorts" | "mixed";
type CameraPref = "any" | "faceless" | "on-camera";

interface NicheProfile {
  name: string;
  category: string;
  usCpmRange: string;
  estRpmMid: number;
  sponsorCpv: string;
  competition: "Low" | "Medium" | "High";
  facelessFriendly: boolean;
  primaryMoneyLever: string;
  description: string;
  strengths: Strength[];
  formats: Format[];
  starterIdeas: string[];
}

const NICHES: NicheProfile[] = [
  {
    name: "B2B Tax, Accounting & Creator LLC/S-Corp",
    category: "Creator Finance",
    usCpmRange: "$22 – $48",
    estRpmMid: 18,
    sponsorCpv: "$0.07 – $0.12",
    competition: "Low",
    facelessFriendly: false,
    primaryMoneyLever: "CPA / Bookkeeping leads + SaaS affiliates",
    description: "Answer real quarterly tax, payroll, and entity-setup questions small business owners search all year.",
    strengths: ["teach", "research", "b2b"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["LLC vs S-Corp breakeven walkthrough", "QuickBooks vs Xero 2027 audit", "Quarterly Form 1040-ES checklist"],
  },
  {
    name: "B2B SaaS, CRM & Workflow Tutorials",
    category: "Software & B2B",
    usCpmRange: "$16 – $42",
    estRpmMid: 14,
    sponsorCpv: "$0.06 – $0.11",
    competition: "Medium",
    facelessFriendly: true,
    primaryMoneyLever: "Recurring 20%–30% SaaS affiliates + setup retainers",
    description: "Screen-recorded tutorials showing teams how to automate CRMs, Notion, Airtable, and Zapier/Make.",
    strengths: ["teach", "review", "b2b"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["HubSpot vs Pipedrive real migration", "Automate client onboarding in 12 mins", "5 hidden workflow bottlenecks"],
  },
  {
    name: "Cloud, DevOps & Cybersecurity Engineering",
    category: "Tech & Dev",
    usCpmRange: "$15 – $38",
    estRpmMid: 13,
    sponsorCpv: "$0.05 – $0.10",
    competition: "Low",
    facelessFriendly: true,
    primaryMoneyLever: "Enterprise sponsorships + consulting + courses",
    description: "Deep technical breakdowns of AWS cost reduction, Docker/Kubernetes architecture, and security audits.",
    strengths: ["teach", "research", "b2b"],
    formats: ["long-form"],
    starterIdeas: ["Cut AWS bills by 40% in 15 minutes", "Zero-trust home lab build", "Post-mortem of a real cloud outage"],
  },
  {
    name: "Personal Finance, Index Funds & Retirement",
    category: "Finance",
    usCpmRange: "$18 – $45",
    estRpmMid: 15,
    sponsorCpv: "$0.06 – $0.10",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "High-RPM AdSense + brokerage/bank affiliates",
    description: "Clear visual math comparing Roth IRAs, ETFs, high-yield savings, and debt payoff scenarios.",
    strengths: ["teach", "research"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["$500/month ETF portfolio math over 20 years", "Hidden fees in popular index funds", "Emergency fund ladder breakdown"],
  },
  {
    name: "AI Automation & Agent Workflows",
    category: "AI & Tech",
    usCpmRange: "$14 – $34",
    estRpmMid: 11.5,
    sponsorCpv: "$0.05 – $0.09",
    competition: "Medium",
    facelessFriendly: true,
    primaryMoneyLever: "AI SaaS affiliates + templates + agency builds",
    description: "Practical demos connecting LLMs, MCP servers, n8n, and voice agents to solve real business tasks.",
    strengths: ["teach", "create", "b2b", "review"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["I built a zero-code support agent in 20 min", "Claude vs Gemini real coding test", "3 AI automations saving 8 hrs/wk"],
  },
  {
    name: "Real Estate Investing & Mortgage Math",
    category: "Real Estate",
    usCpmRange: "$16 – $40",
    estRpmMid: 13.5,
    sponsorCpv: "$0.05 – $0.09",
    competition: "Medium",
    facelessFriendly: false,
    primaryMoneyLever: "Lender referrals + local agent leads",
    description: "Walk through cash-on-cash math, rental underwriting spreadsheets, and regional market updates.",
    strengths: ["research", "teach", "b2b"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["Underwriting a real duplex live", "Why most starter rentals bleed cash", "2027 FHA vs conventional loan math"],
  },
  {
    name: "E-Commerce, Shopify & Amazon FBA Ops",
    category: "Business",
    usCpmRange: "$14 – $32",
    estRpmMid: 11,
    sponsorCpv: "$0.04 – $0.08",
    competition: "Medium",
    facelessFriendly: true,
    primaryMoneyLever: "Shopify app affiliates + CRO audits",
    description: "Honest teardown of product pages, Meta/Google ROAS spreadsheets, and 3PL fulfillment costs.",
    strengths: ["review", "b2b", "research"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["Auditing 3 real Shopify stores for conversion leaks", "True landed cost breakdown", "Email flow that adds 18% revenue"],
  },
  {
    name: "Insurance, Liability & Credit Card Optimization",
    category: "Finance",
    usCpmRange: "$24 – $55",
    estRpmMid: 19,
    sponsorCpv: "$0.06 – $0.11",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "Highest AdSense CPM + card referral bonuses",
    description: "Compare business E&O insurance, term life math, and travel/cashback credit card redemption value.",
    strengths: ["research", "review"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["Best 2-card cashback setup for 2027", "What creator E&O insurance actually covers", "Hidden card perks nobody uses"],
  },
  {
    name: "YouTube Creator Strategy, Gear & Editing",
    category: "Creator Economy",
    usCpmRange: "$10 – $26",
    estRpmMid: 8.5,
    sponsorCpv: "$0.04 – $0.08",
    competition: "High",
    facelessFriendly: false,
    primaryMoneyLever: "Creator SaaS affiliates + gear links + audits",
    description: "Test microphones, cameras, packaging A/B experiments, and retention editing workflows with proof.",
    strengths: ["teach", "review", "create"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["I tested 5 budget mics in an untreated room", "Before/after thumbnail teardown", "DaVinci Resolve 10-min audio chain"],
  },
  {
    name: "Consumer Tech, Laptops & Desk Setups",
    category: "Technology",
    usCpmRange: "$9 – $22",
    estRpmMid: 7.5,
    sponsorCpv: "$0.03 – $0.07",
    competition: "High",
    facelessFriendly: false,
    primaryMoneyLever: "Brand sponsors + Amazon/B&H gear affiliates",
    description: "Hands-on long-term reviews after 30–90 days of daily use rather than unboxing spec reads.",
    strengths: ["review", "create"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["MacBook Air after 6 months of 4K editing", "3 desk upgrades under $50 that look pro", "Stop buying the wrong monitor spec"],
  },
  {
    name: "Tech Career, Resumes & Coding Interviews",
    category: "Careers",
    usCpmRange: "$9 – $22",
    estRpmMid: 7.5,
    sponsorCpv: "$0.03 – $0.06",
    competition: "Medium",
    facelessFriendly: false,
    primaryMoneyLever: "Interview prep platforms + coaching",
    description: "Live resume critiques, system design mock interviews, and transparent salary negotiation breakdowns.",
    strengths: ["teach", "b2b"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Fixing 3 real engineer resumes live", "System design question explained simply", "How to negotiate a 15% counter-offer"],
  },
  {
    name: "DIY, Home Improvement, Solar & HVAC",
    category: "Home & Trades",
    usCpmRange: "$8 – $20",
    estRpmMid: 6.5,
    sponsorCpv: "$0.03 – $0.06",
    competition: "Low",
    facelessFriendly: false,
    primaryMoneyLever: "Tool affiliates + high-intent home sponsors",
    description: "Step-by-step repair guides saving homeowners $500+ on plumbing, electrical, woodworking, and solar.",
    strengths: ["teach", "create"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Fix a running toilet in 4 minutes", "Garage lighting upgrade under $120", "Is rooftop solar math worth it in 2027?"],
  },
  {
    name: "EVs, Car Maintenance & Used Car Buying",
    category: "Automotive",
    usCpmRange: "$8 – $18",
    estRpmMid: 6.5,
    sponsorCpv: "$0.03 – $0.06",
    competition: "Medium",
    facelessFriendly: false,
    primaryMoneyLever: "Auto sponsors + OBD/parts affiliates + AdSense",
    description: "Real reliability teardowns, EV range tests in winter, and used car inspection checklists.",
    strengths: ["review", "research"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["5 used hybrids that hit 250,000 miles", "Real winter EV range test at 20°F", "Mechanic inspects a $10K car before buying"],
  },
  {
    name: "Excel, SQL, Power BI & Data Analytics",
    category: "Data Skills",
    usCpmRange: "$11 – $26",
    estRpmMid: 9.0,
    sponsorCpv: "$0.04 – $0.07",
    competition: "Low",
    facelessFriendly: true,
    primaryMoneyLever: "Template packs + bootcamp/SaaS sponsors",
    description: "Clean screen-recorded tutorials turning messy spreadsheets into automated executive dashboards.",
    strengths: ["teach", "b2b"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Build a live KPI dashboard in 15 mins", "5 SQL window functions explained visually", "Stop using VLOOKUP—use this instead"],
  },
  {
    name: "Health, Strength Training & Longevity Science",
    category: "Health & Fitness",
    usCpmRange: "$6 – $16",
    estRpmMid: 5.5,
    sponsorCpv: "$0.025 – $0.05",
    competition: "High",
    facelessFriendly: false,
    primaryMoneyLever: "Training apps + wearable/nutrition sponsors",
    description: "Evidence-based workouts, mobility fixes for desk workers, and sleep/recovery protocols.",
    strengths: ["teach", "research"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["10-minute desk posture fix backed by PT", "Why 3x/week lifting beats 6x for busy adults", "Testing top sleep trackers side by side"],
  },
  {
    name: "Documentary History, Geopolitics & True Business Stories",
    category: "Documentary",
    usCpmRange: "$6 – $15",
    estRpmMid: 5.2,
    sponsorCpv: "$0.025 – $0.05",
    competition: "Medium",
    facelessFriendly: true,
    primaryMoneyLever: "High AVD mid-roll AdSense + VPN/reading sponsors",
    description: "Cinematic faceless 20-minute deep dives into corporate collapses, engineering marvels, and hidden economics.",
    strengths: ["research", "entertain", "create"],
    formats: ["long-form"],
    starterIdeas: ["How a $10B airline went bankrupt in 18 months", "The hidden logistics behind overnight shipping", "Why this mega-project failed"],
  },
  {
    name: "Travel Hacking, Points & Digital Nomad Costs",
    category: "Travel",
    usCpmRange: "$6 – $15",
    estRpmMid: 5.0,
    sponsorCpv: "$0.025 – $0.05",
    competition: "Medium",
    facelessFriendly: false,
    primaryMoneyLever: "Travel cards + eSIM/insurance affiliates",
    description: "Transparent monthly cost-of-living breakdowns and points-booking walkthroughs with real receipts.",
    strengths: ["entertain", "research", "review"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["True cost of 30 days in Lisbon (every receipt)", "Book business class with 60K points", "Best travel eSIM speed test"],
  },
  {
    name: "Cooking Systems, Meal Prep & Kitchen Gear",
    category: "Food",
    usCpmRange: "$5 – $13",
    estRpmMid: 4.2,
    sponsorCpv: "$0.02 – $0.045",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "Meal kit sponsors + cookware affiliates",
    description: "Overhead high-contrast recipe videos solving busy weeknight meals under 20 minutes or $5/serving.",
    strengths: ["create", "teach", "entertain"],
    formats: ["shorts", "mixed", "long-form"],
    starterIdeas: ["5 high-protein lunches in 45 minutes", "Cast iron vs stainless steel heat test", "Why restaurant stir-fry tastes better"],
  },
  {
    name: "Language Learning & Accent Coaching",
    category: "Education",
    usCpmRange: "$6 – $15",
    estRpmMid: 5.0,
    sponsorCpv: "$0.025 – $0.05",
    competition: "Medium",
    facelessFriendly: false,
    primaryMoneyLever: "App sponsors (Preply/Babbel) + courses",
    description: "Practical listening drills, real street dialogues, and memory frameworks for English, Spanish, or Japanese.",
    strengths: ["teach", "entertain"],
    formats: ["shorts", "mixed", "long-form"],
    starterIdeas: ["10 phrases native speakers actually use", "Understand fast native audio in 5 steps", "30-day immersion challenge results"],
  },
  {
    name: "3D Motion Design, Blender & UI/UX",
    category: "Design",
    usCpmRange: "$8 – $18",
    estRpmMid: 6.5,
    sponsorCpv: "$0.03 – $0.06",
    competition: "Low",
    facelessFriendly: true,
    primaryMoneyLever: "Asset packs + Figma/Blender plugins + sponsors",
    description: "Visual before-and-after redesigns and crisp 3D motion tutorials that shine in both Shorts and long-form.",
    strengths: ["create", "teach"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Redesigning a famous app landing page in 10 mins", "Photorealistic lighting in Blender", "UI mistakes killing SaaS conversions"],
  },
  {
    name: "Personal Productivity & Digital Minimalism",
    category: "Productivity",
    usCpmRange: "$9 – $21",
    estRpmMid: 7.2,
    sponsorCpv: "$0.035 – $0.065",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "Productivity SaaS sponsors + Notion templates",
    description: "Tested focus systems, phone dumbing experiments, and realistic calendar routines.",
    strengths: ["teach", "research", "create"],
    formats: ["long-form", "mixed"],
    starterIdeas: ["I used a dumb phone for 30 days", "My 1-page weekly planning reset", "Why to-do apps fail and what works"],
  },
  {
    name: "Parenting Gear, Family Finance & Montessori",
    category: "Family",
    usCpmRange: "$6 – $15",
    estRpmMid: 5.2,
    sponsorCpv: "$0.025 – $0.05",
    competition: "Low",
    facelessFriendly: false,
    primaryMoneyLever: "Baby/family gear affiliates + 529/insurance sponsors",
    description: "Honest gear testing (strollers, car seats, monitors) plus realistic family budgeting tutorials.",
    strengths: ["review", "teach"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Baby gear we actually used vs wasted money on", "529 college savings math explained", "5 screen-free travel activities"],
  },
  {
    name: "Short-Form Visual Fact & Science Explainers",
    category: "Shorts Edutainment",
    usCpmRange: "$3 – $8",
    estRpmMid: 3.2,
    sponsorCpv: "$0.015 – $0.03",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "Massive volume + sponsors + bridge to long-form",
    description: "30–50 second high-retention visual hooks explaining everyday engineering, space, and psychology mysteries.",
    strengths: ["entertain", "create", "research"],
    formats: ["shorts", "mixed"],
    starterIdeas: ["Why airplane windows have a tiny hole", "How traffic lights actually detect cars", "The psychology trick supermarkets use"],
  },
  {
    name: "Gaming Guides, Hardware Benchmarks & Lore",
    category: "Gaming",
    usCpmRange: "$2.50 – $7",
    estRpmMid: 2.8,
    sponsorCpv: "$0.015 – $0.03",
    competition: "High",
    facelessFriendly: true,
    primaryMoneyLever: "High volume + Memberships + peripheral sponsors",
    description: "Target high-intent search (FPS optimization, boss guides, GPU benchmarks) rather than raw Let's Plays.",
    strengths: ["entertain", "review", "teach"],
    formats: ["long-form", "shorts", "mixed"],
    starterIdeas: ["Best settings for +40% FPS without losing quality", "Hidden mechanics every beginner misses", "$600 vs $1,500 gaming PC blind test"],
  },
];

const strengthOptions: { id: Strength; label: string }[] = [
  { id: "teach", label: "Teach clearly" },
  { id: "research", label: "Research & data" },
  { id: "b2b", label: "Business / B2B" },
  { id: "review", label: "Review & compare" },
  { id: "create", label: "Visuals / editing" },
  { id: "entertain", label: "Story / entertain" },
];

export default function NicheFinderQuiz() {
  const [selectedStrengths, setSelectedStrengths] = useState<Strength[]>(["teach", "research"]);
  const [format, setFormat] = useState<Format>("mixed");
  const [cameraPref, setCameraPref] = useState<CameraPref>("any");
  const [sortBy, setSortBy] = useState<"match" | "rpm">("match");
  const [hasRun, setHasRun] = useState(true);

  const { limitReachedTool, closeLimitModal } = useUsage();

  const toggleStrength = (strength: Strength) => {
    setSelectedStrengths((current) =>
      current.includes(strength) ? current.filter((item) => item !== strength) : [...current, strength],
    );
  };

  const rankedNiches = useMemo(() => {
    if (!hasRun) return [];
    return NICHES.filter((n) => {
      if (cameraPref === "faceless") return n.facelessFriendly;
      if (cameraPref === "on-camera") return !n.facelessFriendly || n.strengths.includes("entertain") || n.strengths.includes("teach");
      return true;
    })
      .map((niche) => {
        const strengthHits = niche.strengths.filter((s) => selectedStrengths.includes(s)).length;
        const formatBonus = niche.formats.includes(format) ? 2 : 0;
        const cameraBonus =
          cameraPref === "on-camera" && !niche.facelessFriendly ? 2 : 0;
        const matchScore = strengthHits * 3 + formatBonus + cameraBonus + (niche.competition === "Low" ? 1 : 0);
        return { niche, matchScore };
      })
      .sort((a, b) =>
        sortBy === "rpm"
          ? b.niche.estRpmMid - a.niche.estRpmMid
          : b.matchScore - a.matchScore || b.niche.estRpmMid - a.niche.estRpmMid,
      )
      .slice(0, 6);
  }, [selectedStrengths, format, cameraPref, sortBy, hasRun]);

  const summary = rankedNiches
    .map(
      ({ niche }, i) =>
        `${i + 1}. ${niche.name} | US CPM: ${niche.usCpmRange} | Est. RPM: ~$${niche.estRpmMid} | Sponsor CPV: ${niche.sponsorCpv} | Competition: ${niche.competition}\n   Lever: ${niche.primaryMoneyLever}\n   Starter Ideas: ${niche.starterIdeas.join("; ")}`,
    )
    .join("\n\n");

  return (
    <ToolPageLayout
      title="2027 YouTube Niche Finder & High-CPM Profitability Explorer"
      slug="youtube-niche-finder-quiz"
      description="Score 24 profitable 2027 YouTube niches by US CPM, realistic RPM, sponsorship CPV, faceless viability, and competition level."
    >
      <div className="space-y-8">
        <UsageBanner toolSlug="youtube-niche-finder-quiz" />
        <LimitReachedModal isOpen={!!limitReachedTool} onClose={closeLimitModal} toolSlug={limitReachedTool} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="mb-3 text-base font-black text-slate-900 font-outfit">
              1. Pick your strongest creator skills
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {strengthOptions.map((strength) => {
                const selected = selectedStrengths.includes(strength.id);
                return (
                  <button
                    key={strength.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleStrength(strength.id)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                      selected
                        ? "border-purple-600 bg-purple-50 text-purple-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {strength.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Preferred Format
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as Format)}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-purple-500 focus:outline-none"
              >
                <option value="mixed">Long-Form + Shorts Mix</option>
                <option value="long-form">Long-Form (8+ Min Mid-Rolls)</option>
                <option value="shorts">YouTube Shorts Focus</option>
              </select>
            </label>

            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Camera Style
              <select
                value={cameraPref}
                onChange={(e) => setCameraPref(e.target.value as CameraPref)}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-purple-500 focus:outline-none"
              >
                <option value="any">Any (On-Camera or Faceless)</option>
                <option value="faceless">Faceless / Screen-Record Only</option>
                <option value="on-camera">On-Camera Personal Brand</option>
              </select>
            </label>

            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Rank Results By
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "match" | "rpm")}
                className="mt-1.5 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-purple-500 focus:outline-none"
              >
                <option value="match">Best Skill &amp; Competition Match</option>
                <option value="rpm">Highest Estimated RPM ($)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setHasRun(true)} disabled={selectedStrengths.length === 0}>
              <FaMagic className="mr-2" />
              Score 24 Profitable Niches
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSelectedStrengths(["teach", "research"]);
                setFormat("mixed");
                setCameraPref("any");
                setSortBy("match");
              }}
            >
              <FaRedo className="mr-2" />
              Reset Filters
            </Button>
            <span className="text-xs text-slate-500 ml-auto inline-flex items-center gap-1">
              <FaFilter className="w-3 h-3" /> Showing top {rankedNiches.length} of {NICHES.length} 2027 verticals
            </span>
          </div>
        </div>

        {rankedNiches.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-black text-slate-900 font-outfit">
                <FaCompass className="text-purple-600" /> Top Matched 2027 Niches
              </h2>
              <CopyButton text={summary} variant="button" label="Copy Niche Shortlist" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rankedNiches.map(({ niche }, index) => (
                <div
                  key={niche.name}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-purple-300 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        #{index + 1} · {niche.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {niche.facelessFriendly && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                            Faceless OK
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            niche.competition === "Low"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : niche.competition === "Medium"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {niche.competition} Comp
                        </span>
                      </div>
                    </div>

                    <h3 className="text-lg font-black text-slate-900 font-outfit leading-snug">
                      {niche.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{niche.description}</p>

                    {/* Economics Strip */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2 text-center">
                        <div className="text-[10px] font-bold uppercase text-emerald-700">US CPM</div>
                        <div className="text-xs font-black text-emerald-900">{niche.usCpmRange}</div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2 text-center">
                        <div className="text-[10px] font-bold uppercase text-slate-500">Est. RPM</div>
                        <div className="text-xs font-black text-slate-900">~${niche.estRpmMid.toFixed(1)}</div>
                      </div>
                      <div className="rounded-xl bg-purple-50/60 border border-purple-100 p-2 text-center">
                        <div className="text-[10px] font-bold uppercase text-purple-700">Sponsor CPV</div>
                        <div className="text-xs font-black text-purple-900">{niche.sponsorCpv}</div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                      <strong className="text-slate-900">Primary Revenue Lever:</strong> {niche.primaryMoneyLever}
                    </div>

                    <ul className="space-y-1 text-xs text-slate-700">
                      {niche.starterIdeas.map((idea) => (
                        <li key={idea}>• {idea}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs font-bold">
                    <Link
                      href={`/tools/youtube-video-ideas-generator?topic=${encodeURIComponent(niche.name)}`}
                      className="text-purple-700 hover:underline inline-flex items-center gap-1"
                    >
                      Generate 10 Video Ideas <FaArrowRight className="w-2.5 h-2.5" />
                    </Link>
                    <Link
                      href={`/tools/youtube-earnings-calculator?rpm=${niche.estRpmMid}`}
                      className="text-emerald-700 hover:underline inline-flex items-center gap-1"
                    >
                      <FaDollarSign className="w-2.5 h-2.5" /> Model ${niche.estRpmMid.toFixed(1)} RPM
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
