"use client";

import { useDeferredValue, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaArrowRight,
  FaAt,
  FaClock,
  FaGlobeAmericas,
  FaImage,
  FaLightbulb,
  FaSearch,
  FaTimes,
  FaYoutube,
} from "react-icons/fa";
import { resolveOmniInputRoute } from "@/lib/omni-routing";

const DEMO_QUERIES = [
  { label: "Sample Video URL", value: "https://www.youtube.com/watch?v=M7lc1UVf-VE" },
  { label: "@MrBeast", value: "@MrBeast" },
  { label: "YouTube Shorts 2027", value: "YouTube Shorts monetization strategy 2027" },
] as const;

const QUICK_TRIGGER_CHIPS = [
  {
    label: "Live Keyword SERP",
    href: "/tools/youtube-keyword-difficulty-checker",
    icon: FaSearch,
    accent: "text-purple-600",
  },
  {
    label: "Video X-Ray Audit",
    href: "/watch",
    icon: FaYoutube,
    accent: "text-red-600",
  },
  {
    label: "Download 4K Thumbnail",
    href: "/tools/youtube-thumbnail-downloader",
    icon: FaImage,
    accent: "text-pink-600",
  },
  {
    label: "52-Country CPMs",
    href: "/resources/youtube-cpm-rates",
    icon: FaGlobeAmericas,
    accent: "text-emerald-600",
  },
  {
    label: "4,000 Watch Hours",
    href: "/tools/youtube-watch-hours-calculator",
    icon: FaClock,
    accent: "text-indigo-600",
  },
] as const;

export default function OmniInputCommandBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const deferredQuery = useDeferredValue(query);
  const resolution = useMemo(() => resolveOmniInputRoute(deferredQuery), [deferredQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitResolution = resolveOmniInputRoute(query);
    if (submitResolution.mode === "empty" || !submitResolution.destination) {
      inputRef.current?.focus();
      return;
    }
    router.push(submitResolution.destination);
  };

  const buttonText =
    resolution.mode === "video"
      ? "Audit Video"
      : resolution.mode === "channel"
        ? "Scan Channel"
        : resolution.mode === "topic"
          ? "Generate Ideas"
          : "Launch Studio";

  return (
    <div className="max-w-3xl mx-auto mb-8">
      <form
        onSubmit={handleSubmit}
        role="search"
        toolname="launch_youtube_tool"
        tooldescription="Route any YouTube video URL, @channel handle, or video topic directly to the matching free YouTube Tools Hub analyzer or generator."
        aria-label="YouTube URL, channel handle, or video topic command bar"
        className="relative rounded-3xl p-2 bg-white border border-purple-200/90 shadow-[0_20px_50px_-12px_rgba(124,58,237,0.22),0_4px_12px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_0_#fff] focus-within:border-purple-500 focus-within:ring-4 focus-within:ring-purple-500/15 transition-colors transition-shadow"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 flex items-center min-w-0">
            <label htmlFor="hero-omni-input" className="sr-only">
              Paste a YouTube Video URL, @ChannelHandle, or Video Topic
            </label>
            <span
              aria-hidden="true"
              className="pl-3.5 pr-2 text-purple-600 shrink-0"
            >
              {resolution.mode === "video" ? (
                <FaYoutube className="w-5 h-5 text-red-600" />
              ) : resolution.mode === "channel" ? (
                <FaAt className="w-4 h-4 text-sky-600" />
              ) : resolution.mode === "topic" ? (
                <FaLightbulb className="w-4 h-4 text-amber-500" />
              ) : (
                <FaSearch className="w-4 h-4 text-purple-600" />
              )}
            </span>
            <input
              id="hero-omni-input"
              name="query"
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Paste a YouTube Video URL, @ChannelHandle, or Video Topic..."
              autoComplete="off"
              spellCheck={false}
              className="w-full h-12 sm:h-13 bg-transparent text-slate-900 text-sm sm:text-base font-medium placeholder:text-slate-500 focus:outline-none pr-8 min-w-0"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear input"
                className="cursor-pointer absolute right-2 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <FaTimes className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="btn-3d-primary cursor-pointer h-12 sm:h-13 px-6 sm:px-7 rounded-2xl font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
          >
            <span>{buttonText}</span>
            <FaArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Live intent indicator + instant secondary tool jump */}
        <div className="min-h-6 px-3.5 pt-1.5 pb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 border-t border-slate-100/90 mt-1">
          {resolution.mode === "empty" ? (
            <span>
              Smart routing: Video/Shorts URL → X-Ray · @Handle → Outlier Scanner · Keyword → Live SERP or Ideas
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-purple-700 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>
                  {resolution.label}:{" "}
                  <code className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                    {resolution.extracted}
                  </code>
                </span>
              </span>
              {resolution.mode === "topic" && (
                <Link
                  href={`/tools/youtube-keyword-difficulty-checker?q=${encodeURIComponent(resolution.extracted)}`}
                  className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 hover:bg-purple-200 font-extrabold transition-colors"
                >
                  Or Check Live SERP Difficulty →
                </Link>
              )}
              {resolution.mode === "channel" && (
                <Link
                  href={`/tools/youtube-monetization-checker?handle=${encodeURIComponent(resolution.extracted)}`}
                  className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-200 font-extrabold transition-colors"
                >
                  Or Check Monetization →
                </Link>
              )}
            </div>
          )}
          <span className="hidden sm:inline text-slate-400 font-medium">
            Press Enter ↵
          </span>
        </div>
      </form>

      {/* 1-Click Demo Prefills + 4 Quick-Trigger Chips */}
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-600">
        <span className="text-slate-500">Try example in bar:</span>
        {DEMO_QUERIES.map((demo) => (
          <button
            key={demo.label}
            type="button"
            onClick={() => {
              setQuery(demo.value);
              inputRef.current?.focus();
            }}
            className="cursor-pointer px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200/80 text-purple-800 font-bold transition-colors"
          >
            {demo.label}
          </button>
        ))}
      </div>

      {/* 4 Quick-Trigger Chips */}
      <div className="mt-4 flex flex-wrap justify-center gap-2.5 text-xs sm:text-sm font-bold">
        {QUICK_TRIGGER_CHIPS.map((chip) => {
          const ChipIcon = chip.icon;
          return (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/95 border border-slate-200/90 text-slate-800 hover:border-purple-400 hover:text-purple-700 shadow-2xs transition-all hover:-translate-y-0.5"
            >
              <ChipIcon className={`w-3.5 h-3.5 ${chip.accent}`} aria-hidden="true" />
              <span>{chip.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
