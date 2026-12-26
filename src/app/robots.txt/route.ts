import { siteConfig } from "@/config/site";

/**
 * Custom robots.txt Route Handler (replaces app/robots.ts so we can emit
 * `Content-Signal` directives per https://contentsignals.org/ and Cloudflare
 * Agent Readiness Diagnostics, matching ai.txt, llms.txt, and /api/markdown).
 *
 * Deliberately NOT disallowed: /tools/compare/ and /tools/<slug>/<niche>.
 * Those URLs 308 to their canonical parent; a Disallow would hide the redirect.
 *
 * Deliberately NOT disallowed: /search. It carries noindex so Google must be
 * able to fetch it to honor the directive.
 */
export const dynamic = "force-static";

const DISALLOW = [
  "/api/",
  "/sign-in",
  "/dashboard",
  "/history",
  "/upgrade",
  "/auth/",
  "/_next/data/",
  "/cdn-cgi/",
] as const;

/** Public structured-data endpoints AI answer engines should always fetch. */
const AI_API_ALLOW = [
  "/api/ai-context",
  "/api/tools",
  "/api/faqs",
  "/api/markdown",
  "/api/mcp",
  "/api/discover-image",
] as const;

const GOOGLE_ADS_AND_DISCOVER_AGENTS = [
  "Mediapartners-Google",
  "AdsBot-Google",
  "AdsBot-Google-Mobile",
  "FeedFetcher-Google",
  "Google-Read-Aloud",
  "Google-InspectionTool",
  "Googlebot-Image",
  "Googlebot-News",
  "Googlebot-Video",
] as const;

const AI_AND_SEARCH_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "ChatGPT-Agent",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-Web",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "Google-Extended",
  "GoogleOther",
  "GoogleOther-Image",
  "GoogleOther-Video",
  "Google-CloudVertexBot",
  "Bingbot",
  "BingPreview",
  "MicrosoftPreview",
  "DuckDuckBot",
  "Slurp",
  "YandexBot",
  "Qwantify",
  "SeznamBot",
  "Yeti",
  "NaverBot",
  "MojeekBot",
  "meta-externalagent",
  "meta-webindexer",
  "meta-externalfetcher",
  "FacebookBot",
  "Applebot",
  "Applebot-Extended",
  "Amazonbot",
  "YouBot",
  "PhindBot",
  "CCBot",
  "DeepSeekBot",
  "MistralAI",
  "MistralAI-User",
  "BraveBot",
  "cohere-ai",
  "DuckAssistBot",
  "ImagesiftBot",
  "Diffbot",
  "omgili",
  "omgilibot",
  "TikTokSpider",
  "Bytespider",
] as const;

const BLOCKED_AGENTS = ["MegaIndex", "BLEXBot", "ZoominfoBot"] as const;

const CONTENT_SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=yes";

function buildGroup(
  userAgents: readonly string[],
  allow: readonly string[],
  disallow: readonly string[],
  contentSignal?: string,
): string {
  const lines: string[] = [];
  for (const ua of userAgents) {
    lines.push(`User-agent: ${ua}`);
  }
  for (const path of allow) {
    lines.push(`Allow: ${path}`);
  }
  for (const path of disallow) {
    lines.push(`Disallow: ${path}`);
  }
  if (contentSignal) {
    lines.push(contentSignal);
  }
  return lines.join("\n");
}

export async function GET() {
  const baseUrl = siteConfig.url;

  const body = [
    buildGroup(["*"], ["/", ...AI_API_ALLOW], DISALLOW, CONTENT_SIGNAL),
    buildGroup(
      GOOGLE_ADS_AND_DISCOVER_AGENTS,
      ["/", ...AI_API_ALLOW],
      ["/sign-in", "/dashboard", "/history", "/auth/"],
      CONTENT_SIGNAL,
    ),
    buildGroup(
      AI_AND_SEARCH_AGENTS,
      ["/", ...AI_API_ALLOW],
      DISALLOW,
      CONTENT_SIGNAL,
    ),
    buildGroup(BLOCKED_AGENTS, [], ["/"]),
    [
      `Sitemap: ${baseUrl}/sitemap-index.xml`,
      `Sitemap: ${baseUrl}/sitemap.xml`,
      `Sitemap: ${baseUrl}/sitemap-images.xml`,
      `Sitemap: ${baseUrl}/sitemap-news.xml`,
      `Sitemap: ${baseUrl}/sitemap-i18n.xml`,
    ].join("\n"),
  ].join("\n\n") + "\n";

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
