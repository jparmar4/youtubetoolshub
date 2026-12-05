"use client";

import { useState } from "react";
import { FaCheck, FaDownload, FaLink } from "react-icons/fa";
import { trackResultCardShared } from "@/lib/analytics";

const CANONICAL_SITE_URL = "https://www.youtubetoolshub.com";

export interface ShareResultMetric {
  label: string;
  value: string;
}

export interface ShareResultCardProps {
  /** Tool slug used for analytics and canonical share URL generation */
  toolSlug: string;
  /** Calculator title displayed at the top of the 1200x630 PNG card */
  calculatorTitle: string;
  /** Highlighted primary calculated figure (e.g. Monthly Earnings or Valuation) */
  primaryMetric: ShareResultMetric;
  /** 2-3 supporting context metrics displayed below the primary result */
  supportingMetrics: ShareResultMetric[];
  /** Optional query params embedded into the shareable calculator link */
  shareParams?: Record<string, string | number | undefined>;
  /** Optional path override (defaults to /tools/[toolSlug]) */
  sharePath?: string;
  /** Optional eyebrow label */
  badgeText?: string;
  accent?: "emerald" | "purple" | "blue" | "slate";
  filename?: string;
  className?: string;
}

const ACCENT_THEME: Record<
  NonNullable<ShareResultCardProps["accent"]>,
  {
    stripe: string;
    pillBg: string;
    pillBorder: string;
    pillText: string;
    valueText: string;
  }
