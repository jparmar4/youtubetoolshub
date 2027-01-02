"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PresetPills from "@/components/ui/PresetPills";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { toast } from "@/components/ui/Toast";
import { parseCalculatorInput } from "@/lib/calculator-input";
import { extractVideoId } from "@/lib/utils";
import {
  FaFire,
  FaBolt, FaCopy, FaCheck, FaMagic } from "react-icons/fa";

const OUTLIER_PRESETS = [
  { id: "viral", label: "14x Viral Breakout", views: "350000", median: "25000", days: "7" },
  { id: "solid", label: "3x Solid Outlier", views: "90000", median: "30000", days: "14" },
  { id: "baseline", label: "1.0x Baseline", views: "32000", median: "30000", days: "21" },
];

export default function OutlierCalculator() {
  const [videoViews, setVideoViews] = useState<string>("250000");
  const [channelMedian, setChannelMedian] = useState<string>("30000");
  const [daysSinceUpload, setDaysSinceUpload] = useState<string>("14");
  const [channelSubs, setChannelSubs] = useState<string>("50000");
  const [videoUrlInput, setVideoUrlInput] = useState<string>("");
  const [autoFillLoading, setAutoFillLoading] = useState<boolean>(false);
  const [autoFillTitle, setAutoFillTitle] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const handleAutoFillFromUrl = async () => {
    const vid = extractVideoId(videoUrlInput);
    if (!vid) {
      toast.error("Paste a valid YouTube video URL or 11-character ID.");
      return;
    }
    setAutoFillLoading(true);
    try {
      const res = await fetch(`/api/video-xray?v=${encodeURIComponent(vid)}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.video) {
        toast.error(data?.error || "Could not load video metrics right now.");
        return;
      }
      if (typeof data.video.views === "number" && data.video.views >= 0) {
        setVideoViews(String(data.video.views));
      }
      if (typeof data.video.channelMedianViews === "number" && data.video.channelMedianViews > 0) {
        setChannelMedian(String(data.video.channelMedianViews));
      }
      if (typeof data.video.daysSincePublished === "number" && data.video.daysSincePublished >= 1) {
        setDaysSinceUpload(String(data.video.daysSincePublished));
      }
      setAutoFillTitle(data.video.title || "");
      setActivePreset(null);
      toast.success("Auto-filled live video views, channel median & age!");
    } catch {
      toast.error("Network error while fetching video stats.");
    } finally {
      setAutoFillLoading(false);
    }
  };

  const applyPreset = (views: string, median: string, days: string) => {
    setVideoViews(views);
    setChannelMedian(median);
    setDaysSinceUpload(days);
  };

  const handleCopyReport = async () => {
    if (!results.isValid) {
      toast.error("Enter valid numbers before copying the outlier report.");
      return;
    }

    const report = `🔥 YouTube Video Outlier Analysis (YouTube Tools Hub)
-------------------------------------------------------
• Target Video Views: ${results.views.toLocaleString()} views
• Channel Baseline (Median): ${results.median.toLocaleString()} views
• Outlier Multiplier: ${results.multiplier}x (${results.liftLabel})
• Anomaly Classification: ${results.tierLabel}
• Daily Velocity: ~${results.dailyVelocity.toLocaleString()} views/day (over ${results.days} days)
• Strategic Assessment: ${results.tierDescription}

Analyzed with: https://www.youtubetoolshub.com/tools/youtube-outlier-calculator`;

    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Copy failed — your browser blocked clipboard access. Please copy manually.");
    }
  };

  const results = useMemo(() => {
    const parsedViews = parseCalculatorInput(videoViews);
    const parsedMedian = parseCalculatorInput(channelMedian);
    const parsedDays = parseCalculatorInput(daysSinceUpload);
    const parsedSubs = parseCalculatorInput(channelSubs);

    const isValid =
      Number.isFinite(parsedViews) &&
      parsedViews >= 0 &&
      Number.isFinite(parsedMedian) &&
      parsedMedian >= 1 &&
      Number.isFinite(parsedDays) &&
      parsedDays >= 1;

    if (!isValid) {
      return {
        isValid: false,
        views: 0,
        median: 1,
        days: 1,
        multiplier: "—",
        rawMultiplier: 0,
        vsSubsRatio: null as number | null,
        liftPercent: 0,
        liftLabel: "—",
        dailyVelocity: 0,
        tierLabel: "Enter valid figures",
        tierColor: "text-slate-800 bg-slate-100 border-slate-200",
        tierDescription: "Provide non-negative views, a channel median baseline of at least 1, and at least 1 day since upload.",
      };
    }

    const views = parsedViews;
    const median = parsedMedian;
    const days = parsedDays;

    const rawMultiplier = views / median;
    const rawLift = Math.round((rawMultiplier - 1) * 100);
    const liftPercent = rawLift === 0 ? 0 : rawLift;
    const liftLabel = `${liftPercent >= 0 ? "+" : ""}${liftPercent}% Lift`;
    const dailyVelocity = Math.round(views / days);

    let tierLabel = "";
    let tierColor = "";
    let tierDescription = "";

    if (rawMultiplier >= 10) {
      tierLabel = "🚀 Mega Viral Outlier (Top 1%)";
      tierColor = "text-purple-700 bg-purple-50 border-purple-200";
      tierDescription = "This video broke out of your core subscriber bubble and triggered mass Browse Features (YouTube Homepage recommendations).";
    } else if (rawMultiplier >= 5) {
      tierLabel = "🔥 Major Outlier (Top 5%)";
      tierColor = "text-rose-700 bg-rose-50 border-rose-200";
      tierDescription = "Strong packaging (CTR) and above-average retention. YouTube is pushing this heavily to Suggested video sidebars.";
    } else if (rawMultiplier >= 2) {
      tierLabel = "📈 Solid Performer (Top 20%)";
      tierColor = "text-emerald-700 bg-emerald-50 border-emerald-200";
      tierDescription = "Outperformed your channel median. Indicates your audience resonated with this specific angle or title hook.";
    } else if (rawMultiplier >= 0.8) {
      tierLabel = "⚖️ Baseline Video (Core Audience)";
      tierColor = "text-blue-700 bg-blue-50 border-blue-200";
      tierDescription = "Normal performance. Watched primarily by your loyal existing subscriber base.";
    } else {
      tierLabel = "📉 Packaging Underperformer";
      tierColor = "text-amber-700 bg-amber-50 border-amber-200";
      tierDescription = "Underperformed your channel average. Typically caused by low thumbnail CTR or a weak 15-second opening hook.";
    }

    return {
      isValid: true,
      views,
      median,
      days,
      multiplier: rawMultiplier.toFixed(2),
      rawMultiplier,
      vsSubsRatio:
        Number.isFinite(parsedSubs) && parsedSubs >= 1 ? +(views / parsedSubs).toFixed(2) : null,
      liftPercent,
      liftLabel,
      dailyVelocity,
      tierLabel,
      tierColor,
      tierDescription,
    };
  }, [videoViews, channelMedian, daysSinceUpload, channelSubs]);

  return (
    <ToolPageLayout
      title="YouTube Outlier Video & Viral Ratio Calculator (Free 1of10 Alternative)"
      slug="youtube-outlier-calculator"
      description="Find true outlier videos on YouTube. Calculate viral multipliers, daily view velocity, and algorithmic growth patterns."
    >
      <div className="space-y-8">
        {/* Header Alert */}
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50/80 via-white to-amber-50/60 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700">
                <FaFire /> Algorithm Intelligence Formula
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-black text-slate-900">
                YouTube Outlier Video & Viral Ratio Finder
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Identify whether a video is a true statistical viral outlier or standard channel volume. Free alternative to 1of10 and VidIQ outlier finders.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg">
                100% Free
              </span>
            </div>
          </div>
        </div>

        {/* Calculator Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Inputs Panel */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            {/* 1-Click Live Video URL Auto-Fill */}
            <div className="rounded-xl bg-purple-50/70 border border-purple-200 p-3.5 space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-800 block">
                Live Auto-Fill From Any YouTube Video URL
              </span>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Input
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="Paste YouTube watch/Shorts URL..."
                    className="text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  isLoading={autoFillLoading}
                  onClick={() => void handleAutoFillFromUrl()}
                >
                  <FaMagic className="mr-1.5 w-3 h-3" /> Auto-Fill
                </Button>
              </div>
              {autoFillTitle && (
                <p className="text-[11px] font-semibold text-purple-900 truncate">
                  Loaded: {autoFillTitle}
                </p>
              )}
            </div>

            {/* Quick Presets */}
            <div className="pb-2 border-b border-slate-100">
              <PresetPills
                options={OUTLIER_PRESETS}
                activeId={activePreset}
                onSelect={(id) => {
                  const preset = OUTLIER_PRESETS.find((p) => p.id === id);
                  if (!preset) return;
                  setActivePreset(id);
                  applyPreset(preset.views, preset.median, preset.days);
                }}
              />
            </div>
            <div>
              <label htmlFor="outlier-views" className="block text-sm font-bold text-slate-800 mb-1">
                Target Video Views
              </label>
              <Input
                id="outlier-views"
                type="text"
                inputMode="decimal"
                value={videoViews}
                onChange={(e) => {
                  setVideoViews(e.target.value);
                  setActivePreset(null);
                }}
                placeholder="250000"
                className="text-lg font-bold"
              />
              <p className="text-xs text-slate-500 mt-1">Total public views on the specific video.</p>
            </div>

            <div>
              <label htmlFor="outlier-median" className="block text-sm font-bold text-slate-800 mb-1">
                Channel Median View Count (Baseline)
              </label>
              <Input
                id="outlier-median"
                type="text"
                inputMode="decimal"
                value={channelMedian}
                onChange={(e) => {
                  setChannelMedian(e.target.value);
                  setActivePreset(null);
                }}
                placeholder="30000"
                className="text-lg font-bold"
              />
              <p className="text-xs text-slate-500 mt-1">
                Median view count across the creator&apos;s last 10–20 videos (exclude viral anomalies).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="outlier-days" className="block text-sm font-bold text-slate-800 mb-1">
                  Days Since Upload
                </label>
                <Input
                  id="outlier-days"
                  type="text"
                  inputMode="decimal"
                  value={daysSinceUpload}
                  onChange={(e) => {
                    setDaysSinceUpload(e.target.value);
                    setActivePreset(null);
                  }}
                  placeholder="14"
                  className="text-base font-semibold"
                />
              </div>
              <div>
                <label htmlFor="outlier-subs" className="block text-sm font-bold text-slate-800 mb-1">
                  Channel Subscribers (Optional)
                </label>
                <Input
                  id="outlier-subs"
                  type="text"
                  inputMode="decimal"
                  value={channelSubs}
                  onChange={(e) => setChannelSubs(e.target.value)}
                  placeholder="50000"
                  className="text-base font-semibold"
                />
              </div>
            </div>

            {!results.isValid && (
              <p role="status" className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                Enter finite numbers: views &ge; 0, channel median &ge; 1, and days since upload &ge; 1.
              </p>
            )}
          </div>

          {/* Results Scorecard */}
          <div className="lg:col-span-6 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-lg flex flex-col justify-between space-y-6">
            <div>
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Viral Multiplier Score
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white/10 text-indigo-300">
                  Outlier Index
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-4">
                <div>
                  <span className="text-5xl font-black text-rose-400">
                    {results.isValid ? `${results.multiplier}x` : "—"}
                  </span>
                  <span className="block text-sm font-semibold text-slate-300 mt-1">
                    vs channel baseline
                  </span>
                </div>
                {results.isValid && (
                  <RadialScoreGauge
                    score={Math.min(100, Math.round(results.rawMultiplier * 10))}
                    max={100}
                    size={84}
                    strokeWidth={8}
                    tone={results.rawMultiplier >= 3 ? "emerald" : results.rawMultiplier >= 1.5 ? "purple" : "amber"}
                    label="Viral Index"
                  />
                )}
              </div>

              {/* Status Badge */}
              <div className={`mt-4 p-3.5 rounded-xl border font-bold text-sm ${results.tierColor}`}>
                {results.tierLabel}
                <p className="text-xs font-normal mt-1 text-slate-800">
                  {results.tierDescription}
                </p>
              </div>

              {/* Velocity & Metrics */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 text-sm">
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                  <span className="text-[11px] text-slate-300 block">Daily Velocity</span>
                  <span className="font-bold text-white text-base mt-0.5 block">
                    {results.isValid ? `~${results.dailyVelocity.toLocaleString()}/d` : "—"}
                  </span>
                </div>
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                  <span className="text-[11px] text-slate-300 block">Baseline Lift</span>
                  <span
                    className={`font-bold text-base mt-0.5 block ${
                      !results.isValid
                        ? "text-slate-200"
                        : results.liftPercent < 0
                          ? "text-rose-300"
                          : "text-emerald-300"
                    }`}
                  >
                    {results.liftLabel}
                  </span>
                </div>
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm">
                  <span className="text-[11px] text-slate-300 block">Views / Subs</span>
                  <span className="font-bold text-amber-300 text-base mt-0.5 block">
                    {results.vsSubsRatio !== null ? `${results.vsSubsRatio}x` : "—"}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 p-3 rounded-xl text-xs text-slate-300 space-y-2">
              <div>
                <span className="font-bold text-amber-300 flex items-center gap-1.5 mb-0.5">
                  <FaBolt /> Next Step:
                </span>
                If a competitor video scores <strong>3x+ Outlier</strong>, create your own take on the topic within 14 days to ride YouTube&apos;s active recommendation graph.
              </div>
              <Link
                href="/tools/channel-outlier-scanner"
                className="inline-flex items-center gap-1.5 font-extrabold text-emerald-300 hover:text-emerald-200 hover:underline"
              >
                Auto-scan any @handle&apos;s last 25 uploads →
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              {results.isValid && (
                <ShareResultCardButton
                  badgeText="YouTube Outlier Multiplier"
                  headline={`${results.multiplier}x Outlier (${results.liftLabel})`}
                  subtitle={autoFillTitle || results.tierLabel}
                  accent={results.rawMultiplier >= 3 ? "emerald" : "purple"}
                  filename="youtube-outlier-score.png"
                  buttonLabel="Download PNG Card"
                  metrics={[
                    { label: "Target Views", value: results.views.toLocaleString() },
                    { label: "Channel Median", value: results.median.toLocaleString() },
                    { label: "Daily Velocity", value: `${results.dailyVelocity.toLocaleString()}/day` },
                  ]}
                />
              )}
              <button
                type="button"
                onClick={handleCopyReport}
                className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors"
              >
                {copied ? <FaCheck className="text-emerald-400" /> : <FaCopy />}
                {copied ? "Analysis Copied!" : "Copy Report"}
              </button>
            </div>
          </div>
        </div>

        {/* Educational Content for SEO/AEO */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h3 className="text-xl font-black text-slate-900">
            What Is an Outlier Video on YouTube? (And Why Paid SaaS Tools Charge $79/mo for It)
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            In YouTube analytics, an <strong>Outlier Video</strong> is an upload that garners significantly more views than the channel’s median performance. For instance, if a creator with 50,000 subscribers averages 10,000 views per video, but one specific video hits 150,000 views, that video has an <strong>Outlier Score of 15.0x</strong>.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Studying outliers is the secret weapon used by top YouTube producers (including MrBeast, Colin &amp; Samir, and Ali Abdaal). When a video becomes an outlier, it proves that the <strong>Topic + Title + Thumbnail packaging</strong> broke out of the creator&apos;s existing subscriber circle and appealed to broad casual viewers on YouTube&apos;s home feed.
          </p>
        </div>
      </div>
    </ToolPageLayout>
  );
}
