"use client";

import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { parseCalculatorInput } from "@/lib/calculator-input";
import {
  FaYoutube,
  FaChartLine,
  FaClock,
  FaUserPlus,
  FaBalanceScale,
  FaLightbulb,
  FaCheckCircle,
  FaCopy,
} from "react-icons/fa";

interface NicheBenchmark {
  name: string;
  longFormRpm: number;
  shortsRpm: number;
}

const NICHES: Record<string, NicheBenchmark> = {
  finance: { name: "Personal Finance & Investing", longFormRpm: 12.5, shortsRpm: 0.065 },
  tech: { name: "Tech & Software", longFormRpm: 7.8, shortsRpm: 0.055 },
  business: { name: "Business, Career & SaaS", longFormRpm: 9.2, shortsRpm: 0.06 },
  education: { name: "Education & How-To", longFormRpm: 5.4, shortsRpm: 0.05 },
  fitness: { name: "Fitness & Health", longFormRpm: 4.8, shortsRpm: 0.045 },
  gaming: { name: "Gaming & Streaming", longFormRpm: 2.9, shortsRpm: 0.035 },
  entertainment: { name: "Comedy & Entertainment", longFormRpm: 3.2, shortsRpm: 0.04 },
  lifestyle: { name: "Lifestyle & Vlogs", longFormRpm: 3.8, shortsRpm: 0.04 },
};