> = {
  emerald: {
    stripe: "#10b981",
    pillBg: "rgba(16, 185, 129, 0.16)",
    pillBorder: "rgba(52, 211, 153, 0.45)",
    pillText: "#6ee7b7",
    valueText: "#34d399",
  },
  purple: {
    stripe: "#7c3aed",
    pillBg: "rgba(124, 58, 237, 0.18)",
    pillBorder: "rgba(167, 139, 250, 0.45)",
    pillText: "#ddd6fe",
    valueText: "#c4b5fd",
  },
  blue: {
    stripe: "#2563eb",
    pillBg: "rgba(37, 99, 235, 0.18)",
    pillBorder: "rgba(96, 165, 250, 0.45)",
    pillText: "#bfdbfe",
    valueText: "#60a5fa",
  },
  slate: {
    stripe: "#0f172a",
    pillBg: "rgba(148, 163, 184, 0.18)",
    pillBorder: "rgba(148, 163, 184, 0.4)",
    pillText: "#e2e8f0",
    valueText: "#f8fafc",
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        let rest = [current, ...words.slice(i + 1)].join(" ");
        while (
          rest.length > 4 &&
          ctx.measureText(`${rest}...`).width > maxWidth
        ) {
          rest = rest.slice(0, -1);
        }
        lines.push(rest);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Renders a 1200x630 result card PNG purely via HTML5 Canvas.
 */
export function renderResultCardCanvas(options: {
  calculatorTitle: string;
  primaryMetric: ShareResultMetric;
  supportingMetrics: ShareResultMetric[];
  badgeText: string;
  accent: NonNullable<ShareResultCardProps["accent"]>;
}): HTMLCanvasElement {
  const WIDTH = 1200;
  const HEIGHT = 630;
  const theme = ACCENT_THEME[options.accent];

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas context unavailable");
  }

  // Deep slate editorial backdrop
  ctx.fillStyle = "#0b1120";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Inner surface frame
  drawRoundedRect(ctx, 44, 38, WIDTH - 88, HEIGHT - 76, 28);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
  ctx.stroke();

  // Single restrained top accent bar
  drawRoundedRect(ctx, 76, 38, WIDTH - 152, 6, 3);
  ctx.fillStyle = theme.stripe;
  ctx.fill();

  // Badge pill + calculator title
  ctx.font = "800 15px system-ui, -apple-system, Segoe UI, sans-serif";
  const badgeLabel = options.badgeText.toUpperCase();
  const badgeW = Math.min(460, ctx.measureText(badgeLabel).width + 36);
  drawRoundedRect(ctx, 88, 76, badgeW, 34, 17);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.pillBorder;
  ctx.stroke();
  ctx.fillStyle = theme.pillText;
  ctx.textBaseline = "middle";
  ctx.fillText(badgeLabel, 106, 93);

  ctx.font = "800 32px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#f8fafc";
  ctx.textBaseline = "top";
  const titleLine = wrapLines(ctx, options.calculatorTitle, WIDTH - 176, 1)[0] || "";
  ctx.fillText(titleLine, 88, 130);

  // Primary KPI panel
  drawRoundedRect(ctx, 88, 186, WIDTH - 176, 148, 20);
  ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.stroke();

  ctx.font = "700 16px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(options.primaryMetric.label.toUpperCase(), 116, 212);

  ctx.font = "900 62px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = theme.valueText;
  const primaryValLine =
    wrapLines(ctx, options.primaryMetric.value, WIDTH - 232, 1)[0] || "";
  ctx.fillText(primaryValLine, 116, 242);

  // Supporting metrics strip (2-3 cards)
  const metrics = options.supportingMetrics.slice(0, 3);
  const stripY = 356;
  const stripH = 140;
  const gap = 20;
  const innerW = WIDTH - 176;
  const colW =
    metrics.length > 0
      ? (innerW - gap * (metrics.length - 1)) / metrics.length
      : innerW;

  metrics.forEach((metric, index) => {
    const x = 88 + index * (colW + gap);
    drawRoundedRect(ctx, x, stripY, colW, stripH, 18);
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.stroke();

    ctx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = "#94a3b8";
    const lbl = wrapLines(ctx, metric.label.toUpperCase(), colW - 40, 1)[0] || "";
    ctx.fillText(lbl, x + 20, stripY + 24);

    ctx.font = "900 32px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = "#f8fafc";
    const valLines = wrapLines(ctx, metric.value, colW - 40, 2);
    valLines.forEach((line, lineIdx) => {
      ctx.fillText(line, x + 20, stripY + 56 + lineIdx * 36);
    });
  });

  // Footer divider + subtle watermark
  ctx.beginPath();
  ctx.moveTo(88, 524);
  ctx.lineTo(WIDTH - 88, 524);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.stroke();

  ctx.font = "600 16px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.textBaseline = "middle";
  ctx.fillText("2026–2027 Creator Benchmark Snapshot", 88, 558);

  const watermark = "Calculated on YouTubeToolsHub.com";
  ctx.font = "700 16px system-ui, -apple-system, Segoe UI, sans-serif";
  const wmWidth = ctx.measureText(watermark).width;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(watermark, WIDTH - 88 - wmWidth, 558);

  return canvas;
}

export default function ShareResultCard({
  toolSlug,
  calculatorTitle,
  primaryMetric,
  supportingMetrics,
  shareParams,
  sharePath,
  badgeText = "Creator Benchmark Result",
  accent = "purple",
  filename,
  className = "",
}: ShareResultCardProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyError, setCopyError] = useState("");

  const buildShareUrl = (): string => {
    const basePath = sharePath || `/tools/${toolSlug}`;
    const url = new URL(`${CANONICAL_SITE_URL}${basePath}`);
    if (shareParams) {
      for (const [key, value] of Object.entries(shareParams)) {
        if (value !== undefined && String(value).trim() !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  };

  const handleDownloadPng = () => {
    if (typeof document === "undefined") return;
    try {
      const canvas = renderResultCardCanvas({
        calculatorTitle,
        primaryMetric,
        supportingMetrics,
        badgeText,
        accent,
      });

      const resolvedFilename =
        filename || `${toolSlug}-result-card.png`;
      const finalName = resolvedFilename.endsWith(".png")
        ? resolvedFilename
        : `${resolvedFilename}.png`;

      const triggerDownload = (href: string, revoke?: () => void) => {
        const anchor = document.createElement("a");
        anchor.href = href;
        anchor.download = finalName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        if (revoke) setTimeout(revoke, 1500);
        setDownloaded(true);
        setTimeout(() => setDownloaded(false), 2600);
      };

      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((blob) => {
          if (blob) {
            const objectUrl = URL.createObjectURL(blob);
            triggerDownload(objectUrl, () => URL.revokeObjectURL(objectUrl));
          } else {
            triggerDownload(canvas.toDataURL("image/png"));
          }
        }, "image/png");
      } else {
        triggerDownload(canvas.toDataURL("image/png"));
      }

      trackResultCardShared({ tool_slug: toolSlug, method: "png_download" });
    } catch {
      // Ignore canvas failures in headless/restricted environments
    }
  };

  const handleCopyShareLink = async () => {
    setCopyError("");
    const url = buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2600);
      trackResultCardShared({ tool_slug: toolSlug, method: "copy_link" });
    } catch {
      setCopyError("Could not copy share link automatically. Copy from the address bar.");
    }
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-2.5 ${className}`.trim()}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Share Result Card (1200×630 PNG)
          </p>
          <p className="text-xs sm:text-sm font-semibold text-slate-800 truncate mt-0.5 tabular-nums">
            {calculatorTitle}:{" "}
            <span className="font-black text-slate-950">{primaryMetric.value}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white text-xs font-bold transition-colors shadow-2xs"
          >
            {downloaded ? (
              <FaCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <FaDownload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{downloaded ? "PNG Downloaded!" : "Download PNG Card"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 hover:border-purple-300 text-slate-800 text-xs font-bold transition-colors shadow-2xs"
          >
            {copiedLink ? (
              <FaCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <FaLink className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
            )}
            <span>{copiedLink ? "Link Copied!" : "Copy Shareable Link"}</span>
          </button>
        </div>
      </div>

      {copyError && (
        <p role="alert" className="text-xs font-medium text-amber-800">
          {copyError}
        </p>
      )}
    </div>
  );
}
