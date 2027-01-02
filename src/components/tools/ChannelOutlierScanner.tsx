"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FaArrowRight,
  FaAt,
  FaBalanceScale,
  FaChartLine,
  FaCrown,
  FaDownload,
  FaExternalLinkAlt,
  FaEye,
  FaFire,
  FaImage,
  FaList,
  FaMagic,
  FaSearch,
  FaSortAmountDown,
  FaSpinner,
  FaThLarge,
  FaTrophy,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PresetPills from "@/components/ui/PresetPills";
import ErrorNotice from "@/components/ui/ErrorNotice";
import ToolEmptyState from "@/components/ui/ToolEmptyState";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import ShareResultCardButton from "@/components/tools/ShareResultCardButton";
import WorkflowBridgeCard from "@/components/tools/WorkflowBridgeCard";
import { useVideoPack } from "@/context/VideoPackContext";
import { useExport } from "@/hooks/useExport";
import { generateCSV } from "@/lib/utils";
import { saveHistory } from "@/lib/history";
import YouTubeApiAttribution from "@/components/ui/YouTubeApiAttribution";
import type {
  ChannelScanResult,
  ScannedChannelVideo,
} from "@/app/api/channel-outlier-scanner/route";

type SortMode = "outlier" | "views" | "newest";

const CHANNEL_PRESETS = [
  { label: "@mkbhd", handle: "@mkbhd" },
  { label: "@Veritasium", handle: "@veritasium" },
  { label: "@MrBeast", handle: "@MrBeast" },
  { label: "@AliAbdaal", handle: "@aliabdaal" },
];

const BATTLE_PRESETS = [
  { label: "@mkbhd vs @mrwhosetheboss", a: "@mkbhd", b: "@mrwhosetheboss" },
  { label: "@veritasium vs @markrober", a: "@veritasium", b: "@markrober" },
];

function computeMedianViews(videos: ScannedChannelVideo[]): number {
  if (videos.length === 0) return 0;
  const sorted = [...videos].map((v) => v.views).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function formatCompactCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatPublishedDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function fetchChannelScan(
  handleOrUrl: string,
  signal?: AbortSignal,
): Promise<{ data?: ChannelScanResult; error?: string }> {
  const res = await fetch(
    `/api/channel-outlier-scanner?handle=${encodeURIComponent(handleOrUrl.trim())}`,
    { signal },
  );
  const data: unknown = await res.json().catch(() => null);
  const record =
    data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  if (!res.ok || !record) {
    const errMsg =
      record && typeof record.error === "string" ? record.error : "";
    return { error: errMsg || "Could not scan that YouTube channel." };
  }
  if (
    !record.channel ||
    typeof record.channel !== "object" ||
    !Array.isArray(record.videos)
  ) {
    return { error: "Unexpected response format from channel scanner." };
  }
  return { data: record as unknown as ChannelScanResult };
}

function ChannelOutlierQuerySync({
  onStatus,
  onResult,
}: {
  onStatus: (trimmed: string | null, busy: boolean) => void;
  onResult: (data: ChannelScanResult | null, err: string) => void;
}) {
  const searchParams = useSearchParams();
  const urlHandle = (searchParams.get("handle") || searchParams.get("query") || "").trim();

  useEffect(() => {
    if (!urlHandle) return;
    const controller = new AbortController();

    Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return null;
        onStatus(urlHandle, true);
        return fetchChannelScan(urlHandle, controller.signal);
      })
      .then((res) => {
        if (!res || controller.signal.aborted) return;
        if (res.error) {
          onResult(null, res.error);
        } else {
          onResult(res.data || null, "");
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        onResult(null, "Failed to fetch channel uploads. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          onStatus(null, false);
        }
      });

    return () => controller.abort();
  }, [urlHandle, onStatus, onResult]);

  return null;
}

