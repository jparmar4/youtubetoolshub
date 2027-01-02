"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaDownload,
  FaExternalLinkAlt,
  FaEye,
  FaFilter,
  FaFire,
  FaPlus,
  FaSearch,
  FaSyncAlt,
  FaTimes,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ErrorNotice from "@/components/ui/ErrorNotice";
import SaveToVideoPackButton from "@/components/video-pack/SaveToVideoPackButton";
import { useExport } from "@/hooks/useExport";
import { useVideoPack } from "@/context/VideoPackContext";
import { generateCSV } from "@/lib/utils";
import type { NicheOutlierVideo } from "@/app/api/niche-outliers/route";

const WATCHLIST_KEY = "yth_competitor_watchlist_v1";

interface NicheMeta {
  id: string;
  label: string;
  description: string;
  channelCount: number;
}

interface NicheOutliersResponse {
  niche: { id: string; label: string; description: string };
  niches: NicheMeta[];
  channelsScanned: number;
  totalOutliers: number;
  videos: NicheOutlierVideo[];
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

const DEFAULT_NICHES = [
  { id: "ai-tech", label: "AI & Tech Reviews" },
  { id: "finance-business", label: "Personal Finance & Business" },
  { id: "creator-growth", label: "YouTube Growth & Filmmaking" },
  { id: "coding-dev", label: "Coding & Software Engineering" },
  { id: "science-doc", label: "Science & Video Essays" },
  { id: "fitness-health", label: "Fitness & Performance" },
];

function extractTitleBlueprint(rawTitle: string): string {
  return rawTitle
    .replace(/\$[\d,.]+[kKmMbB]?/g, "[$Amount]")
    .replace(/\b202\d\b/g, "[Year]")
    .replace(/\b\d+\s*(days?|hours?|minutes?|weeks?|months?|years?)\b/gi, "[Timeframe]")
    .replace(/\b\d+[\d,.]*[kKmMbB]?\+?\b/g, "[Number]")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export default function NicheOutlierExplorer() {
  const [selectedNiche, setSelectedNiche] = useState("ai-tech");
  const [minRatio, setMinRatio] = useState(1.5);
  const [excludeShorts, setExcludeShorts] = useState(true);
  const [topicQuery, setTopicQuery] = useState("");
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [smallChannelOnly, setSmallChannelOnly] = useState(false);
  const [daysWindow, setDaysWindow] = useState<0 | 7 | 30 | 90>(0);
  const [titleFilter, setTitleFilter] = useState("");
  const [sortBy, setSortBy] = useState<"ratio" | "views" | "newest">("ratio");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<NicheOutliersResponse | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [newWatchHandle, setNewWatchHandle] = useState("");
  const { downloadCsv } = useExport();
  const { pack, saveIdea } = useVideoPack();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WATCHLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          Promise.resolve().then(() =>
            setWatchlist(parsed.filter((s): s is string => typeof s === "string").slice(0, 10)),
          );
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistWatchlist = (next: string[]) => {
    setWatchlist(next);
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const handleAddWatchHandle = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newWatchHandle.trim().replace(/^https?:\/\/(www\.)?youtube\.com\//i, "");
    if (!cleaned) return;
    const normalized = cleaned.startsWith("@") ? cleaned : `@${cleaned.replace(/^@+/, "")}`;
    if (!watchlist.some((h) => h.toLowerCase() === normalized.toLowerCase())) {
      persistWatchlist([normalized, ...watchlist].slice(0, 10));
    }
    setNewWatchHandle("");
  };

  const buildApiUrl = useCallback(
    (
      nicheId: string,
      ratioFloor: number,
      skipShorts: boolean,
      q: string,
      smallOnly: boolean,
      days: number,
    ) => {
      const qs = new URLSearchParams({
        niche: nicheId,
        minRatio: String(ratioFloor),
        excludeShorts: skipShorts ? "true" : "false",
      });
      if (q.trim()) qs.set("q", q.trim());
      if (smallOnly) qs.set("maxSubs", "50000");
      if (days > 0) qs.set("days", String(days));
      return `/api/niche-outliers?${qs.toString()}`;
    },
    [],
  );

  const loadOutliers = useCallback(
    async (
      nicheId: string,
      ratioFloor: number,
      skipShorts: boolean,
      q = activeSearchQuery,
      smallOnly = smallChannelOnly,
      days = daysWindow,
    ) => {
      setLoading(true);
      setError("");
      try {
        const resp = await fetch(buildApiUrl(nicheId, ratioFloor, skipShorts, q, smallOnly, days));
        const json = await resp.json().catch(() => null);
        if (!resp.ok || !json || json.error) {
          setError(json?.error || "Could not load niche outliers right now.");
          return;
        }
        setData(json as NicheOutliersResponse);
      } catch {
        setError("Network error while fetching live niche outliers.");
      } finally {
        setLoading(false);
      }
    },
    [activeSearchQuery, smallChannelOnly, daysWindow, buildApiUrl],
  );

  useEffect(() => {
    let cancelled = false;
    fetch(
      buildApiUrl(
        selectedNiche,
        minRatio,
        excludeShorts,
        activeSearchQuery,
        smallChannelOnly,
        daysWindow,
      ),
    )
      .then(async (resp) => {
        const json = await resp.json().catch(() => null);
        if (cancelled) return;
        if (!resp.ok || !json || json.error) {
          setError(json?.error || "Could not load niche outliers right now.");
          return;
        }
        setError("");
        setData(json as NicheOutliersResponse);
      })
      .catch(() => {
        if (!cancelled) setError("Network error while fetching live niche outliers.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedNiche, minRatio, excludeShorts, activeSearchQuery, smallChannelOnly, daysWindow, buildApiUrl]);

  const sortedVideos = [...(data?.videos || [])]
    .filter((v) => {
      const q = titleFilter.trim().toLowerCase();
      if (!q) return true;
      return v.title.toLowerCase().includes(q) || v.channelTitle.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (sortBy === "views") return b.views - a.views;
      if (sortBy === "newest") return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
      return b.outlierRatio - a.outlierRatio;
    });

  const handleExportCsv = () => {
    const csv = generateCSV(
      sortedVideos.map((v) => ({
        Title: v.title,
        Channel: v.channelTitle,
        Views: v.views,
        ChannelMedian: v.channelMedianViews,
        OutlierRatio: `${v.outlierRatio}x`,
        Published: v.publishedAt,
        URL: v.url,
      })),
      ["Title", "Channel", "Views", "ChannelMedian", "OutlierRatio", "Published", "URL"],
    );
    downloadCsv(`niche-outliers-${selectedNiche}.csv`, csv);
  };

  const nicheTabs = data?.niches?.length ? data.niches : DEFAULT_NICHES;

  return (
    <ToolPageLayout
      title="Multi-Channel YouTube Niche Outlier Explorer"
      slug="youtube-niche-outlier-explorer"
      description="Discover breakout 1.5x–10x outlier videos across top benchmark channels in 6 high-RPM niches—free, live, and with zero login or paid extensions."
    >
      <div className="space-y-6">
        {/* Niche Switcher & Filters */}
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200 shadow-sm space-y-5">
          {/* Live Topic & Small-Channel Outlier Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setLoading(true);
              setActiveSearchQuery(topicQuery.trim());
            }}
            className="flex flex-col sm:flex-row gap-2.5 pb-4 border-b border-slate-100"
          >
            <div className="relative flex-1">
              <FaSearch className="w-3.5 h-3.5 text-purple-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                placeholder="Search ANY topic for live breakout outliers (e.g., 'notion setup', 'ai agents', 'home studio')..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:bg-white focus:border-purple-500 focus:outline-none"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-extrabold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={smallChannelOnly}
                onChange={(e) => {
                  setSmallChannelOnly(e.target.checked);
                  if (activeSearchQuery) setLoading(true);
                }}
                className="rounded accent-emerald-600"
              />
              <span>Small Channels (&lt;50K Subs)</span>
            </label>
            <button
              type="submit"
              className="btn-3d-primary cursor-pointer px-4 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap"
            >
              Find Outliers
            </button>
            {activeSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setTopicQuery("");
                  setActiveSearchQuery("");
                  setLoading(true);
                }}
                className="cursor-pointer px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Reset
              </button>
            )}
          </form>

          <div className="flex flex-wrap gap-2">
            {nicheTabs.map((niche) => (
              <button
                key={niche.id}
                type="button"
                onClick={() => {
                  setActiveSearchQuery("");
                  setTopicQuery("");
                  setLoading(true);
                  setSelectedNiche(niche.id);
                }}
                className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  !activeSearchQuery && selectedNiche === niche.id
                    ? "bg-purple-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {niche.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 inline-flex items-center gap-1.5">
                <FaFilter className="w-3 h-3" /> Min Multiplier:
              </span>
              {[1.25, 1.5, 2.0, 3.0].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setMinRatio(val);
                  }}
                  className={`cursor-pointer px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    minRatio === val
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-white border-slate-200 text-slate-700 hover:border-purple-300"
                  }`}
                >
                  {val}x+
                </button>
              ))}
              <span className="text-xs font-bold text-slate-400 ml-1">Window:</span>
              {([0, 7, 30, 90] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setDaysWindow(d);
                  }}
                  className={`cursor-pointer px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
                    daysWindow === d
                      ? "bg-purple-600 border-purple-600 text-white"
                      : "bg-white border-slate-200 text-slate-700 hover:border-purple-300"
                  }`}
                >
                  {d === 0 ? "All" : `${d}d`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer mr-1">
                <input
                  type="checkbox"
                  checked={excludeShorts}
                  onChange={(e) => {
                    setLoading(true);
                    setExcludeShorts(e.target.checked);
                  }}
                  className="rounded accent-purple-600"
                />
                Exclude Shorts
              </label>
              <label className="text-xs font-bold text-slate-500">Sort:</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "ratio" | "views" | "newest")}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-purple-500 focus:outline-none"
              >
                <option value="ratio">Highest Outlier Multiplier</option>
                <option value="views">Most Views</option>
                <option value="newest">Newest Uploads</option>
              </select>
              <button
                type="button"
                onClick={() => void loadOutliers(selectedNiche, minRatio, excludeShorts)}
                className="cursor-pointer p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Refresh niche feed"
              >
                <FaSyncAlt className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Keyword Filter + Custom Competitor Watchlist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div className="relative">
              <FaSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={titleFilter}
                onChange={(e) => setTitleFilter(e.target.value)}
                placeholder="Filter outlier titles or channel names..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 focus:border-purple-500 focus:outline-none"
              />
            </div>
            <form onSubmit={handleAddWatchHandle} className="flex items-center gap-2">
              <input
                type="text"
                value={newWatchHandle}
                onChange={(e) => setNewWatchHandle(e.target.value)}
                placeholder="Pin competitor @handle to watchlist..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-purple-500 focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer inline-flex items-center gap-1 rounded-xl bg-slate-900 hover:bg-purple-700 text-white px-3 py-2 text-xs font-bold"
              >
                <FaPlus className="w-2.5 h-2.5" /> Pin
              </button>
            </form>
          </div>

          {watchlist.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold text-slate-500 uppercase tracking-wider text-[11px]">
                Pinned Watchlist:
              </span>
              {watchlist.map((handle) => (
                <span
                  key={handle}
                  className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 font-bold text-purple-800"
                >
                  <Link
                    href={`/tools/channel-outlier-scanner?handle=${encodeURIComponent(handle)}`}
                    className="hover:underline"
                  >
                    {handle} →
                  </Link>
                  <button
                    type="button"
                    onClick={() => persistWatchlist(watchlist.filter((h) => h !== handle))}
                    aria-label={`Remove ${handle}`}
                    className="cursor-pointer opacity-60 hover:opacity-100"
                  >
                    <FaTimes className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && <ErrorNotice message={error} onRetry={() => void loadOutliers(selectedNiche, minRatio, excludeShorts)} />}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-slate-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : sortedVideos.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3">
            <p className="text-base font-bold text-slate-900">
              No videos exceeded {minRatio}x median views in this niche snapshot.
            </p>
            <p className="text-sm text-slate-600">
              Lower the multiplier filter to 1.25x or inspect any specific channel directly in the{" "}
              <Link href="/tools/channel-outlier-scanner" className="text-purple-700 font-bold underline">
                Channel @Handle Outlier Scanner
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{sortedVideos.length}</strong> breakout videos from{" "}
                {data?.channelsScanned || 0} live benchmark channels in{" "}
                <strong className="text-purple-700">{data?.niche.label}</strong>
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-purple-300 hover:text-purple-700"
                >
                  <FaDownload className="w-3 h-3" /> Export CSV
                </button>
                <Link
                  href="/tools/channel-outlier-scanner"
                  className="text-purple-700 hover:underline inline-flex items-center gap-1"
                >
                  Scan any custom @handle <FaArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Winning Title Blueprint Extractor */}
            {sortedVideos.length >= 2 && (
              <div className="rounded-2xl border border-purple-200/80 bg-gradient-to-r from-purple-50 via-white to-indigo-50 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-800">
                      Auto-Extracted Winning Title Blueprints
                    </h3>
                    <p className="text-xs text-slate-600">
                      Fill-in-the-blank formulas modeled directly from the top breakout videos below.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {Array.from(
                    new Map(
                      sortedVideos
                        .slice(0, 8)
                        .map((v) => [extractTitleBlueprint(v.title), v] as const),
                    ).entries(),
                  )
                    .slice(0, 4)
                    .map(([formula, vid]) => (
                      <div
                        key={vid.videoId}
                        className="flex items-center justify-between gap-3 rounded-xl bg-white border border-purple-200/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase text-emerald-700">
                            {vid.outlierRatio}x Formula
                          </span>
                          <p className="text-xs font-bold text-slate-900 line-clamp-1">{formula}</p>
                        </div>
                        <Link
                          href={`/tools/ab-packaging-studio?topic=${encodeURIComponent(formula)}`}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold whitespace-nowrap"
                        >
                          Remix →
                        </Link>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedVideos.map((video) => (
                <article
                  key={video.videoId}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-purple-300 transition-all overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={video.thumbnail}
                      alt={video.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black shadow-md ${
                        video.outlierRatio >= 3
                          ? "bg-emerald-600 text-white"
                          : "bg-purple-600 text-white"
                      }`}
                    >
                      <FaFire className="w-3 h-3" /> {video.outlierRatio}x Outlier
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-extrabold text-slate-900 hover:text-purple-700 leading-snug line-clamp-2 inline-flex items-start gap-1"
                      >
                        <span>{video.title}</span>
                        <FaExternalLinkAlt className="w-2.5 h-2.5 shrink-0 mt-1 opacity-50" />
                      </a>
                      <p className="text-xs font-semibold text-slate-500 flex items-center justify-between gap-2">
                        <span className="truncate">{video.channelTitle}</span>
                        {typeof video.channelSubscribers === "number" && video.channelSubscribers > 0 && (
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold">
                            {formatCompact(video.channelSubscribers)} subs
                          </span>
                        )}
                      </p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-black text-slate-900">
                          {formatCompact(video.views)} views
                        </span>
                        <span className="text-slate-500">
                          vs {formatCompact(video.channelMedianViews)} median
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold">
                      <Link
                        href={`/watch?v=${video.videoId}`}
                        className="text-purple-700 hover:underline inline-flex items-center gap-1"
                      >
                        <FaEye className="w-3 h-3" /> Video X-Ray
                      </Link>
                      <Link
                        href={`/tools/thumbnail-critique?v=${video.videoId}&title=${encodeURIComponent(video.title)}`}
                        className="text-indigo-700 hover:underline"
                      >
                        Critique Thumb
                      </Link>
                      <Link
                        href={`/tools/ab-packaging-studio?topic=${encodeURIComponent(video.title)}`}
                        className="text-emerald-700 hover:underline"
                      >
                        Remix Title
                      </Link>
                      <SaveToVideoPackButton
                        compact
                        label="Save"
                        isAlreadySaved={pack.titleVariants.includes(video.title)}
                        toastMessage="Saved niche outlier angle to Active Video Pack!"
                        onSave={() =>
                          saveIdea({
                            title: video.title,
                            topic: video.title,
                            notes: `Niche Outlier (${video.outlierRatio}x on ${video.channelTitle}, ${formatCompact(video.views)} views)`,
                          })
                        }
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
