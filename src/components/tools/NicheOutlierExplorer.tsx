"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaExternalLinkAlt,
  FaEye,
  FaFilter,
  FaFire,
  FaSyncAlt,
} from "react-icons/fa";
import ToolPageLayout from "@/components/tools/ToolPageLayout";
import ErrorNotice from "@/components/ui/ErrorNotice";
import type { NicheOutlierVideo } from "@/app/api/niche-outliers/route";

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

export default function NicheOutlierExplorer() {
  const [selectedNiche, setSelectedNiche] = useState("ai-tech");
  const [minRatio, setMinRatio] = useState(1.5);
  const [sortBy, setSortBy] = useState<"ratio" | "views" | "newest">("ratio");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState<NicheOutliersResponse | null>(null);

  const loadOutliers = useCallback(async (nicheId: string, ratioFloor: number) => {
    setLoading(true);
    setError("");
    try {
      const resp = await fetch(
        `/api/niche-outliers?niche=${encodeURIComponent(nicheId)}&minRatio=${encodeURIComponent(
          String(ratioFloor),
        )}`,
      );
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
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/niche-outliers?niche=${encodeURIComponent(selectedNiche)}&minRatio=${encodeURIComponent(
        String(minRatio),
      )}`,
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
  }, [selectedNiche, minRatio]);

  const sortedVideos = [...(data?.videos || [])].sort((a, b) => {
    if (sortBy === "views") return b.views - a.views;
    if (sortBy === "newest") return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    return b.outlierRatio - a.outlierRatio;
  });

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
          <div className="flex flex-wrap gap-2">
            {nicheTabs.map((niche) => (
              <button
                key={niche.id}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setSelectedNiche(niche.id);
                }}
                className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  selectedNiche === niche.id
                    ? "bg-purple-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {niche.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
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
            </div>

            <div className="flex items-center gap-2">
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
                onClick={() => void loadOutliers(selectedNiche, minRatio)}
                className="cursor-pointer p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Refresh niche feed"
              >
                <FaSyncAlt className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </div>

        {error && <ErrorNotice message={error} onRetry={() => void loadOutliers(selectedNiche, minRatio)} />}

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
              <Link
                href="/tools/channel-outlier-scanner"
                className="text-purple-700 hover:underline inline-flex items-center gap-1"
              >
                Scan any custom @handle <FaArrowRight className="w-3 h-3" />
              </Link>
            </div>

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
                      <p className="text-xs font-semibold text-slate-500">{video.channelTitle}</p>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-black text-slate-900">
                          {formatCompact(video.views)} views
                        </span>
                        <span className="text-slate-500">
                          vs {formatCompact(video.channelMedianViews)} median
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-extrabold">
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
