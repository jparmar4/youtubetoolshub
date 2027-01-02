import { siteConfig } from "@/config/site";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import { getEarningsClusterHreflangMap } from "@/lib/seo";
import {
  SUPPORTED_WAVE_LOCALES,
  WAVE1_BASE_PATHS,
} from "@/lib/i18n-wave1";
import type { WaveLocale } from "@/lib/i18n/types";

export const dynamic = "force-static";

function toAbsUrl(locale: "en" | WaveLocale, basePath: string): string {
  const clean = basePath === "/" ? "" : basePath;
  if (locale === "en") return clean ? `${siteConfig.url}${clean}` : siteConfig.url;
  return `${siteConfig.url}/${locale}${clean}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const lastmod = `${DATA_LAST_REVIEWED}T00:00:00.000Z`;
  const urlBlocks: string[] = [];

  for (const locale of SUPPORTED_WAVE_LOCALES) {
    for (const basePath of WAVE1_BASE_PATHS) {
      const locUrl = toAbsUrl(locale, basePath);
      const enUrl = toAbsUrl("en", basePath);
      const altLinks =
        basePath === "/tools/youtube-earnings-calculator"
          ? Object.entries(getEarningsClusterHreflangMap())
              .map(
                ([lang, href]) =>
                  `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`,
              )
              .join("\n")
          : [
              `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(enUrl)}" />`,
              ...SUPPORTED_WAVE_LOCALES.map(
                (altLocale) =>
                  `    <xhtml:link rel="alternate" hreflang="${altLocale}" href="${escapeXml(toAbsUrl(altLocale, basePath))}" />`,
              ),
              `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(enUrl)}" />`,
            ].join("\n");

      urlBlocks.push(`  <url>
    <loc>${escapeXml(locUrl)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${basePath === "/" || basePath === "/resources/youtube-cpm-rates" ? "0.9" : "0.8"}</priority>
${altLinks}
  </url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlBlocks.join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
