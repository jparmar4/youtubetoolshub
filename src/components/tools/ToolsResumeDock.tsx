"use client";

import Link from "next/link";
import { FaClock, FaStar, FaBriefcase, FaArrowRight } from "react-icons/fa";
import { useRecentTools } from "@/lib/recent-tools";
import { useFavoriteTools } from "@/lib/favorites";
import { useVideoPack } from "@/context/VideoPackContext";
import { getToolMetaBySlug } from "@/config/tool-meta";
import ToolIcon3D from "@/components/ui/ToolIcon3D";

/**
 * Zero-CLS Client Resume Dock on `/tools`.
 * Renders gracefully only when the creator has recent tools, pinned favorites,
 * or an active Video Pack in progress.
 */
export default function ToolsResumeDock() {
  const { recentSlugs } = useRecentTools();
  const { favorites } = useFavoriteTools();
  const { pack, openDrawer } = useVideoPack();

  const recentTools = recentSlugs
    .slice(0, 4)
    .map((s) => getToolMetaBySlug(s))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const pinnedTools = favorites
    .slice(0, 4)
    .map((s) => getToolMetaBySlug(s))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const hasPackContent = Boolean(
    pack.topic?.trim() ||
      pack.selectedTitle?.trim() ||
      pack.tags?.length > 0 ||
      pack.thumbnailPrompt?.trim(),
  );

  if (recentTools.length === 0 && pinnedTools.length === 0 && !hasPackContent) {
    return null;
  }

  return (
    <section
      aria-label="Quick Resume Workspace"
      className="google-anno-skip mb-8 rounded-2xl border border-purple-200/80 bg-white/95 p-4 sm:p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-[11px] font-extrabold uppercase tracking-wider">
            <FaClock className="w-3 h-3" />
            Creator Resume Dock
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Jump right back into your recent &amp; pinned studio tools
          </span>
        </div>

        {hasPackContent && (
          <button
            type="button"
            onClick={openDrawer}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <FaBriefcase className="w-3 h-3" />
            <span>
              Resume Pack: {pack.topic?.trim() || pack.selectedTitle?.trim() || "Active Project"}
            </span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(pinnedTools.length > 0 ? pinnedTools : recentTools).map((tool) => {
          const isPinned = favorites.includes(tool.slug);
          return (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="group flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 hover:bg-purple-50/70 border border-slate-200/80 hover:border-purple-300 transition-all"
            >
              <ToolIcon3D slug={tool.slug} category={tool.category} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {isPinned && (
                    <FaStar className="w-2.5 h-2.5 text-amber-500 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-xs font-extrabold text-slate-900 group-hover:text-purple-700 truncate">
                    {tool.name.replace(/^YouTube\s+/i, "")}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 truncate block">
                  {isPinned ? "Pinned Favorite" : "Recently Used"}
                </span>
              </div>
              <FaArrowRight className="w-3 h-3 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
