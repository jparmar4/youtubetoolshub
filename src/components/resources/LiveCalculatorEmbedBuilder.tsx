"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  FaCheck,
  FaCode,
  FaDesktop,
  FaExternalLinkAlt,
  FaSlidersH,
} from "react-icons/fa";
import { siteConfig } from "@/config/site";
import CopyButton from "@/components/ui/CopyButton";

export interface EmbeddableToolOption {
  slug: string;
  name: string;
  shortLabel: string;
  tagline: string;
}

export const TOP_LINKABLE_TOOLS: EmbeddableToolOption[] = [
  {
    slug: "youtube-earnings-calculator",
    name: "YouTube Earnings Calculator",
    shortLabel: "YouTube Earnings",
    tagline: "AdSense monthly & yearly payouts from views, RPM & country CPM",
  },
  {
    slug: "youtube-sponsorship-calculator",
    name: "Sponsorship Rate Calculator",
    shortLabel: "Sponsorship Rate",
    tagline: "Fair brand deal pricing across integrations & dedicated videos",
  },
  {
    slug: "youtube-llc-vs-s-corp-tax-savings-calculator",
    name: "LLC vs S-Corp Tax Calculator",
    shortLabel: "LLC vs S-Corp Tax",
    tagline: "Compare 2026 15.3% SE tax vs W-2 S-Corp savings by profit",
  },
  {
    slug: "youtube-shorts-vs-long-form-calculator",
    name: "Shorts vs Long-Form Calculator",
    shortLabel: "Shorts vs Long-Form",
    tagline: "Compare Shorts scale vs long-form AdSense & sponsor RPM",
  },
  {
    slug: "youtube-channel-valuation-calculator",
    name: "Channel Valuation Calculator",
    shortLabel: "Channel Valuation",
    tagline: "Estimate channel buyout multiples from monthly profit & RPM",
  },
];

type EmbedHeight = "520" | "650" | "760";
type BorderStyleMode = "light" | "clean";

const HEIGHT_OPTIONS: Array<{ value: EmbedHeight; label: string; hint: string }> = [
  { value: "520", label: "520px", hint: "Compact" },
  { value: "650", label: "650px", hint: "Balanced" },
  { value: "760", label: "760px", hint: "Full View" },
];

const BORDER_STYLE_OPTIONS: Array<{
  value: BorderStyleMode;
  label: string;
  inlineCss: string;
}> = [
  {
    value: "light",
    label: "Light Card Border",
    inlineCss:
      "border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;box-shadow:0 4px 16px rgba(15,23,42,0.06);",
  },
  {
    value: "clean",
    label: "Clean (Borderless)",
    inlineCss: "border:none;border-radius:12px;background:transparent;",
  },
];

interface LiveCalculatorEmbedBuilderProps {
  /** Lightweight catalog subset so `?tool=[other-slug]` from any ToolShell also works */
  extraTools?: EmbeddableToolOption[];
}

