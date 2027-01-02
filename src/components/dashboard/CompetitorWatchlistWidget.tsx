"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FaBell,
  FaBinoculars,
  FaCrown,
  FaEye,
  FaFire,
  FaPlus,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import { Card } from "@/components/ui/Card";

interface TrackedChannelRow {
  id: string;
  channel_handle: string;
  channel_id: string;
  channel_title: string;
  avatar: string | null;
  subscribers: number | null;
  median_views: number;
  latest_video_id: string | null;
  latest_video_title: string | null;
  latest_thumbnail: string | null;
  top_outlier_ratio: number;
  change_alert: string | null;
  last_checked_at: string;
}

function formatCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return "—";
  const num = Number(n);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

export default function CompetitorWatchlistWidget() {
  const [channels, setChannels] = useState<TrackedChannelRow[]>([]);
  const [limit, setLimit] = useState(3);
  const [isPro, setIsPro] = useState(false);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const fetchWatchlist = useCallback(async () => {
    try {
      const resp = await fetch("/api/watchlist");
      if (!resp.ok) return;
      const data = await resp.json();
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setLimit(Number(data.limit) || 3);
      setIsPro(Boolean(data.isPro));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/watchlist")
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setChannels(Array.isArray(data.channels) ? data.channels : []);
        setLimit(Number(data.limit) || 3);
        setIsPro(Boolean(data.isPro));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setError("");
    setAdding(true);
    try {
      const resp = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || "Could not track that channel.");
        return;
      }
      setQuery("");
      await fetchWatchlist();
    } catch {
      setError("Network error adding channel to watchlist.");
    } finally {
      setAdding(false);
    }
  };

  const handleRefresh = async (id: string) => {
    setRefreshingId(id);
    setError("");
    try {
      const resp = await fetch("/api/watchlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => null);
        setError(data?.error || "Failed to refresh channel.");
        return;
      }
      await fetchWatchlist();
    } finally {
      setRefreshingId(null);
    }
  };

  const handleRemove = async (id: string) => {
    await fetch(`/api/watchlist?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setChannels((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <Card className="p-6 bg-white border border-slate-200/80 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-purple-50 text-purple-700">
            <FaBinoculars className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg font-black text-slate-900 font-outfit">
              Competitor Watchlist &amp; Swap Radar
            </h2>
            <p className="text-xs text-slate-500">
              Track rival @handles ({channels.length}/{limit}) to catch title swaps, new uploads, and 2x+ outliers.
            </p>
          </div>
        </div>

        {!isPro && (
          <Link
            href="/upgrade?plan=monthly"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3 py-1.5 rounded-full transition-colors"
          >
            <FaCrown className="w-3 h-3 text-amber-500" />
            Track 25 Channels in Pro
          </Link>
        )}
      </div>

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Add competitor @handle or channel URL (e.g. @mkbhd, @veritasium)"
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <button
          type="submit"
          disabled={adding || channels.length >= limit}
          className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-extrabold transition-colors shrink-0"
        >
          <FaPlus className="w-3 h-3" />
          <span>{adding ? "Scanning..." : "Track Channel"}</span>
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-500 animate-pulse py-4">Loading tracked channels...</div>
      ) : channels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">No competitor channels tracked yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add 1–3 rival channels in your niche to benchmark their true median views and get instant alerts when they test title swaps or hit a 2.2x+ outlier.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                {ch.latest_thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ch.latest_thumbnail}
                    alt={ch.latest_video_title || ch.channel_title}
                    className="w-24 aspect-video rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-900"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 font-black flex items-center justify-center shrink-0">
                    {ch.channel_title.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900 truncate">
                      {ch.channel_title}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {ch.channel_handle}
                    </span>
                    {Number(ch.top_outlier_ratio) >= 2 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                        <FaFire className="w-2.5 h-2.5" /> {Number(ch.top_outlier_ratio).toFixed(1)}x Max
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600">
                    {ch.subscribers !== null && (
                      <span>
                        <strong>{formatCompact(ch.subscribers)}</strong> subs
                      </span>
                    )}
                    <span>
                      Median: <strong>{formatCompact(ch.median_views)}</strong> views
                    </span>
                    {ch.latest_video_title && (
                      <span className="truncate max-w-xs text-slate-500">
                        Latest: {ch.latest_video_title}
                      </span>
                    )}
                  </div>

                  {ch.change_alert && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                      <FaBell className="w-3 h-3 text-amber-600 shrink-0" />
                      <span className="truncate max-w-md">{ch.change_alert}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {ch.latest_video_id && (
                  <Link
                    href={`/watch?v=${ch.latest_video_id}`}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-xs font-bold text-purple-700 inline-flex items-center gap-1"
                  >
                    <FaEye className="w-3 h-3" /> X-Ray
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleRefresh(ch.id)}
                  disabled={refreshingId === ch.id}
                  title="Re-scan for title swaps & new outliers"
                  className="cursor-pointer p-2 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-slate-600 hover:text-purple-700"
                >
                  <FaSyncAlt
                    className={`w-3.5 h-3.5 ${refreshingId === ch.id ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemove(ch.id)}
                  title="Remove from watchlist"
                  className="cursor-pointer p-2 rounded-lg bg-white border border-slate-200 hover:border-rose-300 text-slate-500 hover:text-rose-600"
                >
                  <FaTrash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