export default function ShortsVsLongformCalculator() {
  const [niche, setNiche] = useState<string>("tech");
  const [longViewsInput, setLongViewsInput] = useState<string>("50000");
  const [videoLengthMins, setVideoLengthMins] = useState<number>(10);
  const [retentionPercent, setRetentionPercent] = useState<number>(45);

  const [shortsCount, setShortsCount] = useState<number>(3);
  const [shortsViewsInput, setShortsViewsInput] = useState<string>("80000");
  const [longEditHours, setLongEditHours] = useState<number>(12);
  const [shortEditHoursEach, setShortEditHoursEach] = useState<number>(1.5);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  const activeNiche = NICHES[niche] || NICHES.tech;

  const calculations = useMemo(() => {
    const longViews = parseCalculatorInput(longViewsInput);
    const shortViewsPerClip = parseCalculatorInput(shortsViewsInput);
    if (
      !Number.isFinite(longViews) ||
      !Number.isFinite(shortViewsPerClip) ||
      longViews < 0 ||
      shortViewsPerClip < 0 ||
      !Number.isFinite(videoLengthMins) ||
      !Number.isFinite(retentionPercent) ||
      !Number.isFinite(shortsCount)
    ) {
      return null;
    }

    const totalShortViews = shortViewsPerClip * shortsCount;

    if (longViews <= 0 && totalShortViews <= 0) return null;

    // Long-Form Calculations
    const longRevenue = +((longViews / 1000) * activeNiche.longFormRpm).toFixed(2);
    const longAvgWatchSecs = (videoLengthMins * 60) * (retentionPercent / 100);
    const longWatchHours = Math.round((longViews * longAvgWatchSecs) / 3600);
    const longSubscribers = Math.round(longViews * 0.0035); // 0.35% sub rate

    // Shorts Calculations (40s average, 80% retention)
    const shortsRevenue = +((totalShortViews / 1000) * activeNiche.shortsRpm).toFixed(2);
    const shortsAvgWatchSecs = 40 * 0.8;
    const shortsWatchHours = Math.round((totalShortViews * shortsAvgWatchSecs) / 3600);
    const shortsSubscribers = Math.round(totalShortViews * 0.0014); // 0.14% sub rate

    // Combined Totals (YouTube Policy: ONLY Long-Form watch hours count toward the 4,000h YPP threshold;
    // Shorts qualify via the separate 10M Shorts views / 90 days path!)
    const totalRevenue = +(longRevenue + shortsRevenue).toFixed(2);
    const revenueMultiple = shortsRevenue > 0 ? (longRevenue / shortsRevenue).toFixed(1) : "N/A";
    const totalSubscribers = longSubscribers + shortsSubscribers;
    const totalShortEditHours = Math.max(0.5, shortsCount * shortEditHoursEach);
    const longHourlyWage = longEditHours > 0 ? +(longRevenue / longEditHours).toFixed(2) : 0;
    const shortHourlyWage = totalShortEditHours > 0 ? +(shortsRevenue / totalShortEditHours).toFixed(2) : 0;
    const shortsYppPct = Math.min(100, +((totalShortViews / 10_000_000) * 100).toFixed(2));
    const shortsNeededToMatchLong = activeNiche.shortsRpm > 0
      ? Math.round((longRevenue / activeNiche.shortsRpm) * 1000)
      : 0;

    return {
      longViews,
      totalShortViews,
      longRevenue,
      shortsRevenue,
      totalRevenue,
      revenueMultiple,
      longWatchHours,
      shortsWatchHours,
      longSubscribers,
      shortsSubscribers,
      totalSubscribers,
      longHourlyWage,
      shortHourlyWage,
      totalShortEditHours,
      shortsYppPct,
      shortsNeededToMatchLong,
    };
  }, [longViewsInput, videoLengthMins, retentionPercent, shortsCount, shortsViewsInput, longEditHours, shortEditHoursEach, activeNiche]);

  const handleCopySummary = async () => {
    if (!calculations) return;
    setCopyError("");
    const summary = `📊 YouTube Strategy Splitter (${activeNiche.name}):
- Long-Form (${calculations.longViews.toLocaleString()} views): $${calculations.longRevenue.toLocaleString()} AdSense | ${calculations.longWatchHours.toLocaleString()} Watch Hrs | +${calculations.longSubscribers.toLocaleString()} Subs
- Repurposed Shorts (${calculations.totalShortViews.toLocaleString()} views): $${calculations.shortsRevenue.toLocaleString()} AdSense | ${calculations.shortsWatchHours.toLocaleString()} Watch Hrs | +${calculations.shortsSubscribers.toLocaleString()} Subs
- Total Combined: $${calculations.totalRevenue.toLocaleString()} & +${calculations.totalSubscribers.toLocaleString()} New Subscribers
Generated on youtubetoolshub.com`;

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setCopyError("Could not copy summary. Select and copy the metrics above manually.");
    }
  };

  return (
    <ToolPageLayout
      title="YouTube Shorts vs. Long-Form Revenue Splitter & Strategy Calculator"
      slug="youtube-shorts-vs-long-form-calculator"
      description="Compare projected AdSense earnings, watch hours, and subscriber velocity between long-form videos and repurposed Shorts for any niche."
    >
      <form
        toolname="estimate_shorts_vs_longform"
        tooldescription="Compare projected revenue and subscriber reach between long-form videos and Shorts"
        className="space-y-8"
        onSubmit={(e) => e.preventDefault()}
      >
        {/* Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          {/* Column 1: Long-Form Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <span className="p-2 rounded-lg bg-red-100 text-red-600">
                <FaYoutube className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900">Long-Form Video Parameters</h3>
                <p className="text-xs text-slate-500">Full 16:9 hero video performance</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Target Niche & RPM Benchmark
              </label>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-medium focus:ring-2 focus:ring-purple-500 outline-none"
              >
                {Object.entries(NICHES).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.name} (Long RPM: ${val.longFormRpm} | Shorts: ${val.shortsRpm})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Expected Long-Form Views
              </label>
              <Input
                value={longViewsInput}
                onChange={(e) => setLongViewsInput(e.target.value)}
                placeholder="e.g. 50000 or 50k"
                className="font-semibold text-slate-900"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Length (Mins)
                </label>
                <input
                  type="number"
                  min="2"
                  max="60"
                  value={videoLengthMins}
                  onChange={(e) => setVideoLengthMins(Math.max(1, Number(e.target.value) || 10))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Prod/Edit (Hrs)
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={longEditHours}
                  onChange={(e) => setLongEditHours(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Retention ({retentionPercent}%)
                </label>
                <input
                  type="range"
                  min="20"
                  max="80"
                  value={retentionPercent}
                  onChange={(e) => setRetentionPercent(Number(e.target.value))}
                  className="w-full accent-purple-600 mt-2"
                />
              </div>
            </div>
          </div>

          {/* Column 2: Repurposed Shorts Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <span className="p-2 rounded-lg bg-purple-100 text-purple-600">
                <FaChartLine className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900">Repurposed Shorts Funnel</h3>
                <p className="text-xs text-slate-500">Vertical clips cut from the same topic</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Shorts Count
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={shortsCount}
                  onChange={(e) => setShortsCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Views / Short
                </label>
                <Input
                  value={shortsViewsInput}
                  onChange={(e) => setShortsViewsInput(e.target.value)}
                  placeholder="80k"
                  className="font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Edit Hrs / Short
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="20"
                  value={shortEditHoursEach}
                  onChange={(e) => setShortEditHoursEach(Math.max(0.5, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <FaLightbulb className="text-purple-600 shrink-0" />
                Shorts Algorithm Multiplier
              </p>
              <p>
                {shortsCount} Shorts totaling {(calculations?.totalShortViews || 0).toLocaleString()} projected views
                will serve as high-velocity top-of-funnel discovery for your long-form video.
              </p>
            </div>
          </div>
        </div>

        {/* Results Showcase */}
        {!calculations && (
          <p role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            Enter valid non-negative numbers (such as 50000 or 50k) with at least one positive view count to compare Shorts and Long-Form results.
          </p>
        )}
        {calculations && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Revenue Comparison */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FaBalanceScale className="w-3.5 h-3.5" /> Total AdSense
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/80 text-emerald-800">
                    {calculations.revenueMultiple === "N/A"
                      ? "Long-Form Only"
                      : `${calculations.revenueMultiple}x Ratio`}
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-slate-900 mb-1">
                  ${calculations.totalRevenue.toLocaleString()}
                </div>
                <div className="text-xs text-slate-600 space-y-1 mt-3 pt-3 border-t border-emerald-200/60">
                  <div className="flex justify-between">
                    <span>Long-Form:</span>
                    <span className="font-bold text-slate-800">${calculations.longRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{shortsCount} Shorts:</span>
                    <span className="font-bold text-slate-800">${calculations.shortsRevenue.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Card 2: YPP Eligible Watch Hours (Long-Form ONLY per YouTube Policy) */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-sky-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FaClock className="w-3.5 h-3.5" /> YPP Watch Hours
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-200/80 text-sky-800">
                    Long-Form Only
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-slate-900 mb-1 tabular-figures">
                  {calculations.longWatchHours.toLocaleString()} hrs
                </div>
                <div className="text-xs text-slate-600 space-y-1 mt-3 pt-3 border-t border-sky-200/60">
                  <div className="flex justify-between">
                    <span>Counts to 4K YPP:</span>
                    <span className="font-bold text-emerald-700">{calculations.longWatchHours.toLocaleString()} hrs</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shorts YPP (10M/90d):</span>
                    <span className="font-bold text-slate-800">{calculations.shortsYppPct}%</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Effective Hourly Wage ($/hr) + Subscribers */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-purple-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FaUserPlus className="w-3.5 h-3.5" /> Effective Hourly Wage
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-200/80 text-purple-800">
                    +{calculations.totalSubscribers.toLocaleString()} subs
                  </span>
                </div>
                <div className="text-3xl font-extrabold text-slate-900 mb-1 tabular-figures">
                  ${calculations.longHourlyWage.toLocaleString()}/hr
                </div>
                <div className="text-xs text-slate-600 space-y-1 mt-3 pt-3 border-t border-purple-200/60">
                  <div className="flex justify-between">
                    <span>Long-Form ({longEditHours}h):</span>
                    <span className="font-bold text-slate-800">${calculations.longHourlyWage}/hr</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shorts ({calculations.totalShortEditHours}h):</span>
                    <span className="font-bold text-slate-800">${calculations.shortHourlyWage}/hr</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm">
                <span className="text-purple-300 font-bold uppercase tracking-wider block text-[11px]">
                  Equivalence Benchmark ({activeNiche.name})
                </span>
                It takes{" "}
                <strong className="text-emerald-300 tabular-figures">
                  ~{calculations.shortsNeededToMatchLong.toLocaleString()} Shorts views
                </strong>{" "}
                to earn the same AdSense payout as{" "}
                <strong className="tabular-figures">{calculations.longViews.toLocaleString()}</strong> Long-Form views.
              </div>
              <ShareResultCardButton
                badgeText="Shorts vs Long-Form ROI"
                headline={`Long-Form $${calculations.longHourlyWage}/hr vs Shorts $${calculations.shortHourlyWage}/hr`}
                subtitle={`${activeNiche.name} · ${calculations.longWatchHours.toLocaleString()} YPP watch hours`}
                accent="purple"
                filename="shorts-vs-longform-roi.png"
                buttonLabel="Share ROI PNG"
                metrics={[
                  { label: "Long-Form AdSense", value: `$${calculations.longRevenue.toLocaleString()}` },
                  { label: "Shorts AdSense", value: `$${calculations.shortsRevenue.toLocaleString()}` },
                  { label: "Est. Subscribers", value: `+${calculations.totalSubscribers.toLocaleString()}` },
                ]}
              />
            </div>

            {/* Strategy Roadmap Capsule */}
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <FaCheckCircle className="text-emerald-500" />
                  Recommended 2027 Hybrid Publishing Strategy
                </h4>
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold hover:bg-purple-100 transition-colors self-start sm:self-auto"
                >
                  <FaCopy className="w-3 h-3" />
                  {copied ? "Copied Summary!" : "Copy Strategy Report"}
                </button>
              </div>
              {copyError && (
                <p role="alert" className="text-xs font-medium text-amber-700">
                  {copyError}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs text-slate-600">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="font-bold text-slate-800 block mb-1">Day 0: Long-Form Launch</span>
                  Publish the 10-minute long-form hero video first to capitalize on subscriber browse notification velocity.
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="font-bold text-slate-800 block mb-1">Day 2: Short #1 Hook</span>
                  Release Short #1 linking directly to the full video via YouTube Studio&apos;s &quot;Related video&quot; feature.
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="font-bold text-slate-800 block mb-1">Day 5: Short #2 & #3</span>
                  Extract key counter-intuitive moments to trigger feed recommendations and reactivate browse traffic.
                </div>
              </div>
            </div>
          </div>
        )}
      </form>
    </ToolPageLayout>
  );
}
