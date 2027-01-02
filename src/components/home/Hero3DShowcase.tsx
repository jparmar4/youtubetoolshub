"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toolMeta } from "@/config/tool-meta";
import { COUNTRY_COUNT } from "@/lib/country-count";
import {
  FaChartLine,
  FaBolt,
  FaCheckCircle,
  FaGlobeAmericas,
  FaMagic,
  FaPlay,
  FaArrowRight,
  FaShieldAlt,
  FaLayerGroup,
  FaEye,
  FaFire,
  FaSearch,
  FaSlidersH,
} from "react-icons/fa";

type CockpitTab = "revenue" | "thumbnail" | "serp";

const MARKET_PRESETS = [
  { code: "US", name: "United States", rpm: 14.8, peakCpm: 32.5, slug: "united-states" },
  { code: "CH", name: "Switzerland", rpm: 23.1, peakCpm: 38.4, slug: "switzerland" },
  { code: "AU", name: "Australia", rpm: 16.4, peakCpm: 31.2, slug: "australia" },
  { code: "UK", name: "United Kingdom", rpm: 13.2, peakCpm: 25.6, slug: "united-kingdom" },
  { code: "IN", name: "India", rpm: 1.65, peakCpm: 4.2, slug: "india" },
] as const;

const SERP_BENCHMARKS = [
  {
    keyword: "ai video editing workflow 2027",
    difficulty: 28,
    verdict: "Easy Win",
    smallShare: "60% <50K subs",
    medianViews: "48K",
    tone: "text-emerald-400 border-emerald-400/35 bg-emerald-500/15",
  },
  {
    keyword: "best budget mic for youtube",
    difficulty: 52,
    verdict: "Moderate",
    smallShare: "30% <50K subs",
    medianViews: "142K",
    tone: "text-sky-300 border-sky-400/35 bg-sky-500/15",
  },
  {
    keyword: "faceless youtube automation",
    difficulty: 78,
    verdict: "Competitive",
    smallShare: "20% <50K subs",
    medianViews: "310K",
    tone: "text-amber-300 border-amber-400/35 bg-amber-500/15",
  },
];

function formatUsdCompact(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${Math.round(n).toLocaleString()}`;
}

function formatViewsCompact(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}K`;
  return String(v);
}

