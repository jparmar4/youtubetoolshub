"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FaFire, FaGlobeAmericas, FaImage, FaMagic } from "react-icons/fa";
import { Card } from "@/components/ui/Card";

interface TrendingVideo {
  id: string;
  title: string;
  channel: string;
  views: string;
  tags: string[];
}

const REGIONS = [
  { code: "us", label: "US" },
  { code: "gb", label: "UK" },
  { code: "ca", label: "CA" },
  { code: "au", label: "AU" },
  { code: "in", label: "IN" },
  { code: "de", label: "DE" },
  { code: "jp", label: "JP" },
  { code: "br", label: "BR" },
];

const CATEGORIES = [
  { id: "", label: "All Topics" },
  { id: "28", label: "Tech & Science" },
  { id: "20", label: "Gaming" },
  { id: "27", label: "Education" },
  { id: "26", label: "How-to & Style" },
  { id: "24", label: "Entertainment" },
  { id: "10", label: "Music" },
];

interface TrendingRadarWidgetProps {
  region: string;
  onChangeRegion: (region: string) => void;
}

/**
 * Multi-region, category-filterable YouTube trending explorer with thumbnails
 * and 1-click links to remix video ideas or critique winning thumbnails.
 */
export default function TrendingRadarWidget({
  region,
  onChangeRegion,
}: TrendingRadarWidgetProps) {
  const [category, setCategory] = useState("");
  const [videos, setVideos] = useState<TrendingVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ region });
    if (category) params.set("category", category);

    void Promise.resolve()
      .then(() => {
        if (cancelled) return null;
        setLoading(true);
        setErrorMsg("");
        return fetch(`/api/trending?${params.toString()}`).then((res) => res.json());
      })
      .then((data) => {
        if (cancelled || !data) return;
        if (data?.success && Array.isArray(data.videos)) {
          setVideos(data.videos.slice(0, 6));
        } else {
          setVideos([]);
          if (data?.error) setErrorMsg(data.error);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVideos([]);
          setErrorMsg("Could not load trending topics right now.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [region, category]);

  return (
    <Card className="p-6 sm:p-7 bg-white border border-slate-200/80 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-orange-50 text-orange-500 border border-orange-100">
            <FaFire className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 font-outfit">
              Global Trending Topic Radar
            </h2>
            <p className="text-xs text-slate-500">
              Spot breakout formats by country &amp; niche and remix them into your own angle.
            </p>
          </div>
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter trending videos by category"
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>

      {/* Country Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 mr-1">
          <FaGlobeAmericas className="w-3 h-3" /> Region:
        </span>
        {REGIONS.map((r) => (
          <button
            key={r.code}
            type="button"
            onClick={() => onChangeRegion(r.code)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              region === r.code
                ? "bg-orange-500 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
              <div className="w-24 h-14 bg-slate-200 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-200 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : videos.length > 0 ? (
        <div className="space-y-3">
          {videos.map((video, index) => (
            <div
              key={video.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3.5 p-3.5 rounded-2xl border border-slate-100 hover:border-orange-200 hover:bg-orange-50/30 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="font-mono text-sm font-black text-slate-400 w-5 shrink-0">
                  #{index + 1}
                </span>
                <div className="relative w-24 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                  <Image
                    src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
                    alt={video.title}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-1">
                    {video.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {video.channel} • {Number(video.views || 0).toLocaleString()} views
                  </p>
                  {video.tags && video.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {video.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pl-2">
                <Link
                  href={`/tools/youtube-video-ideas-generator?topic=${encodeURIComponent(
                    video.title
                  )}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-orange-300 text-xs font-bold text-slate-800 hover:text-orange-700 transition-colors"
                >
                  <FaMagic className="w-3 h-3 text-orange-500" />
                  <span>Remix Idea</span>
                </Link>
                <Link
                  href={`/tools/thumbnail-critique?v=${encodeURIComponent(
                    video.id
                  )}&title=${encodeURIComponent(video.title)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-purple-300 text-xs font-bold text-slate-800 hover:text-purple-700 transition-colors"
                >
                  <FaImage className="w-3 h-3 text-purple-600" />
                  <span>Critique Thumb</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-sm text-slate-500 bg-slate-50 rounded-2xl">
          {errorMsg || "No trending videos found for this filter. Try switching country or category."}
        </div>
      )}
    </Card>
  );
}
