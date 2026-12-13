"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FaCheckCircle,
  FaClock,
  FaExternalLinkAlt,
  FaHistory,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { Card } from "@/components/ui/Card";
import CopyButton from "@/components/ui/CopyButton";
import RichAiOutput from "@/components/ui/RichAiOutput";
import { getToolMetaBySlug } from "@/config/tool-meta";
import { summarizeVaultContent } from "@/lib/creator-workspace";
import type { SavedItem } from "@/lib/dashboard";

interface DashboardVaultCardProps {
  items: SavedItem[];
  loading: boolean;
  onDeleteItem?: (id: string) => Promise<void> | void;
}

/**
 * Displays the user's recent cloud vault creations with parsed snippets,
 * thumbnail previews, and an interactive rich modal inspector.
 */
export default function DashboardVaultCard({
  items,
  loading,
  onDeleteItem,
}: DashboardVaultCardProps) {
  const [selected, setSelected] = useState<SavedItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const selectedSummary = selected ? summarizeVaultContent(selected.content) : null;
  const selectedTool = selected ? getToolMetaBySlug(selected.toolSlug) : undefined;

  const handleDelete = async (id: string) => {
    if (!onDeleteItem) return;
    setDeletingId(id);
    try {
      await onDeleteItem(id);
      if (selected?.id === id) setSelected(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <Card className="p-6 bg-white border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 font-outfit">
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-700">
              <FaHistory className="w-4 h-4" />
            </span>
            <span>Recent Creations Vault</span>
          </h2>
          <Link
            href="/history"
            className="text-xs font-bold text-purple-700 hover:underline whitespace-nowrap"
          >
            All Vault →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-2xl" />
            ))}
          </div>
        ) : items.length > 0 ? (
          <div className="space-y-2.5">
            {items.slice(0, 5).map((item) => {
              const tool = getToolMetaBySlug(item.toolSlug);
              const { preview, imageUrl } = summarizeVaultContent(item.content);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className="w-full text-left flex items-start gap-3 p-3 rounded-2xl border border-slate-100 hover:border-purple-200 hover:bg-purple-50/30 transition-all cursor-pointer group"
                >
                  {imageUrl ? (
                    <div className="relative w-12 h-8 rounded-lg overflow-hidden bg-slate-100 shrink-0 mt-0.5">
                      <Image
                        src={imageUrl}
                        alt={tool?.name || "Generated thumbnail"}
                        fill
                        unoptimized
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-purple-100 text-slate-600 group-hover:text-purple-700 flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                      {tool ? <tool.icon className="w-3.5 h-3.5" /> : <FaCheckCircle className="w-3.5 h-3.5" />}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {tool?.name || item.toolSlug}
                      </span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
                        <FaClock className="w-2.5 h-2.5" />
                        {item.date ? new Date(item.date).toLocaleDateString() : "Now"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                      {preview}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-6 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200">
            <p className="text-sm font-semibold text-slate-700 mb-1">
              Your Cloud Vault is ready
            </p>
            <p className="text-xs text-slate-500 mb-3">
              Generate titles, ideas, or thumbnails in any tool to save them across devices.
            </p>
            <Link
              href="/tools/youtube-title-generator"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-purple-700 transition-colors"
            >
              Create First Output →
            </Link>
          </div>
        )}
      </Card>

      {/* Vault Detail Modal */}
      {selected && selectedSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  Saved Vault Output
                </span>
                <h3 className="text-lg font-black text-slate-900 font-outfit truncate">
                  {selectedTool?.name || selected.toolSlug}
                </h3>
                <p className="text-xs text-slate-500">
                  Saved {selected.date ? new Date(selected.date).toLocaleString() : "Recently"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close vault preview"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>

            {selectedSummary.imageUrl && (
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <Image
                  src={selectedSummary.imageUrl}
                  alt={selectedTool?.name || "Generated visual"}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
            )}

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
              <RichAiOutput content={selectedSummary.copyText || selectedSummary.preview} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {selectedSummary.copyText && (
                  <CopyButton text={selectedSummary.copyText} />
                )}
                {onDeleteItem && (
                  <button
                    type="button"
                    disabled={deletingId === selected.id}
                    onClick={() => void handleDelete(selected.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                  >
                    <FaTrash className="w-3 h-3" />
                    <span>{deletingId === selected.id ? "Deleting..." : "Delete"}</span>
                  </button>
                )}
              </div>

              {selectedTool && (
                <Link
                  href={`/tools/${selectedTool.slug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
                >
                  <span>Open Tool</span>
                  <FaExternalLinkAlt className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
