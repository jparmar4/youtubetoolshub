"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaBoxOpen,
  FaCheck,
  FaCheckCircle,
  FaClock,
  FaCopy,
  FaExclamationTriangle,
  FaImage,
  FaPrint,
  FaTags,
} from "react-icons/fa";
import { useVideoPack, type VideoPack } from "@/context/VideoPackContext";
import { toast } from "@/components/ui/Toast";

export interface SharedBriefPayload {
  projectName?: string;
  topic?: string;
  selectedTitle?: string;
  titleVariants?: string[];
  thumbnailPrompt?: string;
  description?: string;
  tags?: string[];
  chapters?: string[];
  notes?: string;
}

export function computePackReadiness(pack: {
  selectedTitle?: string;
  titleVariants?: string[];
  thumbnailPrompt?: string;
  description?: string;
  chapters?: string[];
  tags?: string[];
}) {
  const title = (pack.selectedTitle || pack.titleVariants?.[0] || "").trim();
  const thumb = (pack.thumbnailPrompt || "").trim();
  const desc = (pack.description || "").trim();
  const chapters = pack.chapters || [];
  const hasZeroChapter = chapters.some((c) => /^0?0:00\b/.test(c.trim()));
  const tags = pack.tags || [];
  const tagsChars = tags.join(", ").length;

  const checks = [
    {
      label: "Mobile-Safe Title (≤ 58 chars)",
      ok: Boolean(title && title.length <= 58),
      hint: title ? `${title.length} chars` : "Missing title",
    },
    {
      label: "Thumbnail Direction Defined",
      ok: thumb.length >= 6 && thumb.toLowerCase() !== title.toLowerCase(),
      hint: thumb ? "Concept ready" : "Missing thumbnail brief",
    },
    {
      label: "SEO Description (150+ chars)",
      ok: desc.length >= 150,
      hint: `${desc.length} chars`,
    },
    {
      label: "Chapters (0:00 + 3+ markers)",
      ok: hasZeroChapter && chapters.length >= 3,
      hint: `${chapters.length} chapters`,
    },
    {
      label: "SEO Tags (5+ tags, ≤ 500ch)",
      ok: tags.length >= 5 && tagsChars <= 500,
      hint: `${tags.length} tags · ${tagsChars}/500ch`,
    },
  ];
  const score = checks.filter((c) => c.ok).length * 20;
  return { score, checks };
}

function decodeBase64UrlJson(encoded: string): SharedBriefPayload | null {
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const bin = atob(normalized + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as SharedBriefPayload)
      : null;
  } catch {
    return null;
  }
}

