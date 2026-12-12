import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { ES_TOOLS } from "./i18n/tools-es";
import { PT_TOOLS } from "./i18n/tools-pt";
import { WAVE1_CPM_CONFIG, WAVE1_HUB_CONFIG } from "./i18n/pages-es-pt";
import type { LocalizedToolContent, WaveLocale } from "./i18n/types";

export const SUPPORTED_WAVE_LOCALES: readonly WaveLocale[] = ["es", "pt"] as const;

export const WAVE1_TOOL_SLUGS = [
  "youtube-earnings-calculator",
  "youtube-thumbnail-downloader",
  "youtube-tag-extractor",
  "youtube-tag-generator",
  "youtube-title-generator",
  "youtube-description-generator",
  "youtube-hashtag-generator",
  "youtube-transcript-downloader",
  "youtube-sponsorship-calculator",
  "youtube-shorts-vs-long-form-calculator",
] as const;

export const WAVE1_BASE_PATHS: readonly string[] = [
  "/",
  "/resources/youtube-cpm-rates",
  ...WAVE1_TOOL_SLUGS.map((slug) => `/tools/${slug}`),
];

const WAVE1_ALLOWED_PATH_SET = new Set<string>(
  SUPPORTED_WAVE_LOCALES.flatMap((locale) =>
    WAVE1_BASE_PATHS.map((base) => (base === "/" ? `/${locale}` : `/${locale}${base}`)),
  ),
);

export function isWaveLocale(val: string): val is WaveLocale {
  return val === "es" || val === "pt";
}

export function isWave1AllowedPath(pathname: string): boolean {
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return WAVE1_ALLOWED_PATH_SET.has(normalized);
}

export function hasWave1Translation(basePath: string): boolean {
  const clean = basePath === "" ? "/" : basePath;
  return WAVE1_BASE_PATHS.includes(clean);
}

export function getLocalizedTool(
  locale: WaveLocale,
  slug: string,
): LocalizedToolContent | undefined {
  return locale === "es" ? ES_TOOLS[slug] : PT_TOOLS[slug];
}

export function getAllLocalizedTools(locale: WaveLocale): LocalizedToolContent[] {
  return WAVE1_TOOL_SLUGS.map((slug) => getLocalizedTool(locale, slug)).filter(
    (item): item is LocalizedToolContent => Boolean(item),
  );
}

export function getLocalizedHub(locale: WaveLocale) {
  return WAVE1_HUB_CONFIG[locale];
}

export function getLocalizedCpmPage(locale: WaveLocale) {
  return WAVE1_CPM_CONFIG[locale];
}

function buildLocaleUrl(locale: "en" | WaveLocale, basePath: string): string {
  const clean = basePath === "/" ? "" : basePath;
  if (locale === "en") return `${siteConfig.url}${clean || "/"}`.replace(/\/$/, clean ? "" : "");
  return `${siteConfig.url}/${locale}${clean}`;
}

/**
 * Generates canonical + full reciprocal hreflang map for a localized `/es` or `/pt` page.
 */
export function getWave1Alternates(
  locale: WaveLocale,
  basePath: string,
): NonNullable<Metadata["alternates"]> {
  const clean = basePath === "" ? "/" : basePath;
  const enUrl = clean === "/" ? siteConfig.url : `${siteConfig.url}${clean}`;
  const esUrl = buildLocaleUrl("es", clean);
  const ptUrl = buildLocaleUrl("pt", clean);
  const canonicalUrl = locale === "es" ? esUrl : ptUrl;

  return {
    canonical: canonicalUrl,
    languages: {
      en: enUrl,
      es: esUrl,
      pt: ptUrl,
      "x-default": enUrl,
    },
  };
}

/**
 * Attaches reciprocal `es` and `pt` hreflang entries onto an English page's alternates
 * ONLY when that exact route has a live localized translation in Wave-1.
 */
export function withWave1Alternates(
  basePath: string,
  baseAlternates?: Metadata["alternates"],
): Metadata["alternates"] {
  if (!hasWave1Translation(basePath)) return baseAlternates;
  const clean = basePath === "" ? "/" : basePath;
  const existingLanguages =
    (baseAlternates?.languages as Record<string, string> | undefined) ?? {};

  return {
    ...baseAlternates,
    languages: {
      ...existingLanguages,
      es: buildLocaleUrl("es", clean),
      pt: buildLocaleUrl("pt", clean),
    },
  };
}

export function getAllLocalizedSitemapEntries(): Array<{
  url: string;
  basePath: string;
  locale: WaveLocale;
}> {
  const entries: Array<{ url: string; basePath: string; locale: WaveLocale }> = [];
  for (const locale of SUPPORTED_WAVE_LOCALES) {
    for (const basePath of WAVE1_BASE_PATHS) {
      entries.push({
        locale,
        basePath,
        url: buildLocaleUrl(locale, basePath),
      });
    }
  }
  return entries;
}