export default function ChannelOutlierScanner() {
  const [scannerMode, setScannerMode] = useState<"single" | "battle">("single");
  const [query, setQuery] = useState("");
  const [scanResult, setScanResult] = useState<ChannelScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [excludeShorts, setExcludeShorts] = useState(true);
  const [sortBy, setSortBy] = useState<SortMode>("outlier");
  const [tierFilter, setTierFilter] = useState<"all" | "2x" | "5x" | "flop">("all");
  const [viewMode, setViewMode] = useState<"list" | "wall">("list");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { downloadCsv } = useExport();

  // Head-to-head Channel Battle state
  const [battleA, setBattleA] = useState("@mkbhd");
  const [battleB, setBattleB] = useState("@mrwhosetheboss");
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleError, setBattleError] = useState("");
  const [battleResA, setBattleResA] = useState<ChannelScanResult | null>(null);
  const [battleResB, setBattleResB] = useState<ChannelScanResult | null>(null);

  const runChannelBattle = async (overrideA?: string, overrideB?: string) => {
    const hA = (overrideA ?? battleA).trim();
    const hB = (overrideB ?? battleB).trim();
    if (!hA || !hB) {
      setBattleError("Enter two YouTube @handles or channel URLs to compare head-to-head.");
      return;
    }
    setBattleLoading(true);
    setBattleError("");
    try {
      const [resA, resB] = await Promise.all([fetchChannelScan(hA), fetchChannelScan(hB)]);
      if (resA.error || !resA.data) {
        setBattleError(`Channel A (${hA}): ${resA.error || "Unable to scan"}`);
        return;
      }
      if (resB.error || !resB.data) {
        setBattleError(`Channel B (${hB}): ${resB.error || "Unable to scan"}`);
        return;
      }
      setBattleResA(resA.data);
      setBattleResB(resB.data);
    } catch {
      setBattleError("Network error while comparing both channels. Please retry.");
    } finally {
      setBattleLoading(false);
    }
  };

  const summarizeForBattle = (scan: ChannelScanResult) => {
    const longForm = scan.videos.filter((v) => !v.isShort);
    const pool = excludeShorts && longForm.length >= 3 ? longForm : scan.videos;
    const median = computeMedianViews(pool);
    const div = Math.max(1, median);
    const peak = pool.reduce((m, v) => Math.max(m, v.views / div), 0);
    const outliers = pool.filter((v) => v.views / div >= 2).length;
    // Normalize recent views to a 30-day cadence so daily uploaders vs monthly filmmakers compare fairly
    const dates = pool
      .map((v) => Date.parse(v.publishedAt))
      .filter((t) => Number.isFinite(t))
      .sort((a, b) => b - a);
    const spanDays =
      dates.length >= 2 ? Math.max(14, (dates[0] - dates[dates.length - 1]) / 86_400_000) : 30;
    const uploadsPerMonth = Math.max(0.5, Math.min(30, (pool.length / spanDays) * 30));
    const estMonthlyViews = Math.round(median * uploadsPerMonth);
    const estMonthlyRev = Math.round((estMonthlyViews / 1000) * 4.5);
    return { median, peak, outliers, estMonthlyRev, sampleSize: pool.length };
  };

  const { saveIdea, pack } = useVideoPack();

  const handleQueryStatus = useCallback((trimmed: string | null, busy: boolean) => {
    if (trimmed !== null) setQuery(trimmed);
    setLoading(busy);
    if (busy) setAvatarFailed(false);
  }, []);

  const handleQueryResult = useCallback(
    (data: ChannelScanResult | null, err: string) => {
      setError(err);
      setAvatarFailed(false);
      setScanResult(data);
    },
    [],
  );

  const handleScan = async (overrideHandle?: string) => {
    const target = (overrideHandle ?? query).trim();
    if (!target) {
      setError("Enter a YouTube @handle, channel URL, or UC... channel ID.");
      return;
    }

    setLoading(true);
    setError("");
    setAvatarFailed(false);

    try {
      const result = await fetchChannelScan(target);
      if (result.error) {
        setError(result.error);
        setScanResult(null);
        return;
      }

      if (result.data) {
        setScanResult(result.data);
        try {
          await saveHistory("channel-outlier-scanner", {
            handle: target,
            channelTitle: result.data.channel.title,
            videoCount: result.data.videos.length,
          });
        } catch {
          // Non-fatal
        }
      }
    } catch {
      setError("Network error while scanning channel. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const shortsCount = useMemo(() => {
    if (!scanResult) return 0;
    return scanResult.videos.filter((v) => v.isShort).length;
  }, [scanResult]);

  const analyzed = useMemo(() => {
    if (!scanResult) {
      return {
        medianViews: 0,
        items: [] as Array<ScannedChannelVideo & { multiplier: number }>,
        outlierCount: 0,
        peakMultiplier: 0,
        shortsOnlyFallback: false,
      };
    }

    const baseList = excludeShorts
      ? scanResult.videos.filter((v) => !v.isShort)
      : scanResult.videos;

    const shortsOnlyFallback =
      excludeShorts && baseList.length === 0 && scanResult.videos.length > 0;
    const effectiveList = baseList.length > 0 ? baseList : scanResult.videos;
    const medianViews = computeMedianViews(effectiveList);
    const divisor = Math.max(1, medianViews);

    const withMultiplier = effectiveList.map((video) => ({
      ...video,
      multiplier: video.views / divisor,
    }));

    const sorted = [...withMultiplier].sort((a, b) => {
      if (sortBy === "views") return b.views - a.views;
      if (sortBy === "newest") {
        const timeB = Date.parse(b.publishedAt || "");
        const timeA = Date.parse(a.publishedAt || "");
        return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
      }
      return b.multiplier - a.multiplier;
    });

    const outlierCount = withMultiplier.filter((v) => v.multiplier >= 2).length;
    const peakMultiplier = withMultiplier.reduce(
      (max, v) => (v.multiplier > max ? v.multiplier : max),
      0,
    );

    return {
      medianViews,
      items: sorted,
      outlierCount,
      peakMultiplier,
      shortsOnlyFallback,
    };
  }, [scanResult, excludeShorts, sortBy]);

  return (
    <ToolPageLayout
      title="Channel @Handle Outlier & Viral Multiplier Scanner"
      slug="channel-outlier-scanner"
      description="Scan any YouTube @handle or channel URL to compute median baseline views, pinpoint 2x–10x breakout outlier videos, and remix winning titles."
    >
      <Suspense fallback={null}>
        <ChannelOutlierQuerySync
          onStatus={handleQueryStatus}
          onResult={handleQueryResult}
        />
      </Suspense>
      <div className="space-y-8">
        {/* Mode Switcher: Single Scanner vs Head-to-Head Channel Battle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setScannerMode("single")}
            className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
              scannerMode === "single"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:border-purple-300"
            }`}
          >
            <FaFire className="w-3.5 h-3.5 text-amber-400" />
            <span>Single Channel Outlier Scan</span>
          </button>
          <button
            type="button"
            onClick={() => setScannerMode("battle")}
            className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
              scannerMode === "battle"
                ? "bg-purple-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:border-purple-300"
            }`}
          >
            <FaBalanceScale className="w-3.5 h-3.5" />
            <span>Compare 2 Channels (Head-to-Head Battle)</span>
          </button>
        </div>

        {scannerMode === "battle" && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-slate-900 font-outfit">
                  Head-to-Head Channel Battle (A vs B)
                </h2>
                <p className="text-xs text-slate-600">
                  Benchmark true median long-form views, breakout multiplier velocity, and estimated AdSense run-rate side by side.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BATTLE_PRESETS.map((bp) => (
                  <button
                    key={bp.label}
                    type="button"
                    onClick={() => {
                      setBattleA(bp.a);
                      setBattleB(bp.b);
                      void runChannelBattle(bp.a, bp.b);
                    }}
                    className="cursor-pointer px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100"
                  >
                    {bp.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runChannelBattle();
              }}
              className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto] items-center gap-3"
            >
              <Input
                value={battleA}
                onChange={(e) => setBattleA(e.target.value)}
                placeholder="Channel A (@mkbhd)"
                aria-label="Channel A handle"
              />
              <span className="text-center font-black text-xs uppercase tracking-widest text-purple-600">
                VS
              </span>
              <Input
                value={battleB}
                onChange={(e) => setBattleB(e.target.value)}
                placeholder="Channel B (@mrwhosetheboss)"
                aria-label="Channel B handle"
              />
              <Button type="submit" variant="cta" isLoading={battleLoading}>
                <FaTrophy className="mr-1.5" /> Compare
              </Button>
            </form>

            {battleError && <ErrorNotice message={battleError} onRetry={() => void runChannelBattle()} />}

            {battleResA && battleResB && (() => {
              const statA = summarizeForBattle(battleResA);
              const statB = summarizeForBattle(battleResB);
              const medianWinner = statA.median >= statB.median ? battleResA.channel.title : battleResB.channel.title;
              const rows = [
                {
                  label: "Subscribers",
                  a: formatCompactCount(battleResA.channel.subscribers),
                  b: formatCompactCount(battleResB.channel.subscribers),
                  winA: (battleResA.channel.subscribers || 0) >= (battleResB.channel.subscribers || 0),
                },
                {
                  label: "Median Long-Form Views",
                  a: formatCompactCount(statA.median),
                  b: formatCompactCount(statB.median),
                  winA: statA.median >= statB.median,
                },
                {
                  label: "Peak Outlier Multiplier",
                  a: `${statA.peak.toFixed(1)}x`,
                  b: `${statB.peak.toFixed(1)}x`,
                  winA: statA.peak >= statB.peak,
                },
                {
                  label: "2.0x+ Breakout Videos",
                  a: `${statA.outliers} / ${statA.sampleSize}`,
                  b: `${statB.outliers} / ${statB.sampleSize}`,
                  winA: statA.outliers >= statB.outliers,
                },
                {
                  label: "Est. Recent Run-Rate ($4.50 RPM)",
                  a: `$${statA.estMonthlyRev.toLocaleString()}`,
                  b: `$${statB.estMonthlyRev.toLocaleString()}`,
                  winA: statA.estMonthlyRev >= statB.estMonthlyRev,
                },
              ];
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 text-white p-4">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                        Median View Champion
                      </span>
                      <p className="text-lg font-black font-outfit">
                        {medianWinner} leads per-upload median reach
                      </p>
                    </div>
                    <ShareResultCardButton
                      badgeText="Channel Battle · 2027"
                      headline={`${battleResA.channel.title} vs ${battleResB.channel.title}`}
                      subtitle={`Median Views Winner: ${medianWinner}`}
                      accent="purple"
                      filename="youtube-channel-battle.png"
                      metrics={[
                        { label: `${battleResA.channel.title} Median`, value: formatCompactCount(statA.median) },
                        { label: `${battleResB.channel.title} Median`, value: formatCompactCount(statB.median) },
                        { label: "Peak Outlier", value: `${Math.max(statA.peak, statB.peak).toFixed(1)}x` },
                      ]}
                    />
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4 text-left font-extrabold text-slate-600">Metric</th>
                          <th className="py-3 px-4 text-center font-black text-purple-900">
                            {battleResA.channel.title}
                          </th>
                          <th className="py-3 px-4 text-center font-black text-indigo-900">
                            {battleResB.channel.title}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((r) => (
                          <tr key={r.label}>
                            <td className="py-3 px-4 font-semibold text-slate-700">{r.label}</td>
                            <td className={`py-3 px-4 text-center font-black ${r.winA ? "text-emerald-700 bg-emerald-50/50" : "text-slate-700"}`}>
                              {r.a} {r.winA ? "★" : ""}
                            </td>
                            <td className={`py-3 px-4 text-center font-black ${!r.winA ? "text-emerald-700 bg-emerald-50/50" : "text-slate-700"}`}>
                              {r.b} {!r.winA ? "★" : ""}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Input Card (Single Scan Mode) */}
        <div className={scannerMode === "single" ? "bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5" : "hidden"}>
          <PresetPills
            label="Scan sample channel"
            options={CHANNEL_PRESETS.map((p, idx) => ({ id: `preset-${idx}`, label: p.label }))}
            activeId={activePreset}
            onSelect={(id) => {
              const preset = CHANNEL_PRESETS[Number(id.replace("preset-", ""))];
              if (!preset) return;
              setActivePreset(id);
              setQuery(preset.handle);
              void handleScan(preset.handle);
            }}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleScan();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <FaAt
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActivePreset(null);
                }}
                placeholder="Paste @ChannelHandle or https://youtube.com/@mkbhd"
                aria-label="YouTube channel handle or URL"
                className="pl-10"
              />
            </div>
            <Button type="submit" disabled={loading} className="shrink-0">
              {loading ? (
                <>
                  <FaSpinner className="mr-2 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <FaSearch className="mr-2" />
                  Scan Outliers
                </>
              )}
            </Button>
          </form>
        </div>

        {scannerMode === "single" && error && <ErrorNotice message={error} onRetry={() => void handleScan()} />}

        {scannerMode === "single" && !scanResult && !loading && !error && (
          <ToolEmptyState
            icon={<FaFire />}
            title="Scan any YouTube channel's recent uploads"
            description="Calculates true median views (not inflated mean averages) and flags every video scoring 2.0x or higher against that baseline."
          />
        )}

        {scannerMode === "single" && scanResult && (
          <div className="space-y-6">
            {/* Channel Header & Metrics */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="flex items-center gap-4 min-w-0">
                  {scanResult.channel.avatar && !avatarFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={scanResult.channel.avatar}
                      alt={scanResult.channel.title}
                      onError={() => setAvatarFailed(true)}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-black text-xl shrink-0">
                      {(scanResult.channel.title || "YT").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 font-outfit truncate">
                        {scanResult.channel.title}
                      </h2>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          scanResult.dataSource === "youtube-api"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {scanResult.dataSource === "youtube-api"
                          ? `YouTube API (${scanResult.quotaUnitsEstimated} quota units)`
                          : "Public RSS XML Fallback"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-purple-700 font-semibold mt-0.5">
                      {scanResult.channel.handle}
                      {scanResult.channel.subscribers !== null &&
                        ` · ${formatCompactCount(scanResult.channel.subscribers)} subscribers`}
                      {scanResult.channel.totalViews !== null &&
                        ` · ${formatCompactCount(scanResult.channel.totalViews)} channel views`}
                    </p>
                  </div>
                </div>

                <Link
                  href="/tools/youtube-outlier-calculator"
                  className="text-xs font-bold text-slate-600 hover:text-purple-700 inline-flex items-center gap-1 shrink-0"
                >
                  Open Manual Outlier Ratio Calculator <FaArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {scanResult.note && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-medium text-amber-900">
                  {scanResult.note}
                </div>
              )}

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Channel Median Views
                  </span>
                  <span className="text-lg xl:text-xl font-black text-slate-900 font-outfit tabular-nums block leading-snug mt-0.5 break-all sm:break-normal">
                    {analyzed.medianViews.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    Baseline across {analyzed.items.length} videos
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                    Breakout Outliers (&ge;2.0x)
                  </span>
                  <span className="text-lg xl:text-xl font-black text-emerald-800 font-outfit tabular-nums block leading-snug mt-0.5">
                    {analyzed.outlierCount}
                  </span>
                  <span className="text-[11px] text-emerald-700 block mt-0.5">
                    High-demand topic signals
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">
                    Top Outlier Multiplier
                  </span>
                  <span className="text-lg xl:text-xl font-black text-amber-900 font-outfit tabular-nums block leading-snug mt-0.5">
                    {analyzed.peakMultiplier.toFixed(1)}x
                  </span>
                  <span className="text-[11px] text-amber-800 block mt-0.5">
                    vs channel median
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800 block">
                    Uploads Fetched
                  </span>
                  <span className="text-lg xl:text-xl font-black text-purple-900 font-outfit tabular-nums block leading-snug mt-0.5">
                    {scanResult.videos.length}
                  </span>
                  <span className="text-[11px] text-purple-800 block mt-0.5">
                    {shortsCount} Short{shortsCount === 1 ? "" : "s"} detected
                  </span>
                </div>
              </div>

              {/* Controls: Exclude Shorts Toggle + Tier Filters + View Mode + CSV Export */}
              <div className="flex flex-col gap-3 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={excludeShorts}
                      onChange={(e) => setExcludeShorts(e.target.checked)}
                      className="w-4 h-4 rounded accent-purple-600 cursor-pointer"
                    />
                    <span className="text-sm font-bold text-slate-800">
                      Exclude Shorts (&le;60s)
                    </span>
                    {shortsCount > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {analyzed.shortsOnlyFallback
                          ? "Only Shorts found — showing all"
                          : excludeShorts
                            ? `${shortsCount} hidden`
                            : `${shortsCount} included`}
                      </span>
                    )}
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 inline-flex items-center gap-1 mr-1">
                      <FaSortAmountDown className="w-3 h-3" /> Sort:
                    </span>
                    {(
                      [
                        { id: "outlier", label: "Outlier Score" },
                        { id: "views", label: "Views" },
                        { id: "newest", label: "Newest" },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSortBy(option.id)}
                        className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          sortBy === option.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Outlier Filter Pills + Wall/List Toggle + CSV */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ["all", `All (${analyzed.items.length})`],
                        ["2x", `2x+ Outliers (${analyzed.items.filter((v) => v.multiplier >= 2).length})`],
                        ["5x", `5x+ Mega (${analyzed.items.filter((v) => v.multiplier >= 5).length})`],
                        ["flop", `<0.5x Underperformers (${analyzed.items.filter((v) => v.multiplier < 0.5).length})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTierFilter(id)}
                        className={`cursor-pointer px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                          tierFilter === id
                            ? "bg-purple-600 text-white border-purple-600"
                            : "bg-white text-slate-700 border-slate-200 hover:border-purple-300"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setViewMode("list")}
                        className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          viewMode === "list" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                        }`}
                      >
                        <FaList className="w-3 h-3" /> List
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode("wall")}
                        className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          viewMode === "wall" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                        }`}
                      >
                        <FaThLarge className="w-3 h-3" /> Thumbnail Wall
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const csv = generateCSV(
                          analyzed.items.map((v) => ({
                            Title: v.title,
                            Views: v.views,
                            MedianBaseline: analyzed.medianViews,
                            Multiplier: `${v.multiplier.toFixed(2)}x`,
                            Published: formatPublishedDate(v.publishedAt),
                            Duration: v.durationFormatted,
                            URL: v.url,
                          })),
                          ["Title", "Views", "MedianBaseline", "Multiplier", "Published", "Duration", "URL"],
                        );
                        downloadCsv(
                          `outliers-${(scanResult.channel.handle || "channel").replace(/[^a-z0-9]+/gi, "-")}.csv`,
                          csv,
                        );
                      }}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-purple-300 hover:text-purple-700"
                    >
                      <FaDownload className="w-3 h-3" /> CSV
                    </button>
                  </div>
                </div>
              </div>

              {/* SVG Outlier Velocity Chart (Recent Uploads vs Median Baseline) */}
              {analyzed.items.length >= 3 && (() => {
                const chartItems = [...analyzed.items]
                  .sort((a, b) => Date.parse(a.publishedAt || "") - Date.parse(b.publishedAt || ""))
                  .slice(-16);
                const maxViews = Math.max(analyzed.medianViews * 2, ...chartItems.map((v) => v.views), 1);
                const medianY = 120 - Math.round((analyzed.medianViews / maxViews) * 100);
                return (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                      <span className="font-extrabold text-slate-800 uppercase tracking-wider">
                        Recent Upload Distribution vs Median Baseline ({formatCompactCount(analyzed.medianViews)})
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">
                        Green/Amber = 2x+ Breakout Outliers
                      </span>
                    </div>
                    <svg viewBox="0 0 640 140" className="w-full h-36 overflow-visible" role="img" aria-label="Channel upload outlier bar chart">
                      {/* Median reference line */}
                      <line
                        x1="0"
                        y1={medianY}
                        x2="640"
                        y2={medianY}
                        stroke="#7c3aed"
                        strokeWidth="1.5"
                        strokeDasharray="6 4"
                      />
                      <text x="4" y={Math.max(12, medianY - 5)} fill="#7c3aed" fontSize="10" fontWeight="700">
                        1.0x Median ({formatCompactCount(analyzed.medianViews)})
                      </text>
                      {chartItems.map((item, idx) => {
                        const slotW = 640 / chartItems.length;
                        const barW = Math.max(10, slotW - 8);
                        const barH = Math.max(4, Math.round((item.views / maxViews) * 100));
                        const x = idx * slotW + 4;
                        const y = 120 - barH;
                        const fill =
                          item.multiplier >= 5
                            ? "#f59e0b"
                            : item.multiplier >= 2
                              ? "#10b981"
                              : item.multiplier < 0.5
                                ? "#94a3b8"
                                : "#6366f1";
                        return (
                          <g key={item.id}>
                            <rect x={x} y={y} width={barW} height={barH} rx="4" fill={fill}>
                              <title>{`${item.title} — ${item.views.toLocaleString()} views (${item.multiplier.toFixed(1)}x)`}</title>
                            </rect>
                            {item.multiplier >= 2 && (
                              <text
                                x={x + barW / 2}
                                y={Math.max(10, y - 4)}
                                textAnchor="middle"
                                fill="#0f172a"
                                fontSize="9"
                                fontWeight="800"
                              >
                                {item.multiplier.toFixed(1)}x
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                );
              })()}
            </div>

            {/* Video Outlier Rows / Thumbnail Wall */}
            {(() => {
              const filteredItems = analyzed.items.filter((v) => {
                if (tierFilter === "2x") return v.multiplier >= 2;
                if (tierFilter === "5x") return v.multiplier >= 5;
                if (tierFilter === "flop") return v.multiplier < 0.5;
                return true;
              });

              if (filteredItems.length === 0) {
                return (
                  <ToolEmptyState
                    icon={<FaFire />}
                    title="No videos match this outlier filter"
                    description="Switch back to All uploads above to view the complete channel breakdown."
                  />
                );
              }

              if (viewMode === "wall") {
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredItems.map((video) => {
                      const isMega = video.multiplier >= 5;
                      const isOut = video.multiplier >= 2;
                      return (
                        <article
                          key={video.id}
                          className={`rounded-2xl overflow-hidden bg-white border shadow-2xs flex flex-col ${
                            isMega ? "border-amber-300" : isOut ? "border-emerald-300" : "border-slate-200"
                          }`}
                        >
                          <div className="relative aspect-video bg-slate-900">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={video.thumbnail || "/placeholder-thumbnail.svg"}
                              alt={video.title}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-black shadow ${
                                isMega
                                  ? "bg-amber-500 text-slate-950"
                                  : isOut
                                    ? "bg-emerald-600 text-white"
                                    : "bg-slate-900/85 text-white"
                              }`}
                            >
                              {video.multiplier.toFixed(1)}x
                            </span>
                            <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                              {video.durationFormatted}
                            </span>
                          </div>
                          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                            <div>
                              <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2 leading-snug">
                                {video.title}
                              </h3>
                              <p className="text-xs text-slate-500 mt-1">
                                {formatCompactCount(video.views)} views · {formatPublishedDate(video.publishedAt)}
                              </p>
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-extrabold pt-2 border-t border-slate-100">
                              <Link href={`/watch?v=${encodeURIComponent(video.id)}`} className="text-purple-700 hover:underline">
                                Video X-Ray
                              </Link>
                              <Link href={`/tools/thumbnail-critique?v=${encodeURIComponent(video.id)}&title=${encodeURIComponent(video.title)}`} className="text-indigo-700 hover:underline">
                                Critique
                              </Link>
                              <Link href={`/tools/youtube-title-generator?topic=${encodeURIComponent(video.title)}`} className="text-emerald-700 hover:underline">
                                Remix
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              }

              return (
            <div className="space-y-3">
              {filteredItems.map((video) => {
                const isMegaOutlier = video.multiplier >= 5;
                const isOutlier = video.multiplier >= 2;
                const multiplierText = `${video.multiplier.toFixed(1)}x`;
                const isSaved = pack.titleVariants.includes(video.title);

                return (
                  <div
                    key={video.id}
                    className={`rounded-2xl p-4 sm:p-5 border transition-all bg-white shadow-2xs ${
                      isMegaOutlier
                        ? "border-amber-300 ring-1 ring-amber-200/70"
                        : isOutlier
                          ? "border-emerald-300 ring-1 ring-emerald-200/60"
                          : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col md:flex-row gap-4 items-start">
                      {/* Thumbnail */}
                      <div className="relative w-full md:w-52 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={video.thumbnail || "/placeholder-thumbnail.svg"}
                          alt={video.title}
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallbackApplied) return;
                            e.currentTarget.dataset.fallbackApplied = "1";
                            e.currentTarget.src = "/placeholder-thumbnail.svg";
                          }}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
                          {video.durationFormatted}
                        </span>
                        {video.isShort && (
                          <span className="absolute top-1.5 left-1.5 bg-rose-600 text-white text-[10px] font-black uppercase px-1.5 py-0.5 rounded">
                            Short
                          </span>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 space-y-2.5 w-full">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                              isMegaOutlier
                                ? "bg-amber-100 text-amber-900 border-amber-300"
                                : isOutlier
                                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                  : "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {isMegaOutlier ? (
                              <FaCrown className="w-3.5 h-3.5 text-amber-600" />
                            ) : isOutlier ? (
                              <FaFire className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <FaChartLine className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            <span>
                              {multiplierText} {isOutlier ? "Outlier" : "Baseline"}
                            </span>
                          </span>

                          <div className="flex items-center gap-3 text-xs text-slate-600 font-semibold">
                            <span className="text-slate-900 font-extrabold">
                              {video.views.toLocaleString()} views
                            </span>
                            {video.publishedAt && <span>{formatPublishedDate(video.publishedAt)}</span>}
                          </div>
                        </div>

                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                          {video.title}
                        </h3>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            href={`/tools/youtube-title-generator?topic=${encodeURIComponent(video.title)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors shadow-2xs"
                          >
                            <FaMagic className="w-3 h-3" />
                            <span>Remix This Title</span>
                          </Link>

                          <Link
                            href={`/watch?v=${encodeURIComponent(video.id)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition-colors"
                          >
                            <FaEye className="w-3 h-3" />
                            <span>Video X-Ray</span>
                          </Link>

                          <Link
                            href={`/tools/thumbnail-critique?v=${encodeURIComponent(video.id)}&title=${encodeURIComponent(video.title)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                          >
                            <FaImage className="w-3 h-3 text-pink-600" />
                            <span>Critique Thumbnail</span>
                          </Link>

                          <SaveToVideoPackButton
                            compact
                            label="Save Angle"
                            isAlreadySaved={isSaved}
                            toastMessage="Saved outlier angle to Active Video Pack!"
                            onSave={() =>
                              saveIdea({
                                title: video.title,
                                topic: video.title,
                                notes: `Outlier Inspiration (${multiplierText} · ${video.views.toLocaleString()} views on ${scanResult.channel.title})`,
                              })
                            }
                          />

                          <a
                            href={video.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-purple-700"
                          >
                            <span>Watch</span>
                            <FaExternalLinkAlt className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
              );
            })()}

            <WorkflowBridgeCard
              subtitle={`Turn ${scanResult.channel.title}'s winning topics into AdSense projections, custom titles, or sponsorship rate benchmarks.`}
              actions={[
                {
                  href: `/tools/youtube-earnings-calculator?handle=${encodeURIComponent(scanResult.channel.handle || scanResult.channel.title)}`,
                  label: "Estimate Channel AdSense Pay",
                  description: "Project monthly and yearly RPM revenue for this channel handle.",
                },
                {
                  href: `/tools/youtube-title-generator?topic=${encodeURIComponent(analyzed.items[0]?.title || scanResult.videos[0]?.title || scanResult.channel.title)}`,
                  label: "Generate Titles From Top Outlier",
                  description: "Remix this channel's #1 breakout topic into 10 clickable title hooks.",
                },
                {
                  href: "/tools/youtube-sponsorship-calculator",
                  label: "Price Channel Sponsorships",
                  description: "Benchmark fair integration pricing based on median views per upload.",
                },
              ]}
            />
          </div>
        )}

        <YouTubeApiAttribution />
      </div>
    </ToolPageLayout>
  );
}
