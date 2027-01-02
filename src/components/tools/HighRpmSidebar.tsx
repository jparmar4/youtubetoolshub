import Link from "next/link";
import { FaArrowRight, FaChartBar, FaDollarSign, FaLayerGroup } from "react-icons/fa";
import AdSlot from "@/components/ads/AdSlot";
import { AdSectionIgnore } from "@/components/ads/AdSectionTarget";
import SidebarToolFinder from "@/components/tools/SidebarToolFinder";
import { AD_SLOTS } from "@/lib/adsense";
import { countryCPMData } from "@/lib/cpm-data";
import { tools, type ToolCategoryId } from "@/config/tools";

interface HighRpmToolLink {
  slug: string;
  href: string;
  name: string;
  note: string;
  badge: string;
}

interface WorkflowStep {
  slug: string;
  step: string;
  label: string;
  href: string;
}

const WORKFLOW_TITLES_BY_CATEGORY: Record<ToolCategoryId, string> = {
  "thumbnail-media": "Thumbnail & CTR Workflow",
  "seo-metadata": "Video SEO Packaging Flow",
  "channel-growth": "Channel Growth & Retention Flow",
  "analytics-earnings": "Monetization & Tax Pipeline",
  utilities: "Creator Repurposing Workflow",
};

const WORKFLOWS_BY_CATEGORY: Record<ToolCategoryId, WorkflowStep[]> = {
  "thumbnail-media": [
    {
      slug: "youtube-thumbnail-downloader",
      step: "1",
      label: "Analyze Competitor Thumbs",
      href: "/tools/youtube-thumbnail-downloader",
    },
    {
      slug: "youtube-ai-thumbnail-generator",
      step: "2",
      label: "Generate + Canvas Overlay",
      href: "/tools/youtube-ai-thumbnail-generator",
    },
    {
      slug: "youtube-thumbnail-comparator",
      step: "3",
      label: "Blind A/B Feed Glance Test",
      href: "/tools/youtube-thumbnail-comparator",
    },
    {
      slug: "thumbnail-critique",
      step: "4",
      label: "Score Readability & CTR",
      href: "/tools/thumbnail-critique",
    },
  ],
  "seo-metadata": [
    {
      slug: "youtube-keyword-difficulty-checker",
      step: "1",
      label: "Check Live SERP Difficulty",
      href: "/tools/youtube-keyword-difficulty-checker",
    },
    {
      slug: "youtube-tag-generator",
      step: "2",
      label: "Build 500-Char Video Tags",
      href: "/tools/youtube-tag-generator",
    },
    {
      slug: "youtube-title-generator",
      step: "3",
      label: "Draft High-CTR Video Titles",
      href: "/tools/youtube-title-generator",
    },
    {
      slug: "youtube-script-pacing-analyzer",
      step: "4",
      label: "Audit Script Retention Pacing",
      href: "/tools/youtube-script-pacing-analyzer",
    },
  ],
  "channel-growth": [
    {
      slug: "youtube-niche-outlier-explorer",
      step: "1",
      label: "Explore Niche Viral Outliers",
      href: "/tools/youtube-niche-outlier-explorer",
    },
    {
      slug: "channel-outlier-scanner",
      step: "2",
      label: "Scan @Handle Viral Outliers",
      href: "/tools/channel-outlier-scanner",
    },
    {
      slug: "hook-auditor",
      step: "3",
      label: "Audit 30s Opening Hook",
      href: "/tools/hook-auditor",
    },
    {
      slug: "shorts-series-planner",
      step: "4",
      label: "Plan Shorts Watch Series",
      href: "/tools/shorts-series-planner",
    },
  ],
  "analytics-earnings": [
    {
      slug: "youtube-earnings-calculator",
      step: "1",
      label: "Estimate AdSense RPM",
      href: "/tools/youtube-earnings-calculator",
    },
    {
      slug: "youtube-monetization-checker",
      step: "2",
      label: "Check YPP Monetization Signals",
      href: "/tools/youtube-monetization-checker",
    },
    {
      slug: "youtube-llc-vs-s-corp-tax-savings-calculator",
      step: "3",
      label: "Compare LLC vs. S-Corp Tax",
      href: "/tools/youtube-llc-vs-s-corp-tax-savings-calculator",
    },
    {
      slug: "youtube-sponsorship-calculator",
      step: "4",
      label: "Price Brand Sponsorships",
      href: "/tools/youtube-sponsorship-calculator",
    },
  ],
  utilities: [
    {
      slug: "youtube-transcript-downloader",
      step: "1",
      label: "Extract Full Transcript",
      href: "/tools/youtube-transcript-downloader",
    },
    {
      slug: "youtube-repurposer",
      step: "2",
      label: "Repurpose Across 5 Platforms",
      href: "/tools/youtube-repurposer",
    },
    {
      slug: "youtube-loudness-checker",
      step: "3",
      label: "Master to -14 LUFS WAV",
      href: "/tools/youtube-loudness-checker",
    },
    {
      slug: "youtube-timestamp-generator",
      step: "4",
      label: "Build Google Key Chapters",
      href: "/tools/youtube-timestamp-generator",
    },
  ],
};

