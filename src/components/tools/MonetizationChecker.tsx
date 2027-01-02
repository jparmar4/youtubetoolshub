"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaCheckCircle,
  FaDollarSign,
  FaExclamationTriangle,
  FaInfoCircle,
  FaSearch,
  FaTimesCircle,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import UsageBanner from "@/components/ui/UsageBanner";
import LimitReachedModal from "@/components/ui/LimitReachedModal";
import RadialScoreGauge from "@/components/ui/RadialScoreGauge";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import { useUsage } from "@/hooks/useUsage";
import type { MonetizationCheckResult } from "@/app/api/monetization-checker/route";

const SAMPLE_TARGETS = [
  { id: "mkbhd", label: "@mkbhd", value: "@mkbhd" },
  { id: "veritasium", label: "@veritasium", value: "@veritasium" },
  { id: "ytcreators", label: "@YouTubeCreators", value: "@YouTubeCreators" },
];

const CHECK_STAGES = [
  "Resolving YouTube channel & subscriber threshold...",
  "Inspecting public watch page & fan-funding shelves...",
  "Computing confidence & 30-day AdSense RPM bands...",
];

function MonetizationUrlSync({ onTarget }: { onTarget: (val: string) => void }) {
  const sp = useSearchParams();
  const q = (sp.get("handle") || sp.get("v") || sp.get("q") || "").trim();
  useEffect(() => {
    if (!q) return;
    onTarget(q);
  }, [q, onTarget]);
  return null;
}

