"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FaArrowRight,
  FaCalculator,
  FaChartLine,
  FaCheckCircle,
  FaEdit,
  FaEye,
  FaFire,
  FaRedo,
  FaSearch,
  FaSpinner,
  FaTrophy,
  FaUsers,
  FaYoutube,
} from "react-icons/fa";
import { Card } from "@/components/ui/Card";
import type { ChannelScanResult } from "@/app/api/channel-outlier-scanner/route";

const SAMPLE_CHANNELS = [
  { label: "@MrBeast", query: "@MrBeast" },
  { label: "@MKBHD", query: "@mkbhd" },
  { label: "@AliAbdaal", query: "@aliabdaal" },
];

const GOAL_OPTIONS = [1000, 10000, 100000, 1000000];

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function formatCompact(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return "—";
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

interface ChannelPulseWidgetProps {
  channelQuery: string;
  subscriberGoal: number;
  onSaveChannel: (query: string) => void;
  onChangeGoal: (goal: number) => void;
  onConnectedChannelData?: (data: ChannelScanResult | null) => void;
}

/**
 * Connects any public YouTube channel (@handle or URL) via `/api/channel-outlier-scanner`
 * without requiring Google/YouTube OAuth, displaying subscriber progress, breakout
 * multiplier ratios, and 1-click deep links for the creator's recent uploads.
 */
export default function ChannelPulseWidget({
  channelQuery,
  subscriberGoal,
  onSaveChannel,
  onChangeGoal,
  onConnectedChannelData,
}: ChannelPulseWidgetProps) {
  const [draftInput, setDraftInput] = useState<string | null>(null);
  const [manualEditing, setManualEditing] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<ChannelScanResult | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const lastFetchedQueryRef = useRef<string>("");

  const input = draftInput ?? channelQuery;
  const editing = manualEditing ?? !channelQuery;

  const loadChannel = useCallback(
    async (queryToFetch: string, persist = false) => {
      const trimmed = queryToFetch.trim();
      if (!trimmed) {
        setError("Enter a YouTube @handle, channel URL, or UC... channel ID.");
        return;
      }

      setLoading(true);
      setError("");
      setAvatarFailed(false);

      try {
        const res = await fetch(
          `/api/channel-outlier-scanner?handle=${encodeURIComponent(trimmed)}`
        );
        const json = await res.json();
        if (!res.ok || !json?.channel) {
          setError(
            json?.error || "Could not load channel stats. Check the @handle and try again."
          );
          setData(null);
          onConnectedChannelData?.(null);
          return;
        }
        const scan = json as ChannelScanResult;
        const resolvedHandle = scan.channel.handle || trimmed;
        lastFetchedQueryRef.current = resolvedHandle;
        setData(scan);
        onConnectedChannelData?.(scan);
        if (persist) {
          onSaveChannel(resolvedHandle);
          setDraftInput(null);
        }
        setManualEditing(false);
      } catch {
        setError("Network error while connecting channel. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [onConnectedChannelData, onSaveChannel]
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setDraftInput(null);
      if (channelQuery) {
        setManualEditing(false);
        if (lastFetchedQueryRef.current !== channelQuery) {
          void loadChannel(channelQuery, false);
        }
      } else {
        lastFetchedQueryRef.current = "";
        setData(null);
        onConnectedChannelData?.(null);
        setManualEditing(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [channelQuery, loadChannel, onConnectedChannelData]);

  const videos = data?.videos ?? [];
  const longFormVideos = videos.filter((v) => !v.isShort);
  const shortVideos = videos.filter((v) => v.isShort);
  const baselinePool = longFormVideos.length >= 3 ? longFormVideos : videos;
  const medianViews = computeMedian(baselinePool.map((v) => v.views));
  const shortsMedianViews = computeMedian(shortVideos.map((v) => v.views));
  const topVideo = baselinePool.reduce<ChannelScanResult["videos"][number] | null>(
    (best, cur) => (!best || cur.views > best.views ? cur : best),
    null
  );
  const shortsCount = shortVideos.length;
  const subs = data?.channel.subscribers ?? null;
  const goalPct =
    subs !== null && subscriberGoal > 0
      ? Math.min(100, Math.round((subs / subscriberGoal) * 100))
      : null;

  return (
    <Card className="p-6 sm:p-7 bg-white border border-slate-200/80 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
            <FaYoutube className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 font-outfit">
                Live Channel Pulse
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                No Login / OAuth Needed
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Track your uploads, breakout multipliers &amp; subscriber milestone goal in one place.
            </p>
          </div>
        </div>

        {data && !editing && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadChannel(channelQuery || data.channel.handle, false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FaRedo className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setManualEditing(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700 transition-colors cursor-pointer"
            >
              <FaEdit className="w-3 h-3" />
              <span>Switch</span>
            </button>
          </div>
        )}
      </div>

      {/* Channel Connect / Edit Form */}
      {(editing || !data) && (
        <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadChannel(input, true);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1 min-w-0">
              <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
              <input
                type="text"
                value={input}
                onChange={(e) => setDraftInput(e.target.value)}
                placeholder="Paste your YouTube @handle, channel URL, or UC... ID"
                aria-label="YouTube channel handle or URL"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? <FaSpinner className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>{loading ? "Scanning..." : "Connect Channel"}</span>
              </button>
              {data && (
                <button
                  type="button"
                  onClick={() => setManualEditing(false)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Try benchmark creator:</span>
            {SAMPLE_CHANNELS.map((sample) => (
              <button
                key={sample.query}
                type="button"
                onClick={() => {
                  setDraftInput(sample.query);
                  void loadChannel(sample.query, true);
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700 transition-colors cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>
      )}

      {/* Connected Channel Stats */}
      {data && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-purple-50/50 border border-slate-200/80">
            <div className="flex items-center gap-3.5 min-w-0">
              {data.channel.avatar && !avatarFailed ? (
                <Image
                  src={data.channel.avatar}
                  alt={data.channel.title}
                  width={52}
                  height={52}
                  className="w-13 h-13 rounded-2xl object-cover border-2 border-white shadow-sm shrink-0"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-600 text-white font-black text-xl flex items-center justify-center border-2 border-white shadow-sm shrink-0">
                  {data.channel.title.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-base truncate font-outfit">
                  {data.channel.title}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="font-mono font-semibold text-purple-700">
                    {data.channel.handle || data.channel.id}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <FaCheckCircle className="text-emerald-600 w-3 h-3" />
                    {data.dataSource === "youtube-api" ? "Live API" : "Public RSS Feed"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/tools/channel-outlier-scanner?handle=${encodeURIComponent(
                  data.channel.handle || data.channel.id
                )}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:border-purple-300 hover:text-purple-700 transition-colors"
              >
                <FaChartLine className="w-3 h-3 text-purple-600" />
                <span>Full Outlier Report</span>
              </Link>
              <Link
                href={`/tools/youtube-earnings-calculator?handle=${encodeURIComponent(
                  data.channel.handle || data.channel.id
                )}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
              >
                <FaCalculator className="w-3 h-3 text-emerald-600" />
                <span>Estimate Revenue</span>
              </Link>
            </div>
          </div>

          {/* 4 Metric Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FaUsers className="text-purple-600 w-3 h-3" />
                Subscribers
              </div>
              <div className="mt-1 text-lg sm:text-xl font-black text-slate-900 font-outfit">
                {formatCompact(data.channel.subscribers)}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FaEye className="text-blue-600 w-3 h-3" />
                Median Views
              </div>
              <div className="mt-1 text-lg sm:text-xl font-black text-slate-900 font-outfit">
                {formatCompact(medianViews)}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FaFire className="text-orange-500 w-3 h-3" />
                Top Breakout
              </div>
              <div className="mt-1 text-lg sm:text-xl font-black text-slate-900 font-outfit">
                {topVideo && medianViews > 0
                  ? `${(topVideo.views / medianViews).toFixed(1)}x med`
                  : "—"}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FaTrophy className="text-amber-500 w-3 h-3" />
                Format Mix
              </div>
              <div className="mt-1 text-lg sm:text-xl font-black text-slate-900 font-outfit">
                {videos.length > 0
                  ? `${videos.length - shortsCount}L / ${shortsCount}S`
                  : "—"}
              </div>
            </div>
          </div>

          {/* Subscriber Milestone Goal Tracker */}
          {goalPct !== null && subs !== null && (
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/70">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <FaTrophy className="text-amber-500 w-3.5 h-3.5" />
                  <span>
                    Next Milestone: {formatCompact(subs)} / {formatCompact(subscriberGoal)} subs (
                    {goalPct}%)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {GOAL_OPTIONS.map((goal) => (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => onChangeGoal(goal)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        subscriberGoal === goal
                          ? "bg-indigo-600 text-white"
                          : "bg-white text-slate-600 border border-slate-200 hover:border-indigo-300"
                      }`}
                    >
                      {formatCompact(goal)}
                    </button>
                  ))}
                  <Link
                    href={`/tools/youtube-milestone-countdown-calculator?subs=${subs}`}
                    className="ml-1 text-[11px] font-bold text-indigo-700 hover:underline"
                  >
                    Forecast →
                  </Link>
                </div>
              </div>
              <div className="h-2 rounded-full bg-white overflow-hidden border border-indigo-100">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full transition-all duration-700"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Latest Uploads with Quick Actions */}
          {videos.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Latest Uploads — 1-Click Packaging Actions
                </h3>
                <span className="text-xs text-slate-500">{videos.length} scanned</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {videos.slice(0, 4).map((video) => {
                  const base = video.isShort && shortsMedianViews > 0 ? shortsMedianViews : medianViews;
                  const ratio = base > 0 ? video.views / base : 1;
                  const isOutlier = ratio >= 2.0;
                  return (
                    <div
                      key={video.id}
                      className="flex gap-3 p-3 rounded-2xl border border-slate-200/80 bg-white hover:border-purple-200 transition-colors min-w-0"
                    >
                      <div className="relative w-24 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                        <Image
                          src={video.thumbnail || `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
                          alt={video.title}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                        {video.isShort && (
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-white text-[9px] font-bold">
                            SHORT
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-bold text-slate-900 line-clamp-1">
                            {video.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                            <span>{formatCompact(video.views)} views</span>
                            <span>•</span>
                            <span
                              className={`font-bold ${
                                isOutlier ? "text-emerald-700" : "text-slate-600"
                              }`}
                            >
                              {ratio.toFixed(1)}x med
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <Link
                            href={`/tools/thumbnail-critique?v=${encodeURIComponent(
                              video.id
                            )}&title=${encodeURIComponent(video.title)}`}
                            className="text-[11px] font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
                          >
                            Critique Thumb <FaArrowRight className="w-2.5 h-2.5" />
                          </Link>
                          <span className="text-slate-300">|</span>
                          <Link
                            href={`/tools/youtube-video-summary-generator?v=${encodeURIComponent(
                              video.id
                            )}`}
                            className="text-[11px] font-bold text-slate-600 hover:text-purple-700 hover:underline"
                          >
                            Summarize
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