const HIGH_RPM_TOOLS: HighRpmToolLink[] = [
  {
    slug: "youtube-earnings-calculator",
    href: "/tools/youtube-earnings-calculator",
    name: "YouTube Earnings & RPM Calculator",
    note: `${countryCPMData.length}-country AdSense CPM projections`,
    badge: "CPM",
  },
  {
    slug: "youtube-llc-vs-s-corp-tax-savings-calculator",
    href: "/tools/youtube-llc-vs-s-corp-tax-savings-calculator",
    name: "LLC vs. S-Corp Tax Savings",
    note: "Model 15.3% SE tax savings by state",
    badge: "TAX",
  },
  {
    slug: "youtube-sponsorship-calculator",
    href: "/tools/youtube-sponsorship-calculator",
    name: "Sponsorship Rate Calculator",
    note: "Price Tier-1 brand deals & media kits",
    badge: "B2B",
  },
  {
    slug: "youtube-channel-valuation-calculator",
    href: "/tools/youtube-channel-valuation-calculator",
    name: "Channel Valuation Estimator",
    note: "24x–45x monthly net profit multiples",
    badge: "EXIT",
  },
  {
    slug: "youtube-tax-deduction-calculator",
    href: "/tools/youtube-tax-deduction-calculator",
    name: "Creator Tax & Write-Off Planner",
    note: "US, UK, CA & AU studio deductions",
    badge: "IRS",
  },
];

export default function HighRpmSidebar({
  currentSlug,
  stateTaxHref,
  stateTaxLabel,
}: {
  currentSlug?: string;
  stateTaxHref?: string;
  stateTaxLabel?: string;
}) {
  const visibleLinks = HIGH_RPM_TOOLS.filter((item) => item.slug !== currentSlug).slice(
    0,
    4,
  );
  const activeTool = currentSlug ? tools.find((t) => t.slug === currentSlug) : undefined;
  const activeCategory: ToolCategoryId = activeTool?.primaryCategory ?? "analytics-earnings";
  const workflowSteps = WORKFLOWS_BY_CATEGORY[activeCategory];
  const workflowHeading = WORKFLOW_TITLES_BY_CATEGORY[activeCategory];
  const finderTools = tools.map((t) => ({
    slug: t.slug,
    name: t.name,
    shortDescription: t.shortDescription,
  }));

  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
      {/* Dedicated Sticky Sidebar AdSense Container (reserved min-h-[280px], supports 300x600/responsive).
          Use lazy=true so desktop above-the-fold still fills via IntersectionObserver while mobile (<1024px)
          stops firing wasted off-screen requests 3,000px below the fold (protects Viewability, RPM & INP). */}
      <AdSlot
        slot={AD_SLOTS.STICKY_SIDEBAR}
        preset="sidebar"
        format="auto"
        lazy={true}
        className="w-full mt-0"
      />

      <AdSectionIgnore>
        <div className="mb-6">
          <SidebarToolFinder tools={finderTools} currentSlug={currentSlug} />
        </div>

        <div className="card-3d rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FaDollarSign className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                  Creator Finance Suite
                </span>
                <h2 className="text-base font-black text-slate-900 font-outfit leading-tight">
                  Creator Revenue Tools
                </h2>
              </div>
            </div>
          </div>

          <ul className="space-y-2.5">
            {visibleLinks.map((item) => (
              <li key={item.slug}>
                <Link
                  href={item.href}
                  className="group flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-emerald-400 hover:shadow-xs transition-all"
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                      {item.name}
                    </span>
                    <span className="block text-xs text-slate-600 truncate">
                      {item.note}
                    </span>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black">
                    {item.badge}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="pt-2 border-t border-slate-200/80 space-y-2">
            {stateTaxHref && stateTaxLabel && (
              <Link
                href={stateTaxHref}
                className="flex items-center justify-between gap-2 text-xs font-bold text-blue-700 hover:underline"
              >
                <span>{stateTaxLabel}</span>
                <FaArrowRight className="w-3 h-3 shrink-0" />
              </Link>
            )}
            <Link
              href="/research/youtube-cpm-rpm-report-2026"
              className="flex items-center justify-between gap-2 text-xs font-bold text-purple-700 hover:underline"
            >
              <span className="inline-flex items-center gap-1.5">
                <FaChartBar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>2027 CPM &amp; RPM Benchmark Report</span>
              </span>
              <FaArrowRight className="w-3 h-3 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Compact Cross-Tool Workflow Card to lift pages/session */}
        <div className="card-3d rounded-3xl p-5 space-y-3 mt-6">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <FaLayerGroup className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 block">
                Next-Step Pipeline
              </span>
              <h2 className="text-sm font-black text-slate-900 font-outfit leading-tight">
                {workflowHeading}
              </h2>
            </div>
          </div>

          <ol className="space-y-2">
            {workflowSteps.map((item) => {
              const isCurrent = item.slug === currentSlug;
              return (
                <li key={item.slug}>
                  <Link
                    href={item.href}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                      isCurrent
                        ? "border-indigo-300 bg-indigo-50/80 text-indigo-900"
                        : "border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-white hover:border-indigo-300 hover:text-indigo-700"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {item.step}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <FaArrowRight className="w-2.5 h-2.5 shrink-0 opacity-70" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </AdSectionIgnore>
    </aside>
  );
}