export default function Hero3DShowcase() {
  const podsRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const nextTiltRef = useRef({ rotateX: 2.5, rotateY: 0 });

  const [activeTab, setActiveTab] = useState<CockpitTab>("revenue");

  // Interactive Tab 1: Live Revenue & Exit Simulator state
  const [monthlyViews, setMonthlyViews] = useState<number>(650_000);
  const [marketIdx, setMarketIdx] = useState<number>(0);

  // Interactive Tab 2: Live 1.5s Glance & Heatmap Demo state
  const [previewDarkFeed, setPreviewDarkFeed] = useState<boolean>(true);
  const [blurGlance, setBlurGlance] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);

  const market = MARKET_PRESETS[marketIdx];
  const monthlyAdSense = Math.round((monthlyViews / 1_000) * market.rpm);
  const annualAdSense = monthlyAdSense * 12;
  const scorpTaxSaved = annualAdSense > 75_000 ? Math.round((annualAdSense - 60_000) * 0.153 * 0.72) : 0;
  const channelExitValuation = monthlyAdSense * 28;

  const applyTilt = useCallback(() => {
    rafRef.current = null;
    const { rotateX, rotateY } = nextTiltRef.current;
    if (podsRef.current) {
      podsRef.current.style.transform = `translate3d(${(rotateY * -0.55).toFixed(2)}px, ${(rotateX * -0.45).toFixed(2)}px, 35px)`;
    }
    if (stageRef.current) {
      stageRef.current.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    }
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      nextTiltRef.current = {
        rotateX: Number((-y * 6 + 2).toFixed(2)),
        rotateY: Number((x * 7).toFixed(2)),
      };
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(applyTilt);
      }
    },
    [applyTilt],
  );

  const handleMouseLeave = useCallback(() => {
    nextTiltRef.current = { rotateX: 2.5, rotateY: 0 };
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(applyTilt);
    }
  }, [applyTilt]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      className="google-anno-skip relative max-w-6xl mx-auto mt-10 sm:mt-14 mb-6 px-1 sm:px-4 select-none"
      style={{ perspective: "1400px" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Ambient UHD 4K Backlight Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[2.5rem] bg-[radial-gradient(ellipse_at_center,rgba(147,51,234,0.2),rgba(217,70,239,0.12)_50%,transparent_75%)] opacity-90"
      />

      {/* Top 3D Floating Telemetry Pods */}
      <div
        ref={podsRef}
        className="hidden md:grid grid-cols-3 gap-4 max-w-4xl mx-auto mb-4 relative z-20"
        style={{
          transform: "translate3d(0px, -1.5px, 35px)",
          transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div className="flex items-center gap-3 bg-white/95 border border-purple-200/90 rounded-2xl px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(124,58,237,0.22),inset_0_1px_0_0_#fff]">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white flex items-center justify-center shadow-md shadow-purple-500/30 shrink-0">
            <FaMagic className="w-4 h-4" />
          </div>
          <div className="text-left min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700 truncate">
              AI Packaging Score
            </div>
            <div className="text-xs font-black text-slate-900 truncate">
              98.4 / 100 CTR Benchmark
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-white/95 border border-emerald-200/90 rounded-2xl px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(16,185,129,0.2),inset_0_1px_0_0_#fff]">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/30 shrink-0">
            <FaGlobeAmericas className="w-4 h-4" />
          </div>
          <div className="text-left min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 truncate">
              Tier-1 AdSense RPM
            </div>
            <div className="text-xs font-black text-slate-900 truncate tabular-figures">
              $14.80 US • $23.10 CH
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-white/95 border border-sky-200/90 rounded-2xl px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(14,165,233,0.2),inset_0_1px_0_0_#fff]">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-500/30 shrink-0">
            <FaShieldAlt className="w-4 h-4" />
          </div>
          <div className="text-left min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 truncate">
              Privacy-First Studio
            </div>
            <div className="text-xs font-black text-slate-900 truncate">
              No Extension • No Login
            </div>
          </div>
        </div>
      </div>

      {/* Main 3D Tilt Stage */}
      <div
        ref={stageRef}
        className="relative rounded-[2rem] bg-gradient-to-b from-slate-800 via-slate-950 to-slate-950 p-1.5 sm:p-2.5 shadow-[0_32px_70px_-15px_rgba(15,23,42,0.55),0_8px_0_0_#0f172a,0_0_0_1px_rgba(255,255,255,0.14)]"
        style={{
          transform: "rotateX(2.5deg) rotateY(0deg)",
          transformStyle: "preserve-3d",
          transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Top Specular Light Rim */}
        <div className="absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent via-purple-400 to-transparent" />

        {/* Inner UHD Studio Console */}
        <div className="rounded-[1.6rem] bg-slate-950/95 uhd-dark-grid border border-white/10 overflow-hidden">
          {/* Console Top Telemetry Chrome Bar + Live Interactive Studio Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 bg-slate-900/95 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <FaLayerGroup className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-extrabold text-slate-100 tracking-wide truncate">
                Live 4K Creator Command Studio
              </span>
            </div>

            {/* Interactive Mode Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Interactive creator studio demos"
              className="flex items-center gap-1 rounded-xl bg-slate-950/90 border border-white/10 p-1"
            >
              {(
                [
                  { id: "revenue", label: "Revenue Sim", icon: FaChartLine },
                  { id: "thumbnail", label: "CTR Glance", icon: FaEye },
                  { id: "serp", label: "SERP Pulse", icon: FaSearch },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`cursor-pointer inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                      active
                        ? "bg-purple-600 text-white shadow-sm shadow-purple-500/40"
                        : "text-slate-300 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <Icon className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">
                <FaCheckCircle className="w-2.5 h-2.5" />
                {toolMeta.length} Instant Tools
              </span>
            </div>
          </div>

          {/* TAB 1: LIVE INTERACTIVE REVENUE & CHANNEL EXIT SIMULATOR */}
          {activeTab === "revenue" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6 text-left">
              {/* Left Controls: Real-Time Slider + Country Switcher (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/80 border border-white/10 p-4 sm:p-5 flex flex-col justify-between shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <FaSlidersH className="w-3 h-3" />
                      Interactive Views Simulator
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/30 text-purple-200 text-[11px] font-black tabular-figures">
                      {formatViewsCompact(monthlyViews)} / mo
                    </span>
                  </div>

                  <div>
                    <label htmlFor="hero-views-slider" className="sr-only">
                      Monthly YouTube views
                    </label>
                    <input
                      id="hero-views-slider"
                      type="range"
                      min={25_000}
                      max={3_000_000}
                      step={25_000}
                      value={monthlyViews}
                      onChange={(e) => setMonthlyViews(Number(e.target.value))}
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mt-1 tabular-figures">
                      <span>25K views</span>
                      <span>1.5M views</span>
                      <span>3M views</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Audience Tier-1 Market ({COUNTRY_COUNT} Supported)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {MARKET_PRESETS.map((m, idx) => (
                        <button
                          key={m.code}
                          type="button"
                          onClick={() => setMarketIdx(idx)}
                          className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                            idx === marketIdx
                              ? "bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-xs"
                              : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {m.code} · ${m.rpm.toFixed(2)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-300 font-medium truncate">
                    {market.name} · Peak ${market.peakCpm.toFixed(2)} CPM
                  </span>
                  <Link
                    href={`/tools/youtube-earnings-calculator?country=${market.slug}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-xs font-bold text-emerald-300 hover:text-white transition-all whitespace-nowrap"
                  >
                    <FaBolt className="w-3 h-3" />
                    <span>Full Calculator</span>
                    <FaArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {/* Right Live Readouts: Monthly Pay + S-Corp Saved + Exit Value (7 cols) */}
              <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-slate-900 to-purple-950/50 border border-white/10 p-4 sm:p-5 flex flex-col justify-between shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <FaChartLine className="w-3.5 h-3.5" />
                      Real-Time Revenue, Tax &amp; Exit Telemetry
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-black whitespace-nowrap">
                      LIVE 2027 MODEL
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-4">
                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3 shadow-inner">
                      <div className="text-[11px] font-bold uppercase text-slate-300 truncate">
                        Est. Monthly AdSense
                      </div>
                      <div className="text-lg sm:text-xl font-black text-emerald-400 mt-0.5 tabular-figures">
                        {formatUsdCompact(monthlyAdSense)}
                      </div>
                      <div className="text-[11px] text-emerald-200 font-semibold truncate tabular-figures">
                        {formatUsdCompact(annualAdSense)} / year
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3 shadow-inner">
                      <div className="text-[11px] font-bold uppercase text-slate-300 truncate">
                        S-Corp Tax Saved
                      </div>
                      <div className="text-lg sm:text-xl font-black text-white mt-0.5 tabular-figures">
                        {scorpTaxSaved > 0 ? `${formatUsdCompact(scorpTaxSaved)}/yr` : "LLC Ideal"}
                      </div>
                      <div className="text-[11px] text-purple-200 font-semibold truncate">
                        15.3% SE Tax Shield
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3 shadow-inner">
                      <div className="text-[11px] font-bold uppercase text-slate-300 truncate">
                        Channel Exit Value
                      </div>
                      <div className="text-lg sm:text-xl font-black text-amber-300 mt-0.5 tabular-figures">
                        {formatUsdCompact(channelExitValuation)}
                      </div>
                      <div className="text-[11px] text-amber-200 font-semibold truncate">
                        28× Monthly Multiple
                      </div>
                    </div>
                  </div>

                  {/* Interactive Market RPM Comparison Matrix */}
                  <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-2">
                      <span>Same {formatViewsCompact(monthlyViews)} Views Across Markets</span>
                      <span className="text-emerald-400">Click country left to switch</span>
                    </div>
                    <div className="space-y-2">
                      {[
                        { code: "CH", label: "Switzerland", rev: Math.round((monthlyViews / 1000) * 23.1), pct: "100%", color: "from-purple-400 to-fuchsia-500" },
                        { code: "US", label: "United States", rev: Math.round((monthlyViews / 1000) * 14.8), pct: "64%", color: "from-emerald-400 to-teal-500" },
                        { code: "UK", label: "United Kingdom", rev: Math.round((monthlyViews / 1000) * 13.2), pct: "57%", color: "from-sky-400 to-indigo-500" },
                      ].map((row) => (
                        <div key={row.code} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] tabular-figures">
                            <span className="text-slate-200 font-semibold flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-mono font-black text-white">
                                {row.code}
                              </span>
                              <span>{row.label}</span>
                            </span>
                            <span className="text-white font-bold">{formatUsdCompact(row.rev)}/mo</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${row.color}`}
                              style={{ width: row.pct }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/tools/youtube-sponsorship-calculator"
                      className="text-slate-300 hover:text-white font-semibold underline decoration-purple-500/60 underline-offset-4"
                    >
                      Sponsor Rates
                    </Link>
                    <Link
                      href="/tools/youtube-llc-vs-s-corp-tax-savings-calculator"
                      className="text-slate-300 hover:text-white font-semibold underline decoration-emerald-500/60 underline-offset-4"
                    >
                      LLC vs S-Corp
                    </Link>
                    <Link
                      href="/tools/youtube-channel-valuation-calculator"
                      className="text-slate-300 hover:text-white font-semibold underline decoration-amber-500/60 underline-offset-4"
                    >
                      Exit Valuation
                    </Link>
                  </div>
                  <Link
                    href="/resources/youtube-cpm-rates"
                    className="text-emerald-300 hover:text-white font-bold inline-flex items-center gap-1"
                  >
                    All {COUNTRY_COUNT} Markets <FaArrowRight className="w-2.5 h-2.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LIVE 1.5s THUMBNAIL GLANCE & HEATMAP DEMO */}
          {activeTab === "thumbnail" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6 text-left">
              <div className="lg:col-span-7 rounded-2xl border border-white/10 p-4 sm:p-5 bg-slate-900/90 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-pink-300 flex items-center gap-1.5">
                    <FaEye className="w-3.5 h-3.5" />
                    Interactive 1.5s Mobile Glance &amp; Eye-Heatmap
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDarkFeed((v) => !v)}
                      className="cursor-pointer px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-slate-100"
                    >
                      {previewDarkFeed ? "YT Dark Feed" : "YT Light Feed"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlurGlance((v) => !v)}
                      className={`cursor-pointer px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                        blurGlance
                          ? "bg-purple-600 border-purple-400 text-white"
                          : "bg-white/10 border-white/15 text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {blurGlance ? "Glance Blur ON" : "1.5s Squint Test"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHeatmap((v) => !v)}
                      className={`cursor-pointer px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                        showHeatmap
                          ? "bg-rose-600 border-rose-400 text-white"
                          : "bg-white/10 border-white/15 text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      Heatmap
                    </button>
                  </div>
                </div>

                {/* Realistic Simulated YouTube Feed Card */}
                <div
                  className={`rounded-xl p-3 border transition-colors ${
                    previewDarkFeed
                      ? "bg-[#0f0f0f] border-white/10 text-white"
                      : "keep-light bg-white border-slate-200 text-slate-900"
                  }`}
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-gradient-to-tr from-indigo-950 via-purple-900 to-fuchsia-800 p-4 flex flex-col justify-between">
                    <div
                      className={`absolute inset-0 transition-all duration-300 ${
                        blurGlance ? "backdrop-blur-[5px] bg-black/15" : ""
                      }`}
                    />
                    {showHeatmap && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "radial-gradient(circle at 28% 52%, rgba(239,68,68,0.62) 0%, rgba(250,204,21,0.36) 24%, transparent 50%), radial-gradient(circle at 74% 46%, rgba(16,185,129,0.42) 0%, transparent 38%)",
                        }}
                      />
                    )}
                    <div className="relative z-10 flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-black/75 text-[11px] font-bold text-white">
                        16:9 MAXRES
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[11px] font-black">
                        CTR 9.4%
                      </span>
                    </div>
                    <div className={`relative z-10 my-auto flex items-center gap-3 transition-all ${blurGlance ? "blur-[2.5px]" : ""}`}>
                      <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
                        <FaPlay className="w-4 h-4 ml-0.5 text-pink-300" />
                      </div>
                      <div>
                        <div className="text-sm sm:text-base font-black text-white tracking-tight uppercase">
                          3 WORDS MAX · HIGH CONTRAST
                        </div>
                        <div className="text-[11px] text-purple-100 font-semibold">
                          Focal Subject Left · Safe Bottom-Right Timestamp Zone
                        </div>
                      </div>
                    </div>
                    <div className="relative z-10 flex justify-end">
                      <span className="px-1.5 py-0.5 rounded bg-black/85 text-[11px] font-mono font-bold text-white">
                        14:28
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-pink-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-snug line-clamp-2">
                        I Rebuilt My Packaging Workflow for 30 Days — Here&apos;s What Happened to CTR
                      </div>
                      <div className={`text-[11px] mt-0.5 ${previewDarkFeed ? "text-slate-400" : "text-slate-600"}`}>
                        Creator Lab · 214K views · 2 days ago
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-slate-900 to-purple-950/50 border border-white/10 p-4 sm:p-5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-purple-300">
                    Packaging Diagnostic Suite
                  </div>
                  {[
                    { title: "Thumbnail A/B Blind Test Studio", desc: "Upload 3 variants, run a 1.5s blind flash test & export 2× PNG comparison.", href: "/tools/youtube-thumbnail-comparator", tag: "NEW" },
                    { title: "AI Thumbnail Vision Critique", desc: "Get objective contrast, face clarity, mobile legibility & heatmap scores.", href: "/tools/thumbnail-critique", tag: "AI" },
                    { title: "YouTube Feed & Search Previewer", desc: "Test Dark/Light Home Feed, 168px Mobile, and Search Description snippet.", href: "/tools/youtube-thumbnail-feed-previewer", tag: "FREE" },
                  ].map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 hover:border-purple-400/50 p-3 transition-all group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white group-hover:text-purple-200">
                          {item.title}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/25 border border-purple-400/40 text-[10px] font-black text-purple-200">
                          {item.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{item.desc}</p>
                    </Link>
                  ))}
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex justify-end">
                  <Link
                    href="/tools/youtube-thumbnail-comparator"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-pink-500/25 hover:bg-pink-500/35 border border-pink-400/35 text-xs font-bold text-pink-200 hover:text-white transition-all"
                  >
                    <span>Launch A/B Blind Test Studio</span>
                    <FaArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LIVE SERP OPPORTUNITY PULSE */}
          {activeTab === "serp" && (
            <div className="p-4 sm:p-6 text-left space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <FaFire className="w-3.5 h-3.5 text-amber-400" />
                  Live Keyword Difficulty &amp; Small-Channel Openings
                </span>
                <Link
                  href="/tools/youtube-keyword-difficulty-checker"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-200 hover:text-white transition-all"
                >
                  <span>Analyze Any Keyword Live</span>
                  <FaArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {SERP_BENCHMARKS.map((row) => (
                  <Link
                    key={row.keyword}
                    href={`/tools/youtube-keyword-difficulty-checker?q=${encodeURIComponent(row.keyword)}`}
                    className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 hover:border-purple-400/45 p-4 flex flex-col justify-between gap-3 transition-all group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-black text-white group-hover:text-purple-200 leading-snug">
                        &ldquo;{row.keyword}&rdquo;
                      </span>
                      <span className={`shrink-0 px-2 py-0.5 rounded-lg border text-xs font-black tabular-figures ${row.tone}`}>
                        {row.difficulty}/100
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-300 pt-2 border-t border-white/10">
                      <span className="font-semibold">{row.smallShare}</span>
                      <span className="font-bold text-white tabular-figures">{row.medianViews} med views</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
