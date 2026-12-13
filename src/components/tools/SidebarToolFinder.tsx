"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FaArrowRight, FaSearch, FaTimes } from "react-icons/fa";

export interface SidebarToolOption {
  slug: string;
  name: string;
  shortDescription: string;
}

/**
 * Compact instant-search tool switcher rendered inside the sticky right
 * sidebar so visitors can jump cleanly to any tool without losing context.
 */
export default function SidebarToolFinder({
  tools,
  currentSlug,
}: {
  tools: SidebarToolOption[];
  currentSlug?: string;
}) {
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return [];
    return tools
      .filter(
        (t) =>
          t.slug !== currentSlug &&
          (t.name.toLowerCase().includes(clean) ||
            t.shortDescription.toLowerCase().includes(clean) ||
            t.slug.toLowerCase().includes(clean)),
      )
      .slice(0, 5);
  }, [query, tools, currentSlug]);

  return (
    <div className="card-3d rounded-3xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-black text-slate-900 font-outfit">
          Jump to Any Free Tool ({tools.length})
        </h2>
        <Link
          href="/tools"
          className="text-[11px] font-bold text-purple-700 hover:underline shrink-0"
        >
          Browse All →
        </Link>
      </div>

      <div className="relative">
        <FaSearch
          className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label={`Search across all ${tools.length} YouTube tools`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
          }}
          placeholder="Search thumbnail, tags, RPM, tax..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-8 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear tool search"
            onClick={() => setQuery("")}
            className="cursor-pointer absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          >
            <FaTimes className="w-3 h-3" />
          </button>
        )}
      </div>

      {query.trim() && (
        <ul className="space-y-1.5 pt-1" aria-label="Matching tools">
          {matches.length > 0 ? (
            matches.map((tool) => (
              <li key={tool.slug}>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="group flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200/80 bg-white hover:border-purple-400 hover:bg-purple-50/40 transition-all"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 group-hover:text-purple-700 truncate">
                      {tool.name}
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {tool.shortDescription}
                    </span>
                  </div>
                  <FaArrowRight className="w-2.5 h-2.5 text-slate-400 group-hover:text-purple-600 shrink-0" />
                </Link>
              </li>
            ))
          ) : (
            <li className="text-xs text-slate-500 px-2 py-2">
              No matching tool found.{" "}
              <Link href="/tools" className="font-semibold text-purple-700 hover:underline">
                View all {tools.length} tools
              </Link>
              .
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
