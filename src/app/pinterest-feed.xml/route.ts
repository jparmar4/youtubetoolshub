import { siteConfig } from "@/config/site";
import { getIndexableBlogPosts, toBlogIsoDate } from "@/config/blog";
import { resolveAuthor } from "@/config/blog/authors";
import { getCoverDimensions } from "@/config/blog/image-dimensions";
import { detectImageMimeType } from "@/lib/discover-image";
import { tools, type ToolCategoryId } from "@/config/tools";
import { countryCPMData } from "@/lib/cpm-data";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import { PIN_SIZE } from "@/lib/og-money";

type PinItem = {
  title: string;
  link: string;
  description: string;
  category: string;
  authorName: string;
  pubDateMs: number;
  imageUrl: string;
  imageMime: string;
  width: number;
  height: number;
  alt: string;
  ctaLabel: string;
};

const TOOL_CATEGORY_HASHTAGS: Record<ToolCategoryId, string> = {
  "thumbnail-media": "#YouTubeThumbnails #ThumbnailDesign #YouTubeCreator #YouTubeTips",
  "seo-metadata": "#YouTubeSEO #YouTubeTitles #YouTubeTags #YouTubeGrowth",
  "channel-growth": "#YouTubeGrowth #GrowYourChannel #ContentCreator #YouTubeStrategy",
  "analytics-earnings": "#YouTubeMonetization #YouTubeRPM #YouTubeCPM #CreatorEconomy",
  utilities: "#YouTubeTools #ContentCreator #YouTubeWorkflow #VideoMarketing",
};

