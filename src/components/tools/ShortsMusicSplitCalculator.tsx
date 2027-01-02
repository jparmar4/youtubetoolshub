"use client";

import { useState, useMemo } from "react";
import { parseCalculatorInput } from "@/lib/calculator-input";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import CopyButton from "@/components/ui/CopyButton";
import { Input } from "@/components/ui/Input";
import Link from "next/link";
import {
  FaMusic,
  FaCheckCircle,
  FaExternalLinkAlt,
  FaBolt } from "react-icons/fa";
import { AFFILIATE_TOOLS } from "@/config/affiliates";

export default function ShortsMusicSplitCalculator() {
  const [viewsInput, setViewsInput] = useState<string>("10000000");
  const [engagedPct, setEngagedPct] = useState<number>(68);
  const [baseRpmInput, setBaseRpmInput] = useState<string>("0.08");
  const [zeroTrackPercent, setZeroTrackPercent] = useState<string>("30");
  const [oneTrackPercent, setOneTrackPercent] = useState<string>("50");

  const trackSplit = useMemo(() => {
    const p0Raw = parseCalculatorInput(zeroTrackPercent);
    const p1Raw = parseCalculatorInput(oneTrackPercent);
    const isInvalid = !Number.isFinite(p0Raw) || p0Raw < 0 || !Number.isFinite(p1Raw) || p1Raw < 0;
    const p0 = isInvalid ? 0 : p0Raw;
    const p1 = isInvalid ? 0 : p1Raw;
    const sum01 = p0 + p1;
    const isOver100 = !isInvalid && sum01 > 100;
    const p2 = isInvalid ? 0 : Math.max(0, +(100 - sum01).toFixed(1));
    return { p0, p1, p2, isInvalid, isOver100 };
  }, [zeroTrackPercent, oneTrackPercent]);

  const twoTrackPercent = String(trackSplit.p2);

  const calculations = useMemo(() => {
    const views = parseCalculatorInput(viewsInput);
    const baseRpm = parseCalculatorInput(baseRpmInput);
    if (
      trackSplit.isInvalid ||
      !Number.isFinite(views) ||
      views <= 0 ||
      !Number.isFinite(baseRpm) ||
      baseRpm <= 0
    ) {
      return null;
    }

    const p0 = trackSplit.p0 / 100;
    const p1 = trackSplit.p1 / 100;
    const p2 = trackSplit.p2 / 100;

    const totalWeight = p0 + p1 + p2;
    const normP0 = totalWeight > 0 ? p0 / totalWeight : 1;
    const normP1 = totalWeight > 0 ? p1 / totalWeight : 0;
    const normP2 = totalWeight > 0 ? p2 / totalWeight : 0;

    // Engaged views eligible for Shorts Creator Pool monetization (YouTube counts engaged plays, not instant swipes)
    const engagedViews = Math.round(views * (engagedPct / 100));
    const grossPotential = (engagedViews / 1000) * baseRpm;

    // YouTube Shorts Creator Pool Allocation (before Creator's 45% share is applied by YouTube):
    // 0 tracks: 100% of ad revenue flows into Creator Pool (creator keeps 45% of total = 100% of baseline RPM)
    // 1 track: 50% covers music publishing -> 50% flows into Creator Pool
    // 2+ tracks: 66.7% covers music publishing -> 33.3% flows into Creator Pool
    const poolShare0 = normP0 * 1.0;
    const poolShare1 = normP1 * 0.50;
    const poolShare2 = normP2 * 0.333;

    const blendedCreatorPoolMultiplier = poolShare0 + poolShare1 + poolShare2;
    const netCreatorPayout = grossPotential * blendedCreatorPoolMultiplier;
    const musicPublisherCut = grossPotential - netCreatorPayout;
    const effectiveRpm = (netCreatorPayout / Math.max(1, views / 1000)).toFixed(3);

    const lostPercentage = Math.round((musicPublisherCut / Math.max(0.01, grossPotential)) * 100);

    return {
      views,
      engagedViews,
      baseRpm,
      grossPotential: Math.round(grossPotential),
      netCreatorPayout: Math.round(netCreatorPayout),
      musicPublisherCut: Math.round(musicPublisherCut),
      annualLostToMusic: Math.round(musicPublisherCut * 12),
      effectiveRpm,
      lostPercentage,
      normP0: Math.round(normP0 * 100),
      normP1: Math.round(normP1 * 100),
      normP2: Math.round(normP2 * 100) };
  }, [viewsInput, engagedPct, baseRpmInput, trackSplit]);

  const epidemicTool = AFFILIATE_TOOLS.epidemic;

  return (
    <ToolPageLayout
      title="YouTube Shorts Music Royalty & Revenue Split Calculator"
      slug="youtube-shorts-music-royalty-split-calculator"
      description="Calculate how commercial music tracks in YouTube Shorts slice your creator pool RPM and payout."
    >
      <div className="space-y-8">
        {/* Header Alert */}
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50/80 via-white to-orange-50/60 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700">
                <FaMusic /> Official YouTube Shorts Monetization Model
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                The Hidden Cost of Using Trending Music in YouTube Shorts
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                When you add a commercial song from the YouTube Shorts audio picker, up to 66% of that video&apos;s allocated Creator Pool goes straight to record labels and publishers before you get paid.
              </p>
            </div>
            <Link
              href="/tools/youtube-earnings-calculator"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-rose-700 transition-all"
            >
              <span>Long-Form Earnings →</span>
            </Link>
          </div>
        </div>

        {/* Inputs */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Monthly Shorts Views
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={viewsInput}
                onChange={(e) => setViewsInput(e.target.value)}
                placeholder="e.g. 10000000 or 10M"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Total monthly views across all published Shorts.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Baseline Shorts RPM ($)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={baseRpmInput}
                onChange={(e) => setBaseRpmInput(e.target.value)}
                placeholder="e.g. 0.08"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Typically $0.04 to $0.15 for Tier-1 audiences.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                0 Tracks (% of views)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={zeroTrackPercent}
                onChange={(e) => setZeroTrackPercent(e.target.value)}
                placeholder="30"
              />
              <p className="mt-1 text-[11px] text-emerald-700 font-semibold">
                Original Voice / SFX (100% pool)
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                1 Track (% of views)
              </label>
              <Input
                type="text"
                inputMode="decimal"
                value={oneTrackPercent}
                onChange={(e) => setOneTrackPercent(e.target.value)}
                placeholder="50"
              />
              <p className="mt-1 text-[11px] text-amber-700 font-semibold">
                1 Song (50% to music labels)
              </p>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">
                2+ Tracks (% auto)
              </span>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-rose-700">
                {twoTrackPercent}%
              </div>
              <p className="mt-1 text-[11px] text-rose-700 font-semibold">
                2+ Songs (66.7% to music labels)
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 mb-1">
              <span>Engaged Views % (YouTube 2025–2027 Stayed-to-Watch Filter)</span>
              <span className="text-purple-700">
                {engagedPct}% engaged ({Math.round((parseCalculatorInput(viewsInput) || 0) * (engagedPct / 100)).toLocaleString()} monetizable plays)
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={100}
              value={engagedPct}
              onChange={(e) => setEngagedPct(Number(e.target.value))}
              className="w-full accent-purple-600 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              YouTube pays Shorts Creator Pool revenue on <strong>Engaged Views</strong> (viewers who stay rather than swipe away instantly). Note: Creators receive 45% of their allocated Creator Pool share; music tracks reduce the Creator Pool share <em>before</em> the 45% payout is computed.
            </p>
          </div>

          {trackSplit.isOver100 && calculations && (
            <p role="status" className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              0-Track + 1-Track percentages exceed 100%, so 2+ Tracks is clamped to 0% and your mix is normalized proportionally ({calculations.normP0}% / {calculations.normP1}% / {calculations.normP2}%).
            </p>
          )}
        </div>

        {!calculations && (
          <p role="status" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            Enter valid positive numbers for Monthly Shorts Views and Baseline Shorts RPM, plus non-negative track percentages.
          </p>
        )}

        {/* Results */}
        {calculations && (
          <div className="space-y-6">
            {/* Big Headline Stat */}
            <div className="rounded-2xl border border-rose-300 bg-gradient-to-br from-rose-50 via-white to-orange-50 p-6 text-center shadow-md">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                The YouTube Shorts &ldquo;Music Tax&rdquo;
              </span>
              <div className="mt-2 text-4xl sm:text-5xl font-black text-rose-600 font-outfit">
                -${calculations.musicPublisherCut.toLocaleString()}/month
              </div>
              <p className="mt-2 text-sm text-slate-700 max-w-lg mx-auto">
                You are giving away <strong>{calculations.lostPercentage}%</strong> of your potential Shorts earnings (<strong>${calculations.annualLostToMusic.toLocaleString()}/year</strong>) to music publishing partners because of licensed songs.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <ShareResultCardButton
                  badgeText="Shorts Music Royalty Split"
                  headline={`-$${calculations.musicPublisherCut.toLocaleString()}/mo Music Pool Cost`}
                  subtitle={`${calculations.engagedViews.toLocaleString()} engaged views · Net Payout: $${calculations.netCreatorPayout.toLocaleString()}/mo`}
                  accent="amber"
                  filename="youtube-shorts-music-split.png"
                  buttonLabel="Download PNG Card"
                  metrics={[
                    { label: "Original Potential", value: `$${calculations.grossPotential.toLocaleString()}` },
                    { label: "Music Deduction", value: `-$${calculations.musicPublisherCut.toLocaleString()}` },
                    { label: "Net Creator Pay", value: `$${calculations.netCreatorPayout.toLocaleString()}` },
                  ]}
                />
                <CopyButton
                  text={`YouTube Shorts Music Split Audit\n• Raw Views: ${calculations.views.toLocaleString()} (${engagedPct}% engaged = ${calculations.engagedViews.toLocaleString()})\n• 100% Original Audio Potential: $${calculations.grossPotential.toLocaleString()}/mo\n• Music Licensing Reduction: -$${calculations.musicPublisherCut.toLocaleString()}/mo (-$${calculations.annualLostToMusic.toLocaleString()}/yr)\n• Net Creator Payout: $${calculations.netCreatorPayout.toLocaleString()}/mo (Effective RPM $${calculations.effectiveRpm})`}
                  variant="button"
                  label="Copy Summary"
                />
              </div>
            </div>

            {/* Breakdown Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="text-xs font-bold uppercase text-slate-500 block mb-1">
                  100% Original Audio Potential
                </span>
                <div className="text-3xl font-black text-slate-800 font-outfit">
                  ${calculations.grossPotential.toLocaleString()}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  What you would earn if all Shorts used your voice or royalty-free audio like Epidemic Sound.
                </p>
              </div>

              <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm">
                <span className="text-xs font-bold uppercase text-rose-600 block mb-1">
                  Music Publisher Deductions
                </span>
                <div className="text-3xl font-black text-rose-600 font-outfit">
                  -${calculations.musicPublisherCut.toLocaleString()}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Subtracted from the Creator Pool to license universal record labels (Sony, Warner, UMG).
                </p>
              </div>

              <div className="rounded-2xl border-2 border-emerald-500 bg-white p-5 shadow-md">
                <span className="text-xs font-bold uppercase text-emerald-600 block mb-1">
                  Your Net Creator Payout
                </span>
                <div className="text-3xl font-black text-emerald-600 font-outfit">
                  ${calculations.netCreatorPayout.toLocaleString()}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Effective RPM: <strong>${calculations.effectiveRpm}</strong> (down from ${calculations.baseRpm}).
                </p>
              </div>
            </div>

            {/* Strategic Advice Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                When Should You Use Trending Music vs. Original Audio?
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-slate-600 leading-relaxed">
                <div className="rounded-xl border border-slate-100 p-4 bg-slate-50">
                  <h4 className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                    <FaBolt className="text-amber-500" /> Use Trending Commercial Songs For:
                  </h4>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Algorithmic sound feed discovery (tapping into viral TikTok audio waves).</li>
                    <li>Entertainment, comedy, and meme skits where the song punchline is essential.</li>
                    <li>Videos designed purely for subscriber acquisition rather than AdSense revenue.</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-emerald-100 p-4 bg-emerald-50/50">
                  <h4 className="font-bold text-emerald-900 mb-1 flex items-center gap-1.5">
                    <FaCheckCircle className="text-emerald-600" /> Use Royalty-Free Audio (Epidemic) For:
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    <li>Educational, commentary, finance, and storytelling videos.</li>
                    <li>High-view channels looking to maximize monthly AdSense payout.</li>
                    <li>Shorts that are also syndicated to Facebook Reels, TikTok &amp; LinkedIn.</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Contextual Epidemic Sound Affiliate Banner */}
            <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-500/10 via-emerald-500/10 to-teal-500/10 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-teal-700">
                    <FaMusic /> Keep 100% of Your Shorts Revenue
                  </div>
                  <h4 className="mt-1 text-lg font-black text-slate-900">
                    Protect Your Shorts RPM with Epidemic Sound
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 max-w-xl">
                    By adding copyright-cleared background music instead of YouTube commercial tracks, you maintain 100% of the Creator Pool allocation on every view.
                  </p>
                </div>
                <a
                  href={epidemicTool.link}
                  target="_blank"
                  rel="nofollow sponsored noopener"
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-xs font-bold text-white shadow hover:bg-teal-700 transition-all"
                >
                  <span>{epidemicTool.ctaText}</span>
                  <FaExternalLinkAlt className="text-[11px]" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
