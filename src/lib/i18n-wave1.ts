import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { getEarningsClusterHreflangMap } from "@/lib/seo";
import { ES_TOOLS } from "./i18n/tools-es";
import { PT_TOOLS } from "./i18n/tools-pt";
import { DE_TOOLS } from "./i18n/tools-de";
import { FR_TOOLS } from "./i18n/tools-fr";
import { HI_TOOLS } from "./i18n/tools-hi";
import { WAVE1_CPM_CONFIG, WAVE1_HUB_CONFIG } from "./i18n/pages-es-pt";
import { WAVE2_CPM_CONFIG, WAVE2_HUB_CONFIG } from "./i18n/pages-wave2";
import type {
  LocalizedCpmPageConfig,
  LocalizedHubConfig,
  LocalizedToolContent,
  WaveLocale,
} from "./i18n/types";

export const SUPPORTED_WAVE_LOCALES: readonly WaveLocale[] = [
  "es",
  "pt",
  "de",
  "fr",
  "hi",
] as const;

const TOOLS_BY_LOCALE: Record<WaveLocale, Record<string, LocalizedToolContent>> = {
  es: ES_TOOLS,
  pt: PT_TOOLS,
  de: DE_TOOLS,
  fr: FR_TOOLS,
  hi: HI_TOOLS,
};

const HUBS_BY_LOCALE: Record<WaveLocale, LocalizedHubConfig> = {
  ...WAVE1_HUB_CONFIG,
  ...WAVE2_HUB_CONFIG,
};

const CPM_BY_LOCALE: Record<WaveLocale, LocalizedCpmPageConfig> = {
  ...WAVE1_CPM_CONFIG,
  ...WAVE2_CPM_CONFIG,
};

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
  return (SUPPORTED_WAVE_LOCALES as readonly string[]).includes(val);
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
  return TOOLS_BY_LOCALE[locale]?.[slug];
}

export function getAllLocalizedTools(locale: WaveLocale): LocalizedToolContent[] {
  return WAVE1_TOOL_SLUGS.map((slug) => getLocalizedTool(locale, slug)).filter(
    (item): item is LocalizedToolContent => Boolean(item),
  );
}

export function getLocalizedHub(locale: WaveLocale): LocalizedHubConfig {
  return HUBS_BY_LOCALE[locale];
}

export function getLocalizedCpmPage(locale: WaveLocale): LocalizedCpmPageConfig {
  return CPM_BY_LOCALE[locale];
}

function buildLocaleUrl(locale: "en" | WaveLocale, basePath: string): string {
  const clean = basePath === "/" ? "" : basePath;
  if (locale === "en") return `${siteConfig.url}${clean || "/"}`.replace(/\/$/, clean ? "" : "");
  return `${siteConfig.url}/${locale}${clean}`;
}

/**
 * Generates canonical + full reciprocal hreflang map across all live localized hubs.
 */
export function getWave1Alternates(
  locale: WaveLocale,
  basePath: string,
): NonNullable<Metadata["alternates"]> {
  const clean = basePath === "" ? "/" : basePath;
  if (clean === "/tools/youtube-earnings-calculator") {
    return {
      canonical: buildLocaleUrl(locale, clean),
      languages: getEarningsClusterHreflangMap(),
    };
  }
  const enUrl = clean === "/" ? siteConfig.url : `${siteConfig.url}${clean}`;
  const languages: Record<string, string> = {
    en: enUrl,
    "x-default": enUrl,
  };
  for (const loc of SUPPORTED_WAVE_LOCALES) {
    languages[loc] = buildLocaleUrl(loc, clean);
  }

  return {
    canonical: buildLocaleUrl(locale, clean),
    languages,
  };
}

/**
 * Attaches reciprocal localized hreflang entries onto an English page's alternates
 * ONLY when that exact route has live translated editions.
 */
export function withWave1Alternates(
  basePath: string,
  baseAlternates?: Metadata["alternates"],
): Metadata["alternates"] {
  if (!hasWave1Translation(basePath)) return baseAlternates;
  const clean = basePath === "" ? "/" : basePath;
  const existingLanguages =
    (baseAlternates?.languages as Record<string, string> | undefined) ?? {};
  const added: Record<string, string> = {};
  for (const loc of SUPPORTED_WAVE_LOCALES) {
    added[loc] = buildLocaleUrl(loc, clean);
  }

  return {
    ...baseAlternates,
    languages: {
      ...existingLanguages,
      ...added,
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
