"use client";

import { useState } from "react";
import { FaAt, FaCheckCircle, FaMagic, FaSpinner } from "react-icons/fa";
import { Input } from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import type { ChannelScanResult } from "@/app/api/channel-outlier-scanner/route";

export interface ChannelAutoFillPayload {
  title: string;
  handle: string;
  channelId: string;
  subscribers: number | null;
  totalViews: number | null;
  medianViews: number;
  uploadsPerMonth: number;
  avatar: string;
}

interface ChannelAutoFillBarProps {
  label?: string;
  placeholder?: string;
  buttonLabel?: string;
  onAutoFill: (data: ChannelAutoFillPayload) => void;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export default function ChannelAutoFillBar({
  label = "Optional: Auto-Fill Live Stats From Any YouTube @Handle",
  placeholder = "Paste @handle or channel URL (e.g. @mkbhd)...",
  buttonLabel = "Auto-Fill Live",
  onAutoFill,
}: ChannelAutoFillBarProps) {
  const [handleInput, setHandleInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadedSummary, setLoadedSummary] = useState("");

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const target = handleInput.trim();
    if (!target) {
      setError("Enter a YouTube @handle, channel URL, or UC... ID.");
      return;
    }

    setLoading(true);
    setError("");
    setLoadedSummary("");
    try {
      const res = await fetch(
        `/api/channel-outlier-scanner?handle=${encodeURIComponent(target)}`,
      );
      const data = (await res.json().catch(() => null)) as
        | (ChannelScanResult & { error?: string })
        | null;

      if (!res.ok || !data || !data.channel || !Array.isArray(data.videos)) {
        setError(data?.error || "Could not look up that channel right now.");
        return;
      }

      const longForm = data.videos.filter((v) => !v.isShort);
      const pool = longForm.length >= 3 ? longForm : data.videos;
      const medianViews = computeMedian(pool.map((v) => v.views));

      const dates = pool
        .map((v) => Date.parse(v.publishedAt))
        .filter((t) => Number.isFinite(t))
        .sort((a, b) => b - a);
      const spanDays =
        dates.length >= 2
          ? Math.max(14, (dates[0] - dates[dates.length - 1]) / 86_400_000)
          : 30;
      const uploadsPerMonth = Math.max(
        1,
        Math.min(30, Math.round((pool.length / spanDays) * 30)),
      );

      const payload: ChannelAutoFillPayload = {
        title: data.channel.title,
        handle: data.channel.handle,
        channelId: data.channel.id,
        subscribers: data.channel.subscribers,
        totalViews: data.channel.totalViews,
        medianViews,
        uploadsPerMonth,
        avatar: data.channel.avatar,
      };

      onAutoFill(payload);
      setLoadedSummary(
        `Loaded ${payload.title}: ${
          payload.subscribers !== null
            ? `${payload.subscribers.toLocaleString()} subs · `
            : ""
        }${payload.medianViews.toLocaleString()} median views/video`,
      );
    } catch {
      setError("Network error while looking up channel stats.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-purple-200/80 bg-purple-50/50 p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
          <FaMagic className="w-3 h-3 text-purple-600" />
          {label}
        </span>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <FaAt
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={handleInput}
            onChange={(e) => setHandleInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleLookup();
              }
            }}
            placeholder={placeholder}
            className="pl-9 text-xs sm:text-sm"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleLookup()}
          disabled={loading}
          className="shrink-0"
        >
          {loading ? (
            <>
              <FaSpinner className="mr-1.5 animate-spin w-3.5 h-3.5" />
              Fetching...
            </>
          ) : (
            buttonLabel
          )}
        </Button>
      </div>
      {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
      {loadedSummary && !error && (
        <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
          <FaCheckCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{loadedSummary}</span>
        </p>
      )}
    </div>
  );
}