export function encodeVideoPackBrief(projectName: string, pack: VideoPack): string {
  const compact: SharedBriefPayload = {
    projectName: projectName.slice(0, 80),
    topic: pack.topic.slice(0, 180),
    selectedTitle: pack.selectedTitle.slice(0, 120),
    titleVariants: pack.titleVariants.slice(0, 6),
    thumbnailPrompt: pack.thumbnailPrompt.slice(0, 400),
    description: pack.description.slice(0, 2200),
    tags: pack.tags.slice(0, 30),
    chapters: pack.chapters.slice(0, 20),
    notes: pack.notes.slice(0, 800),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default function SharedBriefClient() {
  const { createProject, updatePack, openDrawer } = useVideoPack();
  const [brief, setBrief] = useState<SharedBriefPayload | null>(null);
  const [checkedHash, setCheckedHash] = useState(false);
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  useEffect(() => {
    const readHash = () => {
      const hash = window.location.hash || "";
      const match = hash.match(/pack=([A-Za-z0-9_-]+)/);
      if (match?.[1]) {
        setBrief(decodeBase64UrlJson(match[1]));
      } else {
        setBrief(null);
      }
      setCheckedHash(true);
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  const readiness = useMemo(
    () => (brief ? computePackReadiness(brief) : { score: 0, checks: [] }),
    [brief],
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBlock(key);
      setTimeout(() => setCopiedBlock(null), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  const handleImport = () => {
    if (!brief) return;
    createProject(brief.projectName || brief.selectedTitle || "Imported Brief");
    updatePack({
      topic: brief.topic || "",
      selectedTitle: brief.selectedTitle || brief.titleVariants?.[0] || "",
      titleVariants: brief.titleVariants || [],
      thumbnailPrompt: brief.thumbnailPrompt || "",
      description: brief.description || "",
      tags: brief.tags || [],
      chapters: brief.chapters || [],
      notes: brief.notes || "",
    });
    toast.success("Imported brief into your Active Video Pack!");
    openDrawer();
  };

  if (!checkedHash) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
        Loading video production brief...
      </div>
    );
  }

  if (!brief) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
          <FaBoxOpen className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-outfit">
          Shareable YouTube Video Production Brief
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Open your Active Video Pack drawer from any tool, click <strong>Share Brief Link</strong>, and send a clean read-only production sheet to your video editor or thumbnail designer — with zero login or server storage.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={openDrawer}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold shadow-sm"
          >
            Open Active Video Pack
          </button>
          <Link
            href="/tools"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-bold hover:border-purple-300"
          >
            Browse All Tools <FaArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  const displayTitle =
    brief.selectedTitle || brief.titleVariants?.[0] || brief.projectName || "YouTube Video Production Brief";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Header Banner */}
      <div className="card-3d rounded-3xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-extrabold uppercase tracking-wider">
              <FaBoxOpen className="w-3 h-3" /> Editor &amp; Designer Video Brief
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-outfit tracking-tight">
              {displayTitle}
            </h1>
            {brief.topic && (
              <p className="text-sm text-slate-600">
                <strong>Working Topic:</strong> {brief.topic}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleImport}
              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm"
            >
              <FaBoxOpen className="w-3.5 h-3.5" /> Import to My Pack
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-purple-300 text-slate-800 text-xs font-bold"
            >
              <FaPrint className="w-3.5 h-3.5" /> Print / PDF
            </button>
          </div>
        </div>

        {/* Publish Readiness Bar */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Publish Readiness Score
            </span>
            <span
              className={`text-sm font-black px-2.5 py-0.5 rounded-full ${
                readiness.score >= 80
                  ? "bg-emerald-100 text-emerald-800"
                  : readiness.score >= 60
                    ? "bg-amber-100 text-amber-800"
                    : "bg-rose-100 text-rose-800"
              }`}
            >
              {readiness.score} / 100
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {readiness.checks.map((c) => (
              <div
                key={c.label}
                className="flex items-start gap-1.5 text-[11px] bg-white border border-slate-200/80 rounded-xl p-2"
              >
                {c.ok ? (
                  <FaCheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <FaExclamationTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 leading-tight">{c.label}</div>
                  <div className="text-slate-500">{c.hint}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Packaging & Thumbnail Direction */}
      {(brief.thumbnailPrompt || (brief.titleVariants && brief.titleVariants.length > 0)) && (
        <div className="card-3d rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-black text-slate-900 font-outfit flex items-center gap-2">
            <FaImage className="text-purple-600" /> Thumbnail Designer Brief &amp; A/B Titles
          </h2>
          {brief.thumbnailPrompt && (
            <div className="rounded-xl bg-purple-50 border border-purple-200 p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700">
                  Thumbnail Concept / Visual Prompt
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1 whitespace-pre-wrap">
                  {brief.thumbnailPrompt}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText("thumb", brief.thumbnailPrompt || "")}
                className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-purple-200 text-xs font-bold text-purple-800 shrink-0 print:hidden"
              >
                {copiedBlock === "thumb" ? <FaCheck className="inline mr-1" /> : <FaCopy className="inline mr-1" />}
                Copy
              </button>
            </div>
          )}
          {brief.titleVariants && brief.titleVariants.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700">Candidate A/B Titles:</div>
              <ul className="space-y-1.5">
                {brief.titleVariants.map((t, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  >
                    <span className="font-semibold text-slate-900">{t}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">{t.length}ch</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Description */}
      {brief.description && (
        <div className="card-3d rounded-3xl p-6 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-slate-900 font-outfit">SEO Video Description</h2>
            <button
              type="button"
              onClick={() => copyText("desc", brief.description || "")}
              className="cursor-pointer px-3 py-1 rounded-lg bg-slate-100 hover:bg-purple-100 text-xs font-bold text-slate-700 print:hidden"
            >
              {copiedBlock === "desc" ? "Copied" : "Copy Description"}
            </button>
          </div>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4">
            {brief.description}
          </p>
        </div>
      )}

      {/* Chapters, Tags & Notes */}
      {((brief.chapters && brief.chapters.length > 0) ||
        (brief.tags && brief.tags.length > 0) ||
        brief.notes) && (
        <div className="card-3d rounded-3xl p-6 space-y-5">
          {brief.chapters && brief.chapters.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-slate-900 font-outfit flex items-center gap-2">
                  <FaClock className="text-purple-600" /> Timestamp Chapters
                </h2>
                <button
                  type="button"
                  onClick={() => copyText("chapters", (brief.chapters || []).join("\n"))}
                  className="cursor-pointer px-3 py-1 rounded-lg bg-slate-100 hover:bg-purple-100 text-xs font-bold text-slate-700 print:hidden"
                >
                  {copiedBlock === "chapters" ? "Copied" : "Copy Chapters"}
                </button>
              </div>
              <pre className="text-xs sm:text-sm font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-4 overflow-x-auto">
                {brief.chapters.join("\n")}
              </pre>
            </div>
          )}
          {brief.tags && brief.tags.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-slate-900 font-outfit flex items-center gap-2">
                  <FaTags className="text-emerald-600" /> SEO Tags ({brief.tags.join(", ").length}/500 chars)
                </h2>
                <button
                  type="button"
                  onClick={() => copyText("tags", (brief.tags || []).join(", "))}
                  className="cursor-pointer px-3 py-1 rounded-lg bg-slate-100 hover:bg-purple-100 text-xs font-bold text-slate-700 print:hidden"
                >
                  {copiedBlock === "tags" ? "Copied" : "Copy CSV Tags"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {brief.tags.map((t, idx) => (
                  <span key={idx} className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}
          {brief.notes && (
            <div className="space-y-1.5">
              <h2 className="text-sm font-black text-slate-900">Production, Hook &amp; B-Roll Notes</h2>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{brief.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* Attribution Footer */}
      <div className="text-center text-xs text-slate-500 pt-2">
        Created with{" "}
        <Link href="/tools" className="font-bold text-purple-700 hover:underline">
          YouTube Tools Hub
        </Link>{" "}
        — Free zero-login creator studio.
      </div>
    </div>
  );
}