export default function LiveCalculatorEmbedBuilder({
  extraTools = [],
}: LiveCalculatorEmbedBuilderProps) {
  const searchParams = useSearchParams();
  const requestedToolSlug = searchParams?.get("tool")?.trim() || "";

  const allToolOptions = useMemo(() => {
    const map = new Map<string, EmbeddableToolOption>();
    for (const item of TOP_LINKABLE_TOOLS) {
      map.set(item.slug, item);
    }
    for (const item of extraTools) {
      if (!map.has(item.slug)) {
        map.set(item.slug, item);
      }
    }
    return map;
  }, [extraTools]);

  const urlSlug = allToolOptions.has(requestedToolSlug)
    ? requestedToolSlug
    : TOP_LINKABLE_TOOLS[0].slug;

  const [manualSelection, setManualSelection] = useState<{
    forUrlSlug: string;
    slug: string;
  } | null>(null);
  const [height, setHeight] = useState<EmbedHeight>("650");
  const [borderMode, setBorderMode] = useState<BorderStyleMode>("light");

  const selectedSlug =
    manualSelection && manualSelection.forUrlSlug === requestedToolSlug
      ? manualSelection.slug
      : urlSlug;

  const activeTool =
    allToolOptions.get(selectedSlug) ?? TOP_LINKABLE_TOOLS[0];
  const isCustomTool = !TOP_LINKABLE_TOOLS.some(
    (item) => item.slug === activeTool.slug,
  );
  const borderConfig =
    BORDER_STYLE_OPTIONS.find((b) => b.value === borderMode) ??
    BORDER_STYLE_OPTIONS[0];

  const embedUrl = `${siteConfig.url}/embed/tools/${activeTool.slug}`;
  const previewSrc = `/embed/tools/${activeTool.slug}`;
  const attributionUrl = `${siteConfig.url}/tools/${activeTool.slug}`;

  const embedSnippet = `<iframe src="${embedUrl}" width="100%" height="${height}" frameborder="0" loading="lazy" title="${activeTool.name} — YouTube Tools Hub" style="${borderConfig.inlineCss}width:100%;max-width:100%;overflow:auto;"></iframe>\n<p style="font-size:12px;margin-top:6px;">Powered by <a href="${attributionUrl}" target="_blank" rel="noopener">YouTube Tools Hub</a></p>`;

  return (
    <section
      id="calculator-embed"
      className="max-w-6xl mx-auto px-4 sm:px-6 pb-14"
      aria-labelledby="embed-builder-heading"
    >
      <div className="rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
        {/* Builder Header Strip */}
        <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 px-6 sm:px-8 py-6 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-extrabold uppercase tracking-wider mb-2">
              <FaCode className="w-3 h-3" />
              Interactive Embed Builder
            </span>
            <h2
              id="embed-builder-heading"
              className="text-2xl sm:text-3xl font-black font-outfit tracking-tight"
            >
              Live Calculator Embed Generator
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Pick a calculator, customize height and border styling, test the live widget below, and copy clean responsive HTML.
            </p>
          </div>
          <a
            href={attributionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 self-start md:self-center px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition-colors shrink-0"
          >
            <span>Open Full Tool</span>
            <FaExternalLinkAlt className="w-3 h-3" />
          </a>
        </div>

        {/* Step 1: Tool Selector */}
        <div className="p-6 sm:p-8 border-b border-slate-200 bg-slate-50/70 space-y-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-2">
              <FaSlidersH className="text-purple-600" />
              1. Choose a Linkable Calculator
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {TOP_LINKABLE_TOOLS.map((tool) => {
                const isSelected = activeTool.slug === tool.slug;
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() =>
                      setManualSelection({
                        forUrlSlug: requestedToolSlug,
                        slug: tool.slug,
                      })
                    }
                    aria-pressed={isSelected}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? "border-purple-600 bg-purple-50/90 ring-2 ring-purple-600/20 shadow-sm"
                        : "border-slate-200 bg-white hover:border-purple-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-xs font-extrabold leading-snug ${
                          isSelected ? "text-purple-900" : "text-slate-900"
                        }`}
                      >
                        {tool.name}
                      </span>
                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-purple-600 text-white inline-flex items-center justify-center shrink-0 mt-0.5">
                          <FaCheck className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed line-clamp-2">
                      {tool.tagline}
                    </p>
                  </button>
                );
              })}
            </div>

            {isCustomTool && (
              <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                <FaCheck className="w-3 h-3 text-emerald-700" />
                <span>
                  Pre-selected from tool page: {activeTool.name} (
                  <code>/embed/tools/{activeTool.slug}</code>)
                </span>
              </div>
            )}
          </div>

          {/* Step 2: Dimensions & Style Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                2. Widget Height
              </p>
              <div className="inline-flex flex-wrap gap-2">
                {HEIGHT_OPTIONS.map((opt) => {
                  const active = height === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setHeight(opt.value)}
                      aria-pressed={active}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-700 border-slate-200 hover:border-purple-400"
                      }`}
                    >
                      {opt.label}{" "}
                      <span
                        className={active ? "text-emerald-300" : "text-slate-500"}
                      >
                        ({opt.hint})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                3. Container Border Style
              </p>
              <div className="inline-flex flex-wrap gap-2">
                {BORDER_STYLE_OPTIONS.map((opt) => {
                  const active = borderMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBorderMode(opt.value)}
                      aria-pressed={active}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-700 border-slate-200 hover:border-purple-400"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Step 3: Live Preview + Ready-to-Paste HTML Output */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Live Interactive Preview */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 inline-flex items-center gap-1.5">
                <FaDesktop className="text-emerald-600" />
                Live Interactive Preview ({height}px)
              </span>
              <span className="text-[11px] font-mono text-slate-500 truncate">
                /embed/tools/{activeTool.slug}
              </span>
            </div>

            <div
              className={
                borderMode === "light"
                  ? "p-2 bg-slate-100/70 rounded-2xl"
                  : "p-2 bg-white rounded-2xl border border-dashed border-slate-200"
              }
            >
              <iframe
                key={`${activeTool.slug}-${height}-${borderMode}`}
                src={previewSrc}
                width="100%"
                height={height}
                title={`${activeTool.name} — YouTube Tools Hub`}
                className={
                  borderMode === "light"
                    ? "w-full rounded-2xl border border-slate-200 bg-white shadow-sm"
                    : "w-full rounded-xl border-0 bg-transparent"
                }
              />
              <p
                style={{ fontSize: "12px", marginTop: "6px" }}
                className="text-center text-slate-600"
              >
                Powered by{" "}
                <a
                  href={attributionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-700 font-semibold underline hover:text-purple-800"
                >
                  YouTube Tools Hub
                </a>
              </p>
            </div>
          </div>

          {/* Copy-Paste HTML Output */}
          <div className="lg:col-span-5 space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  4. Copy HTML Embed Snippet
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Includes responsive iframe &amp; clean semantic attribution.
                </p>
              </div>
              <CopyButton
                text={embedSnippet}
                variant="button"
                label="Copy HTML"
              />
            </div>

            <pre className="bg-slate-900 text-emerald-300 text-xs p-4 rounded-2xl overflow-x-auto leading-relaxed whitespace-pre-wrap break-all font-mono border border-slate-800">
              <code>{embedSnippet}</code>
            </pre>

            <div className="rounded-2xl bg-purple-50/80 border border-purple-200/80 p-4 text-xs text-slate-700 space-y-1.5">
              <p className="font-bold text-purple-950">
                Works out of the box on CMS &amp; static blogs
              </p>
              <p className="leading-relaxed">
                Paste directly into a WordPress Custom HTML block, Ghost HTML card, Webflow Embed, or Notion/Markdown guide. No API key or JavaScript SDK required.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
