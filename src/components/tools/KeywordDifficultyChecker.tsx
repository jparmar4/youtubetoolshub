"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaCheckCircle,
  FaDownload,
  FaExternalLinkAlt,
  FaEye,
  FaFire,
  FaLightbulb,
  FaSearch,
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
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useUsage } from "@/hooks/useUsage";
import { useExport } from "@/hooks/useExport";
import { useVideoPack } from "@/context/VideoPackContext";
import { generateCSV } from "@/lib/utils";
import type { KeywordSerpResult } from "@/app/api/keyword-serp/route";

const SAMPLE_KEYWORDS = [
  { id: "k1", label: "youtube automation 2027", value: "youtube automation 2027" },
  { id: "k2", label: "best budget mic for youtube", value: "best budget mic for youtube" },
  { id: "k3", label: "nextjs saas tutorial", value: "nextjs saas tutorial" },
  { id: "k4", label: "davinci resolve color grading", value: "davinci resolve color grading" },
];

function formatCompact(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function difficultyColor(score: number): string {
  if (score <= 34) return "bg-emerald-50 border-emerald-200 text-emerald-800";
  if (score <= 56) return "bg-sky-50 border-sky-200 text-sky-800";
  if (score <= 75) return "bg-amber-50 border-amber-200 text-amber-800";
  return "bg-rose-50 border-rose-200 text-rose-800";
}

const LOADING_STAGES = [
  "Fetching live YouTube top-10 search results...",
  "Auditing ranking channel subscriber authority & video age...",
  "Scoring keyword difficulty, saturation & small-channel openings...",
];

function KeywordSerpUrlSync({ onQuery }: { onQuery: (q: string) => void }) {
  const sp = useSearchParams();
  const q = (sp.get("q") || sp.get("keyword") || "").trim();
  const lastRef = useRef("");
  useEffect(() => {
    if (!q || lastRef.current === q) return;
    lastRef.current = q;
    onQuery(q);
  }, [q, onQuery]);
  return null;
}

export default function KeywordDifficultyChecker() {
  const [keyword, setKeyword] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<KeywordSerpResult | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const { checkLimit, increment, limitReachedTool, closeLimitModal } = useUsage();
  const { downloadCsv } = useExport();
  const { saveTags } = useVideoPack();

  const handleAnalyze = useCallback(async (override?: string) => {
    const query = (override ?? keyword).trim();
    if (query.length < 2) {
      setError("Enter a YouTube search keyword phrase (at least 2 characters).");
      return;
    }
    if (!checkLimit("youtube-keyword-difficulty-checker")) return;

    setError("");
    setLoading(true);
    setLoadingStage(0);
    setSuggestions([]);
    const stageTimer = setInterval(() => {
      setLoadingStage((prev) => (prev < LOADING_STAGES.length - 1 ? prev + 1 : prev));
    }, 1800);
    try {
      const [resp, suggestResp] = await Promise.all([
        fetch("/api/keyword-serp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keyword: query }),
        }),
        fetch(`/api/youtube-suggest?q=${encodeURIComponent(query)}`).catch(() => null),
      ]);
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data || data.error) {
        setError(data?.error || "Could not analyze YouTube search results right now.");
        return;
      }
      setResult(data as KeywordSerpResult);
      if (suggestResp && suggestResp.ok) {
        const sData = await suggestResp.json().catch(() => null);
        if (Array.isArray(sData?.suggestions)) {
          setSuggestions(sData.suggestions);
        }
      }
      increment("youtube-keyword-difficulty-checker");
    } catch {
      setError("Network error while analyzing live YouTube SERP. Please retry.");
    } finally {
      clearInterval(stageTimer);
      setLoading(false);
    }
  }, [checkLimit, increment, keyword]);

  const handleExportSerpCsv = () => {
    if (!result) return;
    const csv = generateCSV(
      result.videos.map((v) => ({
        Rank: v.rank,
        Title: v.title,
        Channel: v.channelTitle,
        Views: v.views ?? "",
        Subscribers: v.channelSubscribers ?? "",
        Published: v.publishedLabel,
        ExactMatch: v.exactTitleMatch ? "Yes" : "No",
        SmallChannelWin: v.smallChannelWin ? "Yes" : "No",
        URL: `https://www.youtube.com/watch?v=${v.videoId}`,
      })),
      ["Rank", "Title", "Channel", "Views", "Subscribers", "Published", "ExactMatch", "SmallChannelWin", "URL"],
    );
    downloadCsv(
      `serp-audit-${result.keyword.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}.csv`,
      csv,
    );
  };

  const handleUrlAuto = useCallback((q: string) => {
    setKeyword(q);
    void handleAnalyze(q);
  }, [handleAnalyze]);

  return (
    <ToolPageLayout
      title="YouTube Keyword Difficulty & Live SERP Analyzer"
      slug="youtube-keyword-difficulty-checker"
      description="Inspect YouTube's live top-10 search results for any keyword. Measure difficulty score (0–100), small-channel ranking opportunity, exact-match title saturation, and median views with zero extensions."
    >
      <div className="space-y-6">
        <Suspense fallback={null}>
          <KeywordSerpUrlSync onQuery={handleUrlAuto} />
        </Suspense>
        <UsageBanner toolSlug="youtube-keyword-difficulty-checker" />
        <LimitReachedModal
          isOpen={!!limitReachedTool}
          onClose={closeLimitModal}
          toolSlug={limitReachedTool}
        />

        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
          <PresetPills
            label="Analyze live sample keywords"
            options={SAMPLE_KEYWORDS.map((k) => ({ id: k.id, label: k.label }))}
            activeId={activePreset}
            onSelect={(id) => {
              const found = SAMPLE_KEYWORDS.find((k) => k.id === id);
              if (!found) return;
              setActivePreset(id);
              setKeyword(found.value);
              void handleAnalyze(found.value);
            }}
          />

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAnalyze();
                  }
                }}
                placeholder="e.g. best camera for youtube beginners, how to edit shorts..."
                aria-label="YouTube search keyword to inspect"
              />
            </div>
            <Button
              type="button"
              variant="cta"
              onClick={() => void handleAnalyze()}
              isLoading={loading}
              className="shrink-0 px-7"
            >
              <FaSearch className="mr-2" />
              Analyze Live SERP
            </Button>
          </div>
        </div>

        {error && <ErrorNotice message={error} onRetry={() => void handleAnalyze()} />}

        {loading && (
          <div className="rounded-3xl border border-purple-200 bg-purple-50/60 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-purple-600 animate-ping shrink-0" />
              <p className="text-sm font-extrabold text-purple-950">
                {LOADING_STAGES[loadingStage]}
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-20 rounded-2xl bg-white/80 border border-purple-100 animate-pulse" />
              ))}
            </div>
          </div>
        )}

        {!loading && result && (
          <div className="space-y-6">
            {/* KPI Score Row with Retina Radial Gauges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`rounded-2xl p-5 border flex flex-col items-center justify-center ${difficultyColor(result.difficultyScore)}`}>
                <RadialScoreGauge
                  score={result.difficultyScore}
                  max={100}
                  invertTone={true}
                  size={104}
                  strokeWidth={9}
                  label="Keyword Difficulty"
                  sublabel={result.opportunityLabel}
                />
              </div>

              <div className="rounded-2xl p-5 border border-emerald-200 bg-emerald-50/70 text-emerald-950 flex flex-col items-center justify-center">
                <RadialScoreGauge
                  score={result.smallChannelSharePct}
                  max={100}
                  valueSuffix="%"
                  tone="emerald"
                  size={104}
                  strokeWidth={9}
                  label="Small-Channel Win"
                  sublabel="<50K sub share"
                />
              </div>

              <div className="rounded-2xl p-5 border border-purple-200 bg-purple-50/70 text-purple-950 flex flex-col justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700 block">
                  Median Top-10 Views
                </span>
                <div className="text-3xl font-black font-outfit mt-1 tabular-figures">
                  {formatCompact(result.medianTopViews)}
                </div>
                <span className="text-xs text-purple-800">Demand benchmark on page 1</span>
              </div>

              <div className="rounded-2xl p-5 border border-slate-200 bg-white text-slate-900 flex flex-col justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
                  Exact Title Saturation
                </span>
                <div className="text-3xl font-black font-outfit mt-1 tabular-figures">
                  {result.exactTitleMatchPct}%
                </div>
                <span className="text-xs text-slate-500">
                  {result.avgAgeDays !== null
                    ? `Avg age: ~${Math.max(1, Math.round(result.avgAgeDays / 30))} mo`
                    : "Live YouTube SERP"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <SaveToVideoPackButton
                compact
                label="Save Keyword & Suggests to Pack"
                toastMessage="Saved target keyword and YouTube Autocomplete phrases to Active Video Pack!"
                onSave={() => saveTags([result.keyword, ...suggestions.slice(0, 8)], result.keyword)}
              />
              <button
                type="button"
                onClick={handleExportSerpCsv}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-purple-300 hover:text-purple-700"
              >
                <FaDownload className="w-3 h-3" /> Export Top-10 CSV
              </button>
              <ShareResultCardButton
                badgeText="Live YouTube SERP Difficulty"
                headline={`"${result.keyword}" — ${result.difficultyScore}/100 (${result.opportunityLabel})`}
                subtitle={`Top-10 live search audit · ${result.smallChannelSharePct}% small-channel openings`}
                accent={result.difficultyScore <= 40 ? "emerald" : result.difficultyScore <= 65 ? "purple" : "amber"}
                filename={`serp-difficulty-${result.keyword.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}.png`}
                buttonLabel="Download SERP Card (PNG)"
                metrics={[
                  { label: "Difficulty Score", value: `${result.difficultyScore}/100` },
                  { label: "Small-Channel Share", value: `${result.smallChannelSharePct}%` },
                  { label: "Median Top-10 Views", value: formatCompact(result.medianTopViews) },
                ]}
              />
            </div>

            {/* Live YouTube Autocomplete Long-Tail Suggestions */}
            {suggestions.length > 0 && (
              <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <FaSearch className="text-purple-600" />
                    Live YouTube Autocomplete Long-Tails ({suggestions.length})
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Click any suggestion to run live SERP difficulty audit
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setKeyword(item);
                        void handleAnalyze(item);
                      }}
                      className="cursor-pointer rounded-full border border-purple-200 bg-purple-50/70 hover:bg-purple-600 hover:text-white px-3.5 py-1.5 text-xs font-bold text-purple-900 transition-colors"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Strategic Playbook */}
            <div className="rounded-3xl bg-purple-50/70 border border-purple-200 p-6 space-y-3">
              <h2 className="text-base font-black text-purple-950 font-outfit flex items-center gap-2">
                <FaLightbulb className="text-purple-600" />
                How to Outrank &ldquo;{result.keyword}&rdquo;
              </h2>
              <ul className="space-y-2 text-sm text-slate-800">
                {result.strategicAdvice.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <FaCheckCircle className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-3 text-xs font-bold">
                <Link
                  href={`/tools/ab-packaging-studio?topic=${encodeURIComponent(result.keyword)}`}
                  className="text-purple-700 hover:underline inline-flex items-center gap-1"
                >
                  Generate 3 A/B Titles for this Keyword <FaArrowRight className="w-3 h-3" />
                </Link>
                <Link
                  href={`/tools/youtube-tag-generator?topic=${encodeURIComponent(result.keyword)}`}
                  className="text-indigo-700 hover:underline inline-flex items-center gap-1"
                >
                  Generate Supporting SEO Tags <FaArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Live Top 10 SERP Breakdown */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-black text-slate-900 font-outfit">
                  Live Top-10 Ranking Videos for &ldquo;{result.keyword}&rdquo;
                </h3>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                  Source: {result.dataSource === "youtube-api" ? "YouTube Data API" : "Live Public SERP"}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {result.videos.map((video) => (
                  <div
                    key={video.videoId}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-black flex items-center justify-center">
                        #{video.rank}
                      </span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={video.thumbnail}
                        alt={video.title}
                        className="w-36 aspect-video rounded-xl object-cover border border-slate-200 bg-slate-900"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <a
                        href={`https://www.youtube.com/watch?v=${video.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm sm:text-base font-extrabold text-slate-900 hover:text-purple-700 leading-snug line-clamp-2 inline-flex items-center gap-1.5"
                      >
                        <span>{video.title}</span>
                        <FaExternalLinkAlt className="w-3 h-3 shrink-0 opacity-50" />
                      </a>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span className="font-bold text-slate-800">{video.channelTitle}</span>
                        <span>{formatCompact(video.views)} views</span>
                        {video.channelSubscribers !== null && (
                          <span>{formatCompact(video.channelSubscribers)} subs</span>
                        )}
                        <span>{video.publishedLabel}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {video.exactTitleMatch && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800">
                            Exact Title Match
                          </span>
                        )}
                        {video.smallChannelWin && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                            <FaFire className="w-2.5 h-2.5" /> Small-Channel Win
                          </span>
                        )}
                        {video.outlierRatio !== null && video.outlierRatio >= 2 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                            {video.outlierRatio}x Sub-to-View Breakout
                          </span>
                        )}

                        <Link
                          href={`/watch?v=${video.videoId}`}
                          className="ml-auto text-xs font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
                        >
                          <FaEye className="w-3 h-3" /> Video X-Ray
                        </Link>
                        <Link
                          href={`/tools/thumbnail-critique?v=${video.videoId}&title=${encodeURIComponent(video.title)}`}
                          className="text-xs font-bold text-indigo-700 hover:underline"
                        >
                          Critique Thumb
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