const PRIORITY_TOOL_SLUGS = [
  "youtube-earnings-calculator",
  "youtube-sponsorship-calculator",
  "youtube-channel-valuation-calculator",
  "youtube-tax-deduction-calculator",
  "youtube-llc-vs-s-corp-tax-savings-calculator",
  "youtube-thumbnail-downloader",
  "youtube-title-generator",
  "youtube-tag-generator",
  "youtube-transcript-downloader",
  "youtube-niche-finder-quiz",
] as const;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cdata(value: string): string {
  return `<![CDATA[${value.replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
}

function blogHashtagsForCategory(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("monetiz") || lower.includes("tax") || lower.includes("business")) {
    return "#YouTubeMonetization #YouTubeRPM #CreatorEconomy #YouTubeTips";
  }
  if (lower.includes("thumb") || lower.includes("design") || lower.includes("brand")) {
    return "#YouTubeThumbnails #YouTubeBanner #YouTubeDesign #YouTubeCreator";
  }
  if (lower.includes("seo") || lower.includes("title") || lower.includes("tag")) {
    return "#YouTubeSEO #YouTubeTitles #YouTubeTags #YouTubeGrowth";
  }
  return "#YouTubeTips #YouTubeGrowth #ContentCreator #YouTubeTools";
}

export async function GET() {
  const siteUrl = siteConfig.url;
  const posts = getIndexableBlogPosts().filter((post) => Boolean(post.pinterestImage));
  const baseReviewMs = new Date(`${DATA_LAST_REVIEWED}T12:00:00.000Z`).getTime();

  const items: PinItem[] = [];

  // Build lookup of bespoke infographic blog posts (newest article date first)
  const sortedBlogPins = [...posts].sort(
    (a, b) =>
      new Date(toBlogIsoDate(b.updatedAt ?? b.date)).getTime() -
      new Date(toBlogIsoDate(a.updatedAt ?? a.date)).getTime(),
  );

  // 1. Hero calculator & CPM flagship pin + 18 bespoke vertical infographic blog pins
  const priorityCalculatorTool = tools.find((t) => t.slug === "youtube-earnings-calculator");
  const flagshipGuides = [
    {
      path: "/resources/youtube-cpm-rates",
      title: `YouTube CPM & RPM Rates by Country 2026 (${countryCPMData.length} Markets)`,
      summary: `Compare 2026 YouTube CPM & RPM payouts across ${countryCPMData.length} countries (US, UK, Canada, Australia, India) and estimate revenue interactively. #YouTubeCPM #YouTubeEarnings #YouTubeMonetization #YouTubeTips`,
      category: "Monetization Data",
      cta: "Browse the live country CPM table",
    },
    {
      path: "/research/youtube-cpm-rpm-report-2026",
      title: `2026 YouTube Pay Per 1,000 Views (${countryCPMData.length}-Country CPM & RPM Study)`,
      summary: `Explore audited 2026 YouTube CPM and RPM benchmarks across ${countryCPMData.length} countries, Long-Form vs Shorts RPM splits, and Top 12 high-CPM niches. #YouTubeCPM #YouTubeRPM #YouTubeMonetization #CreatorEconomy`,
      category: "Research & Benchmarks",
      cta: "View the full 2026 benchmark dataset",
    },
    {
      path: "/resources/youtube-monetization-guide",
      title: "YouTube Monetization Guide 2026 — YPP Rules, CPM vs RPM & Payouts",
      summary: "Complete 2026 YouTube Partner Program checklist (1k subs + 4k watch hours or 10M Shorts), 8 revenue streams, and Tier-1 RPM strategies. #YouTubeMonetization #YouTubePartnerProgram #YouTubeTips #GrowOnYouTube",
      category: "Monetization",
      cta: "Read the 2026 YouTube Monetization Guide",
    },
    {
      path: "/resources/youtube-algorithm-guide",
      title: "How the YouTube Algorithm Works in 2026 (7 Ranking Signals)",
      summary: "Breakdown of Home, Search, Suggested, and Shorts ranking factors in 2026 with actionable packaging and retention tips. #YouTubeAlgorithm #YouTubeSEO #YouTubeGrowth #ContentCreator",
      category: "YouTube SEO",
      cta: "Read the 2026 YouTube Algorithm Guide",
    },
  ];

  // Put Flagship CPM & Earnings first, followed by all 18 bespoke illustrated infographics, then remaining guides & tools
  if (priorityCalculatorTool) {
    const desc = priorityCalculatorTool.seoDescription || priorityCalculatorTool.description;
    items.push({
      title: `${priorityCalculatorTool.name} (Free, No Signup)`,
      link: `${siteUrl}/tools/${priorityCalculatorTool.slug}`,
      description: `${desc} ${TOOL_CATEGORY_HASHTAGS[priorityCalculatorTool.category]}`.trim(),
      category: priorityCalculatorTool.category,
      authorName: siteConfig.editorial.name,
      pubDateMs: baseReviewMs,
      imageUrl: `${siteUrl}/tools/${priorityCalculatorTool.slug}/pinterest-image`,
      imageMime: "image/png",
      width: PIN_SIZE.width,
      height: PIN_SIZE.height,
      alt: `${priorityCalculatorTool.name} — 2:3 Pinterest pin graphic`,
      ctaLabel: `Try the free ${priorityCalculatorTool.name} in your browser`,
    });
  }

  const firstGuide = flagshipGuides[0];
  items.push({
    title: firstGuide.title,
    link: `${siteUrl}${firstGuide.path}`,
    description: firstGuide.summary,
    category: firstGuide.category,
    authorName: siteConfig.editorial.name,
    pubDateMs: baseReviewMs,
    imageUrl: `${siteUrl}${firstGuide.path}/pinterest-image`,
    imageMime: "image/png",
    width: PIN_SIZE.width,
    height: PIN_SIZE.height,
    alt: firstGuide.title,
    ctaLabel: firstGuide.cta,
  });

  for (const post of sortedBlogPins) {
    const relPath = post.pinterestImage!;
    const imageUrl = relPath.startsWith("http") ? relPath : `${siteUrl}${relPath}`;
    const dims = getCoverDimensions(relPath) ?? { width: 848, height: 1264 };
    const author = resolveAuthor(post.author);
    const hashtags = blogHashtagsForCategory(post.category);

    items.push({
      title: post.title,
      link: `${siteUrl}/blog/${post.slug}`,
      description: `${post.metaDescription} ${hashtags}`.trim(),
      category: post.category,
      authorName: author.name,
      pubDateMs: baseReviewMs,
      imageUrl,
      imageMime: detectImageMimeType(imageUrl),
      width: dims.width,
      height: dims.height,
      alt: post.pinterestImageAlt || post.imageAlt || post.title,
      ctaLabel: "Read the free guide on YouTube Tools Hub",
    });
  }

  for (const guide of flagshipGuides.slice(1)) {
    items.push({
      title: guide.title,
      link: `${siteUrl}${guide.path}`,
      description: guide.summary,
      category: guide.category,
      authorName: siteConfig.editorial.name,
      pubDateMs: baseReviewMs,
      imageUrl: `${siteUrl}${guide.path}/pinterest-image`,
      imageMime: "image/png",
      width: PIN_SIZE.width,
      height: PIN_SIZE.height,
      alt: guide.title,
      ctaLabel: guide.cta,
    });
  }

  // Remaining interactive creator tools (high-CPM & utility tools prioritized first)
  const priorityOrder = new Map<string, number>(
    PRIORITY_TOOL_SLUGS.map((slug, idx) => [slug, idx]),
  );
  const orderedTools = tools
    .filter((tool) => tool.slug !== "youtube-earnings-calculator")
    .sort((a, b) => {
      const pa = priorityOrder.get(a.slug);
      const pb = priorityOrder.get(b.slug);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return a.name.localeCompare(b.name);
    });

  for (const tool of orderedTools) {
    const desc = tool.seoDescription || tool.description;
    const hashtags = TOOL_CATEGORY_HASHTAGS[tool.category] ?? TOOL_CATEGORY_HASHTAGS.utilities;
    items.push({
      title: `${tool.name} (Free, No Signup)`,
      link: `${siteUrl}/tools/${tool.slug}`,
      description: `${desc} ${hashtags}`.trim(),
      category: tool.category,
      authorName: siteConfig.editorial.name,
      pubDateMs: baseReviewMs,
      imageUrl: `${siteUrl}/tools/${tool.slug}/pinterest-image`,
      imageMime: "image/png",
      width: PIN_SIZE.width,
      height: PIN_SIZE.height,
      alt: `${tool.name} — 2:3 Pinterest pin graphic`,
      ctaLabel: `Try the free ${tool.name} in your browser`,
    });
  }

  // Assign deterministic descending timestamps preserving curated visual-first order
  items.forEach((item, idx) => {
    item.pubDateMs = baseReviewMs - idx * 3_600_000;
  });

  const rssItems = items
    .map((item) => {
      const pubDate = new Date(item.pubDateMs).toUTCString();
      const encodedHtml = `<figure><img src="${item.imageUrl}" alt="${item.alt.replace(/"/g, "&quot;")}" width="${item.width}" height="${item.height}" /></figure><p>${item.description}</p><p><a href="${item.link}">${item.ctaLabel}</a> — free in your browser with no signup.</p>`;

      return `
    <item>
      <title>${cdata(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${cdata(item.description)}</description>
      <author>${escapeXml(siteConfig.contact.email)} (${escapeXml(item.authorName)})</author>
      <category>${cdata(item.category)}</category>
      <enclosure url="${escapeXml(item.imageUrl)}" type="${item.imageMime}" length="0" />
      <media:content url="${escapeXml(item.imageUrl)}" medium="image" type="${item.imageMime}" width="${item.width}" height="${item.height}" />
      <content:encoded>${cdata(encodedHtml)}</content:encoded>
    </item>`;
    })
    .join("");

  const latestBuildDate = new Date(items[0]?.pubDateMs ?? baseReviewMs).toUTCString();

  const rssFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${cdata(`${siteConfig.name} — Pinterest Creator Pins (2:3 Vertical)`)}</title>
    <description>${cdata(`Vertical 2:3 creator infographics, YouTube RPM & CPM charts, thumbnail specs, and free browser tools from ${siteConfig.name}.`)}</description>
    <link>${escapeXml(siteUrl)}</link>
    <atom:link href="${escapeXml(`${siteUrl}/pinterest-feed.xml`)}" rel="self" type="application/rss+xml" />
    <language>en-us</language>
    <lastBuildDate>${latestBuildDate}</lastBuildDate>
    <image>
      <url>${escapeXml(`${siteUrl}/icon.svg`)}</url>
      <title>${escapeXml(siteConfig.name)}</title>
      <link>${escapeXml(siteUrl)}</link>
    </image>
    ${rssItems}
  </channel>
</rss>`;

  return new Response(rssFeed, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=1200, stale-while-revalidate=600",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