function formatCompact(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "Hidden / N/A";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function MonetizationChecker() {
  const [input, setInput] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<MonetizationCheckResult | null>(null);
  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();

  const handleCheck = useCallback(async (targetOverride?: string) => {
    const query = (targetOverride ?? input).trim();
    if (!query) {
      setError("Paste a YouTube video URL, @handle, or channel link first.");
      return;
    }
    if (!checkLimit("youtube-monetization-checker")) return;

    setError("");
    setLoading(true);
    setLoadingStage(0);
    const timer = setInterval(() => {
      setLoadingStage((prev) => (prev < CHECK_STAGES.length - 1 ? prev + 1 : prev));
    }, 1500);
    try {
      const resp = await fetch("/api/monetization-checker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: query }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.error) {
        setError(data?.error || "Could not inspect that YouTube channel or video.");
        return;
      }
      setResult(data as MonetizationCheckResult);
      increment("youtube-monetization-checker");
    } catch {
      setError("Network error while checking monetization signals. Please retry.");
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  }, [checkLimit, increment, input]);

  const handleUrlAuto = useCallback((val: string) => {
    setInput(val);
  }, []);

  return (
    <ToolPageLayout
      title="YouTube Monetization Checker"
      slug="youtube-monetization-checker"
      description="Check whether a YouTube channel or video shows public YouTube Partner Program (YPP) monetization signals, ad markers, fan-funding cues, and estimated monthly AdSense ranges."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <MonetizationUrlSync onTarget={handleUrlAuto} />
        </Suspense>
        <UsageBanner toolSlug="youtube-monetization-checker" />
        <LimitReachedModal
          isOpen={!!limitReachedTool}
          onClose={closeLimitModal}
          toolSlug={limitReachedTool}
        />

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
          <PresetPills
            label="Test public channels"
            options={SAMPLE_TARGETS.map((s) => ({ id: s.id, label: s.label }))}
            activeId={activePreset}
            onSelect={(id) => {
              const found = SAMPLE_TARGETS.find((s) => s.id === id);
              if (!found) return;
              setActivePreset(id);
              setInput(found.value);
              void handleCheck(found.value);
            }}
          />

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCheck();
                  }
                }}
                placeholder="Paste YouTube video URL, @handle, or channel link..."
                aria-label="YouTube channel handle or video URL"
              />
            </div>
            <Button
              type="button"
              variant="cta"
              onClick={() => void handleCheck()}
              isLoading={loading}
              className="shrink-0 px-7"
            >
              <FaSearch className="mr-2" />
              Check Monetization
            </Button>
          </div>
        </div>

        {error && <ErrorNotice message={error} onRetry={() => void handleCheck()} />}

        {loading && (
          <div className="rounded-3xl border border-purple-200 bg-purple-50/60 p-6 space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-purple-600 animate-ping shrink-0" />
              <p className="text-sm font-extrabold text-purple-950">
                {CHECK_STAGES[loadingStage]}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="h-16 rounded-2xl bg-white/80 border border-purple-100 animate-pulse" />
              <div className="h-16 rounded-2xl bg-white/80 border border-purple-100 animate-pulse" />
            </div>
          </div>
        )}

        {!loading && result && (
          <div className="space-y-6">
            {/* Status Banner */}
            <div
              className={`rounded-3xl p-6 sm:p-7 border-2 ${
                result.status === "likely_monetized"
                  ? "bg-emerald-50/70 border-emerald-300"
                  : result.status === "partially_detected"
                    ? "bg-amber-50/70 border-amber-300"
                    : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {result.avatar && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={result.avatar}
                      alt={result.channelTitle}
                      className="w-14 h-14 rounded-2xl object-cover border border-white shadow-sm shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                          result.status === "likely_monetized"
                            ? "bg-emerald-600 text-white"
                            : result.status === "partially_detected"
                              ? "bg-amber-600 text-white"
                              : "bg-slate-700 text-white"
                        }`}
                      >
                        {result.status === "likely_monetized" ? (
                          <FaCheckCircle />
                        ) : (
                          <FaExclamationTriangle />
                        )}
                        {result.status === "likely_monetized"
                          ? "Likely Monetized (YPP Signals Found)"
                          : result.status === "partially_detected"
                            ? "Partial Signals / Unconfirmed"
                            : "Unlikely or Unconfirmed"}
                      </span>
                      <span className="text-xs font-bold text-slate-600">
                        Signal confidence: {result.confidenceScore}%
                      </span>
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 font-outfit mt-1.5 truncate">
                      {result.channelTitle}
                    </h2>
                    {result.videoTitle && (
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        Inspected video: {result.videoTitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="bg-white/95 rounded-2xl px-3.5 py-2.5 border border-slate-200/80">
                    <RadialScoreGauge
                      score={result.confidenceScore}
                      max={100}
                      valueSuffix="%"
                      tone={result.status === "likely_monetized" ? "emerald" : result.status === "partially_detected" ? "amber" : "sky"}
                      size={84}
                      strokeWidth={8}
                      label="Confidence"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white/90 rounded-2xl px-4 py-2.5 border border-slate-200/80 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Subscribers
                      </div>
                      <div className="text-lg font-black text-slate-900 tabular-figures">
                        {formatCompact(result.subscribers)}
                      </div>
                    </div>
                    <div className="bg-white/90 rounded-2xl px-4 py-2.5 border border-slate-200/80 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Uploads
                      </div>
                      <div className="text-lg font-black text-slate-900 tabular-figures">
                        {formatCompact(result.videoCount)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-700 leading-relaxed">{result.summary}</p>
                <ShareResultCardButton
                  badgeText="YPP Monetization Check"
                  headline={`${result.channelTitle} — ${result.confidenceScore}% Signal Confidence`}
                  subtitle={result.status === "likely_monetized" ? "Public YouTube Partner Program signals detected" : "Partial or unconfirmed public YPP signals"}
                  accent={result.status === "likely_monetized" ? "emerald" : "amber"}
                  filename={`monetization-${result.channelTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28)}.png`}
                  buttonLabel="Share Result Card (PNG)"
                  className="shrink-0"
                  metrics={[
                    { label: "Signal Confidence", value: `${result.confidenceScore}%` },
                    { label: "Subscribers", value: formatCompact(result.subscribers) },
                    {
                      label: "Typical Est. Pay",
                      value: result.estimatedMonthlyRevenue
                        ? `$${result.estimatedMonthlyRevenue.mid.toLocaleString()}/mo`
                        : "N/A",
                    },
                  ]}
                />
              </div>
            </div>

            {/* Signal Breakdown */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-lg font-black text-slate-900 font-outfit">
                Public Monetization Signal Audit
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.signals.map((sig) => (
                  <div
                    key={sig.key}
                    className={`rounded-2xl p-4 border ${
                      sig.detected
                        ? "bg-emerald-50/50 border-emerald-200"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {sig.detected ? (
                        <FaCheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <FaTimesCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{sig.label}</p>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sig.detail}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Estimated Revenue Band */}
            {result.estimatedMonthlyRevenue && (
              <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-black text-slate-900 font-outfit flex items-center gap-2">
                    <FaDollarSign className="text-emerald-600" />
                    Illustrative Monthly AdSense Range (If Monetized)
                  </h3>
                  {result.estimatedMonthlyViews && (
                    <span className="text-xs font-bold text-slate-500">
                      Est. recent 30-day upload views: ~{formatCompact(result.estimatedMonthlyViews)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
                    <span className="text-xs font-bold text-slate-500 uppercase">Conservative ($1.80 RPM)</span>
                    <div className="text-2xl font-black text-slate-900 mt-1">
                      ${result.estimatedMonthlyRevenue.low.toLocaleString()}/mo
                    </div>
                  </div>
                  <div className="rounded-2xl bg-purple-50 border border-purple-200 p-4">
                    <span className="text-xs font-bold text-purple-700 uppercase">Typical Long-Form ($4.50 RPM)</span>
                    <div className="text-2xl font-black text-purple-950 mt-1">
                      ${result.estimatedMonthlyRevenue.mid.toLocaleString()}/mo
                    </div>
                  </div>
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                    <span className="text-xs font-bold text-emerald-700 uppercase">High-RPM Finance/Tech ($11 RPM)</span>
                    <div className="text-2xl font-black text-emerald-950 mt-1">
                      ${result.estimatedMonthlyRevenue.high.toLocaleString()}/mo
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs font-bold">
                  <span className="text-slate-500 inline-flex items-center gap-1.5">
                    <FaInfoCircle className="text-slate-400" />
                    YouTube removed private YPP confirmation APIs; estimates reflect public signals only.
                  </span>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/tools/youtube-earnings-calculator"
                      className="text-purple-700 hover:underline inline-flex items-center gap-1"
                    >
                      Custom Country RPM Calculator <FaArrowRight className="w-3 h-3" />
                    </Link>
                    {result.channelHandle && (
                      <Link
                        href={`/tools/channel-outlier-scanner?handle=${encodeURIComponent(result.channelHandle)}`}
                        className="text-indigo-700 hover:underline inline-flex items-center gap-1"
                      >
                        Scan Channel Outliers <FaArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
