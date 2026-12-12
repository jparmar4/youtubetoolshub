import { ImageResponse } from "next/og";
import { MoneyShareImage, PIN_SIZE } from "@/lib/og-money";
import type { Tool, ToolCategoryId } from "@/config/tools";

type PinCategoryStyle = {
  eyebrow: string;
  accent: "emerald" | "purple";
  bullets: [string, string, string];
};

const CATEGORY_PIN_STYLE: Record<ToolCategoryId, PinCategoryStyle> = {
  "thumbnail-media": {
    eyebrow: "Free YouTube Thumbnail Tool",
    accent: "purple",
    bullets: [
      "HD 1280x720 & 4K creator workflow",
      "Zero login or browser extension",
      "Works instantly in your browser",
    ],
  },
  "seo-metadata": {
    eyebrow: "Free YouTube SEO Tool",
    accent: "purple",
    bullets: [
      "Optimized for 2026 YouTube Search",
      "Titles, tags, hashtags & chapters",
      "Free unlimited browser workflow",
    ],
  },
  "channel-growth": {
    eyebrow: "Free Channel Growth Tool",
    accent: "purple",
    bullets: [
      "Higher retention & niche research",
      "Plan content & hooks faster",
      "Free for every YouTube creator",
    ],
  },
  "analytics-earnings": {
    eyebrow: "2026 Creator Finance Tool",
    accent: "emerald",
    bullets: [
      "Tier-1 RPM, CPM & tax benchmarks",
      "Instant US, UK, CA & global math",
      "Free estimator · No signup",
    ],
  },
  utilities: {
    eyebrow: "Free YouTube Creator Utility",
    accent: "purple",
    bullets: [
      "Runs fast in your browser",
      "Clean copy & export workflow",
      "No login or Chrome extension",
    ],
  },
};

function trimSubtitle(raw: string, maxLen = 118): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 48 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;.\-]+$/, "")}…`;
}

export function renderPinterestPinResponse(opts: {
  eyebrow: string;
  title: string;
  subtitle: string;
  bullets: string[];
  accent?: "emerald" | "purple";
}) {
  return new ImageResponse(
    (
      <MoneyShareImage
        format="pin"
        accent={opts.accent ?? "purple"}
        eyebrow={opts.eyebrow}
        title={opts.title}
        subtitle={opts.subtitle}
        bullets={opts.bullets}
      />
    ),
    {
      ...PIN_SIZE,
      headers: {
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    },
  );
}

export function renderToolPinterestPin(tool: Tool) {
  const style = CATEGORY_PIN_STYLE[tool.category] ?? CATEGORY_PIN_STYLE.utilities;
  return renderPinterestPinResponse({
    eyebrow: style.eyebrow,
    accent: style.accent,
    title: tool.name,
    subtitle: trimSubtitle(tool.seoDescription || tool.description),
    bullets: [
      ...style.bullets,
      `youtubetoolshub.com/tools/${tool.slug}`,
    ],
  });
}
