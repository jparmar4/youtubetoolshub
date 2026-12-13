"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FaRocket, FaSearch, FaStar } from "react-icons/fa";
import { ToolCard } from "@/components/ui/Card";
import { toolMeta } from "@/config/tool-meta";
import { useFavoriteTools } from "@/lib/favorites";

type DockFilter =
  | "pinned"
  | "ai"
  | "thumbnail-media"
  | "seo-metadata"
  | "analytics-earnings"
  | "all";

/**
 * Interactive tool workspace dock letting creators filter pinned favorites,
 * AI Studio tools, or categories and search all tools inline.
 */
export default function ToolDockSection() {
  const { favorites } = useFavoriteTools();
  const [filter, setFilter] = useState<DockFilter>("pinned");
  const [query, setQuery] = useState("");

  const tabs: Array<{ id: DockFilter; label: string; count?: number }> = [
    { id: "pinned", label: "Pinned", count: favorites.length },
    { id: "ai", label: "AI Studio" },
    { id: "seo-metadata", label: "SEO & Tags" },
    { id: "thumbnail-media", label: "Thumbnails" },
    { id: "analytics-earnings", label: "Finance & Growth" },
    { id: "all", label: `All (${toolMeta.length})` },
  ];

  const visibleTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    let pool = toolMeta;

    if (q) {
      pool = toolMeta.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortDescription.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q)
      );
      return pool.slice(0, 6);
    }

    if (filter === "pinned") {
      const favSet = new Set(favorites);
      const pinned = toolMeta.filter((t) => favSet.has(t.slug));
      return pinned.length > 0 ? pinned.slice(0, 6) : toolMeta.filter((t) => t.isFeatured).slice(0, 4);
    }

    if (filter === "ai") {
      return toolMeta.filter((t) => t.isAI).slice(0, 6);
    }

    if (filter === "all") {
      return toolMeta.slice(0, 6);
    }

    return toolMeta.filter((t) => t.primaryCategory === filter).slice(0, 6);
  }, [favorites, filter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2 font-outfit">
            <FaRocket className="text-purple-600" />
            <span>Your Tool Workspace</span>
          </h2>
          <p className="text-xs text-slate-500">
            Click the star on any card to pin or unpin it to your dashboard &amp; Quick Access bar.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search all ${toolMeta.length} tools...`}
            aria-label="Search creator tools"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = !query.trim() && filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setQuery("");
                setFilter(tab.id);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-200 hover:border-purple-300 hover:text-purple-700"
              }`}
            >
              {tab.id === "pinned" && (
                <FaStar className={`w-3 h-3 ${active ? "text-amber-300" : "text-amber-500"}`} />
              )}
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Cards Grid */}
      {visibleTools.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleTools.map((tool) => (
            <ToolCard
              key={tool.slug}
              icon={<tool.icon className="w-5 h-5" />}
              title={tool.name}
              description={tool.shortDescription}
              href={`/tools/${tool.slug}`}
              isAI={tool.isAI}
              category={tool.category}
            />
          ))}
        </div>
      ) : (
        <div className="p-8 text-center rounded-2xl bg-white border border-slate-200 text-sm text-slate-500">
          No tools match &ldquo;{query}&rdquo;.{" "}
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-purple-700 font-bold hover:underline cursor-pointer"
          >
            Clear search
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Link
          href="/dashboard/settings"
          className="text-xs font-semibold text-slate-500 hover:text-purple-700 transition-colors"
        >
          Manage Workspace Preferences →
        </Link>
        <Link
          href="/tools"
          className="text-sm font-bold text-purple-700 hover:underline transition-colors"
        >
          Browse All {toolMeta.length} Tools →
        </Link>
      </div>
    </div>
  );
}
