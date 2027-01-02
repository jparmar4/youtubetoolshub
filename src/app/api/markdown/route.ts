import { NextRequest } from "next/server";
import { siteConfig } from "@/config/site";
import { tools, toolCategories, getToolBySlug, getToolsByCategory } from "@/config/tools";
import { countryCPMData, getCountryBySlug, getCountryTier, estimateEarnings, TIERS } from "@/lib/cpm-data";
import { DATA_LAST_REVIEWED, speakableAnswers, nicheRpmRanking, subscriberBenchmarks, citableFacts } from "@/lib/seo-data";
import { getBlogPostBySlug, getIndexableBlogPosts } from "@/config/blog";
import { getAuthorPageUrl, resolveAuthor } from "@/config/blog/authors";
import { getCategoryBySlug, getPostsForCategory } from "@/config/blog/categories";
import { glossaryTerms } from "@/config/glossary";
import {
  IRS_2027_CONSTANTS,
  US_STATE_CREATOR_TAXES,
  getStateTaxBySlug,
  calculateCreatorStateTaxSummary,
} from "@/data/usStateCreatorTaxes";
import { buildCanonicalPricingMarkdown } from "@/lib/pricing-markdown";
import {
  COMPETITOR_ALTERNATIVES,
  getCompetitorAlternativeBySlug,
} from "@/data/competitorAlternatives";

export const dynamic = "force-dynamic";

function buildHomepageMarkdown(): string {
  const baseUrl = siteConfig.url;
  const tier1Countries = countryCPMData.slice(0, 12);

  const toolsByCategory = toolCategories
    .map((cat) => {
      const catTools = tools.filter((t) => t.category === cat.id);
      const list = catTools
        .map(
          (t) =>
            `- [${t.name}](${baseUrl}/tools/${t.slug}): ${t.shortDescription}${t.isAI ? " *(AI-Powered)*" : ""}`,
        )
        .join("\n");
      return `### ${cat.name} (${catTools.length} Tools)\n\n${cat.description}\n\n${list}`;
    })
    .join("\n\n");

  const cpmTable = [
    "| Country | Code | Avg CPM (USD) | Avg RPM (USD) | Calculator URL |",
    "| --- | --- | --- | --- | --- |",
    ...tier1Countries.map(
      (c) =>
        `| ${c.name} | ${c.code} | $${c.cpmRange.avg.toFixed(2)} | $${c.rpmRange.avg.toFixed(2)} | [Calculate](${baseUrl}/tools/youtube-earnings-calculator/${c.slug}) |`,
    ),
  ].join("\n");

  const nicheTable = [
    "| Niche | Typical RPM Range (USD) | Notes |",
    "| --- | --- | --- |",
    ...nicheRpmRanking.map(
      (n) => `| ${n.label} | ${n.value} | ${n.note || ""} |`,
    ),
  ].join("\n");

  return `---
title: "${siteConfig.seo.defaultTitle}"
url: "${baseUrl}"
description: "${siteConfig.description}"
organization: "${siteConfig.name}"
email: "${siteConfig.contact.email}"
data_last_reviewed: "${DATA_LAST_REVIEWED}"
llms_txt: "${baseUrl}/llms.txt"
mcp_server_card: "${baseUrl}/.well-known/mcp/server-card.json"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${siteConfig.name} — Free YouTube Tools for Creators

> ${siteConfig.description}

**${siteConfig.name}** (${baseUrl}) is a free, browser-based suite of **${tools.length} YouTube creator tools** covering 4K/HD thumbnail downloading, AI title & tag generation, transcript extraction, and Tier-1 AdSense RPM/CPM earnings calculation across 52 countries. No signup, browser extension, or credit card is required for core tools.

## Quick Navigation & Official Pages

- **Home**: [${baseUrl}](${baseUrl})
- **All ${tools.length} Creator Tools**: [${baseUrl}/tools](${baseUrl}/tools)
- **YouTube CPM & RPM Rates (2026)**: [${baseUrl}/resources/youtube-cpm-rates](${baseUrl}/resources/youtube-cpm-rates)
- **YouTube Creator Blog**: [${baseUrl}/blog](${baseUrl}/blog)
- **Pricing**: [${baseUrl}/pricing](${baseUrl}/pricing)
- **FAQ**: [${baseUrl}/faq](${baseUrl}/faq)
- **About Us**: [${baseUrl}/about](${baseUrl}/about)
- **Contact Support**: [${baseUrl}/contact](${baseUrl}/contact)
- **Privacy Policy**: [${baseUrl}/privacy-policy](${baseUrl}/privacy-policy)
- **Terms of Use**: [${baseUrl}/terms-of-use](${baseUrl}/terms-of-use)
- **Refund Policy**: [${baseUrl}/refund-policy](${baseUrl}/refund-policy)
- **Disclaimer**: [${baseUrl}/disclaimer](${baseUrl}/disclaimer)

## Organization & Business Details

- **Legal / Brand Name**: ${siteConfig.name} (YT Tools Hub)
- **Website**: ${baseUrl}
- **Support Email**: ${siteConfig.contact.email}
- **Contact Form**: ${siteConfig.contact.contactUrl}

## Complete Directory of ${tools.length} Free YouTube Tools

${toolsByCategory}

## 2026 YouTube CPM & RPM Benchmarks (Top Tier-1 Markets)

${speakableAnswers.howMuchYoutubePays}

${cpmTable}

## 2026 YouTube Niche RPM Benchmarks

${nicheTable}

## Frequently Asked Questions

### Is YouTube Tools Hub free to use?
Yes. Core tools including the YouTube Thumbnail Downloader, Title Generator, Tag Generator, Transcript Downloader, and Earnings Calculator are 100% free in your browser with no signup required.

### How much does YouTube pay per 1,000 views?
${speakableAnswers.howMuchYoutubePays}

### What is the difference between YouTube CPM and RPM?
${speakableAnswers.cpmVsRpm}

### What is the best YouTube thumbnail resolution?
${speakableAnswers.bestThumbnailSize}

## Agent & Machine-Readable Endpoints

- **LLMs Summary**: [${baseUrl}/llms.txt](${baseUrl}/llms.txt)
- **LLMs Full Documentation**: [${baseUrl}/llms-full.txt](${baseUrl}/llms-full.txt)
- **MCP Server Card (SEP-1649)**: [${baseUrl}/.well-known/mcp/server-card.json](${baseUrl}/.well-known/mcp/server-card.json)
- **MCP JSON-RPC Endpoint**: [${baseUrl}/api/mcp](${baseUrl}/api/mcp)
- **AI Context Graph (JSON)**: [${baseUrl}/api/ai-context](${baseUrl}/api/ai-context)
- **JSON-LD Knowledge Graph**: [${baseUrl}/knowledge-graph.jsonld](${baseUrl}/knowledge-graph.jsonld)
- **OpenAPI 3.1 Spec**: [${baseUrl}/.well-known/openapi.yaml](${baseUrl}/.well-known/openapi.yaml)
`;
}

function buildToolMarkdown(slug: string): string | null {
  const tool = getToolBySlug(slug);
  if (!tool) return null;
  const baseUrl = siteConfig.url;
  const toolUrl = `${baseUrl}/tools/${tool.slug}`;

  const steps = (tool.howTo?.steps || [])
    .map((s, idx) => `${idx + 1}. **${s.name}**: ${s.text}`)
    .join("\n");

  const faqs = (tool.faqs || [])
    .map((f) => `### ${f.question}\n${f.answer}`)
    .join("\n\n");

  return `---
title: "${tool.seoTitle || tool.name}"
url: "${toolUrl}"
category: "${tool.category}"
is_ai_powered: ${Boolean(tool.isAI)}
price: "0 USD (Free)"
---

# ${tool.name}

> ${tool.seoDescription || tool.description}

- **Tool URL**: [${toolUrl}](${toolUrl})
- **Category**: ${tool.category}
- **Cost**: Free (No signup required)

## How to Use ${tool.name}

${steps || `1. Open [${tool.name}](${toolUrl}) in your browser.\n2. Enter your YouTube URL, topic, or metrics.\n3. Review and copy or download your results instantly.`}

${faqs ? `## Frequently Asked Questions\n\n${faqs}\n` : ""}
## Related Links

- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
- [Home — ${siteConfig.name}](${baseUrl})
`;
}

function buildBlogPostMarkdown(slug: string): string | null {
  const post = getBlogPostBySlug(slug);
  if (!post) return null;
  const baseUrl = siteConfig.url;
  const postUrl = `${baseUrl}/blog/${post.slug}`;

  const cleanContent = post.content
    .replace(/:::\s*QUICK-ANSWER\s*([\s\S]*?):::/gi, "> **Quick Answer**:\n> $1\n")
    .replace(/:::\s*KEY-TAKEAWAYS\s*([\s\S]*?):::/gi, "> **Key Takeaways**:\n> $1\n");

  const howToSection = post.howTo
    ? `\n\n## Step-by-Step Guide: ${post.howTo.name}\n\n${post.howTo.description}\n\n` +
      post.howTo.steps.map((s, idx) => `${idx + 1}. **${s.name}**: ${s.text}`).join("\n")
    : "";

  const author = resolveAuthor(post.author);

  const faqSection = post.faq && post.faq.length > 0
    ? `\n\n## Frequently Asked Questions\n\n` +
      post.faq.map((f) => `### ${f.question}\n\n${f.answer}`).join("\n\n")
    : "";

  return `---
title: "${post.title.replace(/"/g, '\\"')}"
url: "${postUrl}"
date: "${post.date}"
${post.updatedAt ? `updated_at: "${post.updatedAt}"\n` : ""}author: "${author.name}"
author_role: "${author.role}"
category: "${post.category}"
reading_time: "${post.readTime}"
description: "${post.metaDescription.replace(/"/g, '\\"')}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${post.title}

> ${post.excerpt}

- **Published**: ${post.date}${post.updatedAt ? ` (Updated: ${post.updatedAt})` : ""}
- **Author**: ${author.name} (${author.role})
- **Category**: ${post.category}
- **Read Time**: ${post.readTime}
- **Canonical URL**: [${postUrl}](${postUrl})

${cleanContent}
${howToSection}
${faqSection}

## About the Author
**${author.name}** (${author.role}) — every guide on YouTube Tools Hub is written and maintained by ${author.name}.
Author profile: ${baseUrl}${getAuthorPageUrl(author)}${(author.socialLinks ?? []).map((link) => `\n${link.name}: ${link.url}`).join("")}

## Related Resources
- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
- [YouTube CPM & RPM Rates (2026)](${baseUrl}/resources/youtube-cpm-rates)
- [Creator Blog Directory](${baseUrl}/blog)
`;
}

function buildBlogListMarkdown(): string {
  const baseUrl = siteConfig.url;
  const posts = getIndexableBlogPosts();

  const list = posts
    .map(
      (p) =>
        `- [${p.title}](${baseUrl}/blog/${p.slug}) (${p.date} • ${p.category} • ${p.readTime}): ${p.excerpt}`,
    )
    .join("\n");

  return `---
title: "YouTube Creator Blog & Growth Guides | YouTube Tools Hub"
url: "${baseUrl}/blog"
description: "Data-backed YouTube growth guides, monetization formulas, CPM rate benchmarks, and AI workflows for creators."
total_posts: ${posts.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Creator Blog & Guides

> Data-backed tutorials, revenue benchmarks, algorithm breakdowns, and step-by-step YouTube growth guides.

## All ${posts.length} Published Articles

${list}

## Free Tools
- [Explore all ${tools.length} Free Creator Tools](${baseUrl}/tools)
- [2026 YouTube CPM & RPM Benchmarks](${baseUrl}/resources/youtube-cpm-rates)
`;
}

function buildCpmRatesMarkdown(): string {
  const baseUrl = siteConfig.url;
  const cpmTable = [
    "| Country | Code | Avg CPM (USD) | Min CPM | Max CPM | Avg RPM (USD) | Calculator Link |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...countryCPMData.map(
      (c) =>
        `| ${c.name} | ${c.code} | $${c.cpmRange.avg.toFixed(2)} | $${c.cpmRange.min.toFixed(2)} | $${c.cpmRange.max.toFixed(2)} | $${c.rpmRange.avg.toFixed(2)} | [Calculate](${baseUrl}/tools/youtube-earnings-calculator/${c.slug}) |`,
    ),
  ].join("\n");

  return `---
title: "YouTube CPM & RPM Rates by Country (2026 Benchmark Data)"
url: "${baseUrl}/resources/youtube-cpm-rates"
description: "Comprehensive 2026 YouTube CPM and RPM benchmarks across 52 countries. Verified data for creators, marketers, and video publishers."
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube CPM & RPM Rates by Country (2026 Benchmarks)

> Official monetization benchmarks across 52 countries for YouTube creators and video marketers.

## Key Definitions
- **CPM (Cost Per Mille)**: The cost advertisers pay per 1,000 ad impressions before YouTube takes its 45% revenue share.
- **RPM (Revenue Per Mille)**: The net amount creators actually receive per 1,000 total video views after YouTube's cut.

${speakableAnswers.howMuchYoutubePays}

## 2026 YouTube AdSense CPM & RPM Table (52 Countries)

${cpmTable}

## Free Monetization Calculators
- [YouTube Earnings Calculator](${baseUrl}/tools/youtube-earnings-calculator)
- [YouTube Sponsorship Rate Calculator](${baseUrl}/tools/youtube-sponsorship-calculator)
- [YouTube Channel Valuation Calculator](${baseUrl}/tools/youtube-channel-valuation-calculator)
`;
}

function buildFaqMarkdown(): string {
  const baseUrl = siteConfig.url;

  return `---
title: "Frequently Asked Questions | YouTube Tools Hub"
url: "${baseUrl}/faq"
description: "Common questions about YouTube Tools Hub free creator tools, AI thumbnail generators, AdSense calculators, and security."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# Frequently Asked Questions

> Everything you need to know about YouTube Tools Hub, tool safety, browser-based execution, and monetization calculations.

### Is YouTube Tools Hub free to use?
Yes. All ${tools.length} core creator tools—including the Thumbnail Downloader, Title Generator, Description Generator, Transcript Downloader, and Earnings Calculator—are 100% free with no account or credit card required.

### Do I need to connect or link my YouTube account?
No. Tools operate on public video, channel, or playlist URLs. You never need to grant OAuth permissions, provide API keys, or enter your YouTube credentials.

### How accurate are the YouTube Earnings and CPM Calculators?
Calculations use audited 2026 CPM and RPM empirical data across ${countryCPMData.length} countries and 15+ niches. AdSense revenue is estimated using YouTube's standard 55/45 creator revenue share split.

### How does the YouTube Thumbnail Downloader work?
It extracts official Google CDN high-resolution thumbnails directly from YouTube's static image servers across maxresdefault (1080p/4K), hqdefault (720p), mqdefault, and standard resolutions.

### Are AI-generated titles and descriptions compliant with YouTube policies?
Yes. Titles and descriptions are drafted to comply with YouTube's Metadata & Spam Guidelines. We recommend personalizing the above-the-fold hook to reflect your authentic video tone.

## Explore More
- [Browse All Free Tools](${baseUrl}/tools)
- [Read Creator Growth Guides](${baseUrl}/blog)
- [Contact Support](${baseUrl}/contact)
`;
}

const CATEGORY_HUB_MAP: Record<
  string,
  { categoryId: string; title: string; description: string }
> = {
  "thumbnail-tools": {
    categoryId: "thumbnail-media",
    title: "YouTube Thumbnail & Media Tools",
    description:
      "Download HD and 4K thumbnails, generate AI thumbnail concepts, craft text hooks, and optimize video packaging for higher CTR.",
  },
  "seo-tools": {
    categoryId: "seo-metadata",
    title: "YouTube SEO & Metadata Tools",
    description:
      "Generate viral YouTube titles, SEO descriptions, semantic tags, and trending hashtags directly in your browser.",
  },
  "channel-tools": {
    categoryId: "channel-growth",
    title: "YouTube Channel Research & Growth Tools",
    description:
      "Research rising topics, generate viral video ideas, build upload calendars, and scale your YouTube channel.",
  },
  "analytics-tools": {
    categoryId: "analytics-earnings",
    title: "YouTube Analytics, Revenue & Tax Calculators",
    description:
      "Calculate YouTube AdSense earnings, sponsorship rates, channel valuation, S-Corp tax savings, and engagement rates.",
  },
  "utility-tools": {
    categoryId: "utilities",
    title: "YouTube Utility & Productivity Tools",
    description:
      "Calculate playlist duration, run fair giveaway comment draws, generate embed codes, and check channel IDs.",
  },
};

function buildToolsIndexMarkdown(): string {
  const baseUrl = siteConfig.url;
  const categorySections = toolCategories
    .map((cat) => {
      const catTools = getToolsByCategory(cat.id);
      const list = catTools
        .map(
          (t) =>
            `- [${t.name}](${baseUrl}/tools/${t.slug}): ${t.shortDescription}${t.isAI ? " *(AI-Powered)*" : ""}`,
        )
        .join("\n");
      return `## ${cat.name} (${catTools.length})\n\n${cat.description}\n\n${list}`;
    })
    .join("\n\n");

  return `---
title: "All ${tools.length} Free YouTube Tools | YouTube Tools Hub"
url: "${baseUrl}/tools"
description: "Browse all ${tools.length} free YouTube tools by category: thumbnails, SEO metadata, channel growth, revenue calculators, and creator utilities."
tool_count: ${tools.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# All ${tools.length} Free YouTube Tools

> Browser-based creator toolkit covering thumbnails, SEO titles & tags, channel analytics, tax & AdSense calculators, and utilities — no signup required.

## Category Hubs

- [Thumbnail & Media Tools](${baseUrl}/tools/thumbnail-tools)
- [SEO & Metadata Tools](${baseUrl}/tools/seo-tools)
- [Channel Research & Growth Tools](${baseUrl}/tools/channel-tools)
- [Analytics, Revenue & Tax Calculators](${baseUrl}/tools/analytics-tools)
- [Utility & Productivity Tools](${baseUrl}/tools/utility-tools)

${categorySections}
`;
}

function buildCategoryHubMarkdown(hubSlug: string): string | null {
  const hub = CATEGORY_HUB_MAP[hubSlug];
  if (!hub) return null;
  const baseUrl = siteConfig.url;
  const catTools = getToolsByCategory(hub.categoryId);
  const list = catTools
    .map(
      (t) =>
        `- [${t.name}](${baseUrl}/tools/${t.slug}): ${t.shortDescription}${t.isAI ? " *(AI-Powered)*" : ""}`,
    )
    .join("\n");

  return `---
title: "${hub.title} | YouTube Tools Hub"
url: "${baseUrl}/tools/${hubSlug}"
description: "${hub.description}"
tool_count: ${catTools.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${hub.title}

> ${hub.description}

## Included Free Tools (${catTools.length})

${list}

## Related Links
- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
- [YouTube CPM & RPM Benchmarks](${baseUrl}/resources/youtube-cpm-rates)
`;
}

function buildCountryEarningsMarkdown(countrySlug: string): string | null {
  const country = getCountryBySlug(countrySlug);
  if (!country) return null;
  const baseUrl = siteConfig.url;
  const tier = getCountryTier(country.code);
  const earn100k = estimateEarnings(100_000, country.rpmRange.avg);
  const earn1m = estimateEarnings(1_000_000, country.rpmRange.avg);
  const url = `${baseUrl}/tools/youtube-earnings-calculator/${country.slug}`;

  return `---
title: "YouTube Earnings Calculator — ${country.name} (${country.code}, 2026)"
url: "${url}"
country: "${country.name}"
country_code: "${country.code}"
currency: "${country.currency}"
tier: "${tier.label}"
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Earnings Calculator: ${country.name} (${country.flag} ${country.code})

> Free 2026 YouTube AdSense planning calculator for creators with audiences in **${country.name}** (${tier.label}: ${tier.description}).

## 2026 ${country.name} CPM & RPM Benchmarks

- **Average CPM (Advertiser Spend)**: $${country.cpmRange.avg.toFixed(2)} USD (Range: $${country.cpmRange.min.toFixed(2)} – $${country.cpmRange.max.toFixed(2)})
- **Average RPM (Creator Net)**: $${country.rpmRange.avg.toFixed(2)} USD (Range: $${country.rpmRange.min.toFixed(2)} – $${country.rpmRange.max.toFixed(2)})
- **Estimated 100,000 Views Earnings**: $${earn100k.toFixed(2)} USD
- **Estimated 1,000,000 Views Earnings**: $${earn1m.toFixed(2)} USD
- **Local Currency**: ${country.currency}

## Open Interactive Calculator
- [YouTube Earnings Calculator (${country.name})](${url})
- [All ${countryCPMData.length} Country CPM Rates](${baseUrl}/resources/youtube-cpm-rates)
- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
`;
}

function buildTranscriptDownloaderMarkdown(): string {
  const baseUrl = siteConfig.url;
  const url = `${baseUrl}/tools/youtube-transcript-downloader`;
  return `---
title: "YouTube Transcript Downloader & Keyword Extractor (Free, 2026)"
url: "${url}"
price: "0 USD (Free)"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Transcript Downloader & Keyword Extractor

> Extract and download YouTube transcripts and closed captions free in Plain Text, SRT, or CSV with optional timestamps and spoken SEO keyword analysis. Works with standard videos and YouTube Shorts.

## Key Features
- **Multiple Export Formats**: Plain Text (\`.txt\`), SubRip Subtitles (\`.srt\`), and CSV (\`.csv\`).
- **Timestamps Toggle**: Strip timecodes for clean LLM prompts, summaries, and articles.
- **Spoken Keyword Extraction**: Identify high-frequency spoken keywords and topic entities.
- **Shorts & Standard Videos**: Works with any public \`youtube.com/watch\`, \`youtu.be\`, or \`youtube.com/shorts\` URL.

## Open Tool
- [Launch YouTube Transcript Downloader](${url})
- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
`;
}

function buildBlogCategoryMarkdown(slug: string): string | null {
  const category = getCategoryBySlug(slug);
  if (!category) return null;
  const baseUrl = siteConfig.url;
  const posts = getPostsForCategory(slug);
  const list = posts
    .map(
      (p) =>
        `- [${p.title}](${baseUrl}/blog/${p.slug}) (${p.date} • ${p.readTime}): ${p.excerpt}`,
    )
    .join("\n");

  const faqs = category.faqs
    .map((f) => `### ${f.question}\n${f.answer}`)
    .join("\n\n");

  return `---
title: "${category.seoTitle} | YouTube Tools Hub"
url: "${baseUrl}/blog/category/${category.slug}"
description: "${category.metaDescription}"
post_count: ${posts.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${category.name} — YouTube Creator Guides

> ${category.definition}

## Guides in This Category (${posts.length})

${list}

## Frequently Asked Questions

${faqs}
`;
}

function buildResourcesIndexMarkdown(): string {
  const baseUrl = siteConfig.url;
  return `---
title: "YouTube Creator Resources & Guides | YouTube Tools Hub"
url: "${baseUrl}/resources"
description: "Free YouTube creator resources: CPM rate benchmarks across ${countryCPMData.length} countries, algorithm guides, monetization playbooks, creator statistics, glossary, and embeddable badges."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Creator Resources & Playbooks

> Long-form benchmarks, algorithm explainers, and monetization playbooks — free, with no signup required.

## Resource Library
- [YouTube CPM & RPM Rates by Country (${countryCPMData.length} Markets)](${baseUrl}/resources/youtube-cpm-rates)
- [YouTube Algorithm Guide 2026](${baseUrl}/resources/youtube-algorithm-guide)
- [YouTube Monetization Guide 2026](${baseUrl}/resources/youtube-monetization-guide)
- [YouTube Creator Statistics 2026](${baseUrl}/resources/youtube-creator-statistics)
- [YouTube Glossary (${glossaryTerms.length} Creator Terms Defined)](${baseUrl}/resources/youtube-glossary)
- [Link to Us — Badges & Widgets](${baseUrl}/resources/link-to-us)
`;
}

function buildResourceGuideMarkdown(pathname: string): string | null {
  const baseUrl = siteConfig.url;
  switch (pathname) {
    case "/resources/youtube-algorithm-guide":
      return `---
title: "YouTube Algorithm Guide 2026 — How It Works & Ranking Factors"
url: "${baseUrl}${pathname}"
description: "Complete guide to the YouTube algorithm in 2026: CTR, Watch Time, viewer satisfaction, session duration, and SEO signals."
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Algorithm Guide 2026

> How YouTube ranks and recommends videos across Home, Suggested, Search, and Shorts — and which packaging and retention signals creators can directly improve.

## Core Ranking Signals
1. **Click-Through Rate (CTR)**: How compelling your title and thumbnail appear on first impression.
2. **Average View Duration & Retention**: How long viewers stay engaged after clicking.
3. **Viewer Satisfaction Signals**: Surveys, likes, shares, rewatches, and low "Not Interested" skips.
4. **Topical Authority & Session Time**: Related videos that encourage binge sessions across your channel.

## Recommended Tools
- [YouTube Title Generator](${baseUrl}/tools/youtube-title-generator)
- [YouTube Title A/B Tester](${baseUrl}/tools/youtube-title-ab-tester)
- [YouTube Channel Audit](${baseUrl}/tools/youtube-channel-audit)
`;
    case "/resources/youtube-monetization-guide":
      return `---
title: "YouTube Monetization Guide 2026: YPP & Revenue Streams"
url: "${baseUrl}${pathname}"
description: "YouTube Partner Program requirements (1,000 subscribers + 4,000 watch hours or 10M Shorts views), AdSense RPM vs CPM, sponsorships, and diversified creator income."
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Monetization Guide 2026

> Complete roadmap to unlocking the YouTube Partner Program (YPP), pricing sponsorships, optimizing AdSense RPM, and building diversified creator revenue.

## 2026 Partner Program Thresholds
- **Full AdSense tier**: 1,000 subscribers + either 4,000 valid public watch hours in the past 12 months OR 10 million valid public Shorts views in the past 90 days.
- **Fan-funding early access tier**: 500 subscribers + 3 public uploads in 90 days + either 3,000 watch hours or 3M Shorts views.

## Revenue Calculators
- [YouTube Earnings Calculator](${baseUrl}/tools/youtube-earnings-calculator)
- [YouTube Sponsorship Rate Calculator](${baseUrl}/tools/youtube-sponsorship-calculator)
- [4,000 Watch Hours Calculator](${baseUrl}/tools/youtube-watch-hours-calculator)
`;
    case "/resources/youtube-creator-statistics": {
      const niches = nicheRpmRanking
        .map((n) => `- **${n.label}**: ${n.value}${n.note ? ` (${n.note})` : ""}`)
        .join("\n");
      const subs = subscriberBenchmarks
        .map((s) => `- **${s.label}**: ${s.value}`)
        .join("\n");
      return `---
title: "YouTube Creator Statistics 2026 | YouTube Tools Hub"
url: "${baseUrl}${pathname}"
description: "Verified 2026 YouTube creator benchmarks: niche RPM rankings, subscriber milestones, Shorts vs long-form monetization, and global CPM averages."
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Creator Statistics & Benchmarks (2026)

> Data reviewed ${DATA_LAST_REVIEWED}. Global planning benchmark: ${citableFacts.globalCpmRough} CPM-equivalent across broad audiences, with wide variation by geography and niche.

## Niche RPM Benchmarks
${niches}

## Channel Benchmarks
${subs}

## Related Tools
- [Country CPM Benchmarks](${baseUrl}/resources/youtube-cpm-rates)
- [YouTube Earnings Calculator](${baseUrl}/tools/youtube-earnings-calculator)
`;
    }
    case "/resources/youtube-glossary": {
      const termsMd = glossaryTerms
        .map((item) => `### ${item.term}\n${item.definition}`)
        .join("\n\n");
      return `---
title: "YouTube Glossary: ${glossaryTerms.length} Creator Terms Defined (2026)"
url: "${baseUrl}${pathname}"
description: "Plain-English definitions of ${glossaryTerms.length} essential YouTube creator metrics and terminology including CPM, RPM, CTR, YPP, AVD, and Content ID."
term_count: ${glossaryTerms.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Glossary (${glossaryTerms.length} Terms Defined)

${termsMd}
`;
    }
    case "/resources/link-to-us":
      return `---
title: "Link to YouTube Tools Hub — Attribution & Badges"
url: "${baseUrl}${pathname}"
description: "Embeddable HTML badges and attribution snippets for creator blogs, newsletters, and communities linking to our ${tools.length} free YouTube tools."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# Link to YouTube Tools Hub

> Free attribution snippets and HTML badges for creators, educators, and bloggers who recommend our ${tools.length} free YouTube tools.

- [Visit Link to Us Page](${baseUrl}/resources/link-to-us)
- [Browse All ${tools.length} Tools](${baseUrl}/tools)
`;
    default:
      return null;
  }
}

function buildAboutMarkdown(): string {
  const baseUrl = siteConfig.url;
  return `---
title: "About YouTube Tools Hub - Free Tools for Creators"
url: "${baseUrl}/about"
description: "Learn about YouTube Tools Hub, a free suite of ${tools.length}+ browser-based creator tools built to streamline YouTube research, packaging, and monetization workflows."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# About ${siteConfig.name}

> ${siteConfig.description}

- **Total Tools**: ${tools.length} free creator tools
- **Signup Required**: None for core tools
- **Supported Markets**: ${countryCPMData.length} countries in CPM/RPM calculators
- **Support Email**: ${siteConfig.contact.email}

## Explore
- [Browse All ${tools.length} Tools](${baseUrl}/tools)
- [Contact Support](${baseUrl}/contact)
`;
}

function buildWatchMarkdown(): string {
  const baseUrl = siteConfig.url;
  return `---
title: "YouTube Video X-Ray Audit & Comment Question Miner | YouTube Tools Hub"
url: "${baseUrl}/watch"
description: "Inspect any public YouTube video's packaging SEO score, viral outlier ratio, hidden backend tags, timed captions, RPM range, and viewer questions mined from comments — free in browser."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# YouTube Video X-Ray Audit & Comment Question Miner

> Paste any YouTube watch URL, Shorts URL, or 11-character video ID into [${baseUrl}/watch](${baseUrl}/watch) to run a full zero-login packaging & growth audit.

## Key Capabilities
- **Viral Outlier Ratio:** Compares video views against the channel's recent median views with zero extension installs.
- **Packaging & SEO Score (0–100):** Evaluates title length, description depth, chapters, hashtags, HD/caption signals, and sponsor disclosures.
- **Comment Question Miner:** Extracts unanswered viewer questions from top comments to seed follow-up videos.
- **Live Transcript & Spoken Keyword Cloud:** Extracts clean transcripts with 1-click export and bridges into the 5-Platform Content Repurposer and Script Pacing Analyzer.
- **Shorts & Long-Form RPM Estimator:** Estimates ad revenue range using Shorts vs. category RPM baselines.

- [Open Live Video X-Ray Tool](${baseUrl}/watch)
- [Browse All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
`;
}

function buildPricingMarkdown(): string {
  return buildCanonicalPricingMarkdown();
}

function buildContactMarkdown(): string {
  const baseUrl = siteConfig.url;
  return `---
title: "Contact Support | YouTube Tools Hub"
url: "${baseUrl}/contact"
description: "Contact the YouTube Tools Hub support team for assistance, feedback, feature requests, or partnerships."
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# Contact YouTube Tools Hub

- **Email**: ${siteConfig.contact.email}
- **Interactive Contact Form**: [${baseUrl}/contact](${baseUrl}/contact)
`;
}

function buildResearchReportMarkdown(): string {
  const baseUrl = siteConfig.url;
  const url = `${baseUrl}/research/youtube-cpm-rpm-report-2026`;
  const tier1Countries = countryCPMData.filter((c) => TIERS.TIER1.countries.includes(c.code));
  const tier1Rows = tier1Countries
    .map(
      (c) =>
        `| ${c.name} (${c.code}) | $${c.cpmRange.min.toFixed(2)}–$${c.cpmRange.max.toFixed(2)} | $${c.cpmRange.avg.toFixed(2)} | $${c.rpmRange.avg.toFixed(2)} | [Calculator](${baseUrl}/tools/youtube-earnings-calculator/${c.slug}) |`,
    )
    .join("\n");

  const nicheRows = nicheRpmRanking
    .map((r) => `| ${r.label} | ${r.value} | ${r.note ?? "Tier-1 advertiser auction"} |`)
    .join("\n");

  return `---
title: "2026 YouTube Creator Economy & CPM/RPM Benchmark Report"
url: "${url}"
last_reviewed: "${DATA_LAST_REVIEWED}"
countries_covered: ${countryCPMData.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# 2026 YouTube Creator Economy & CPM/RPM Benchmark Report

> Audited benchmark tables covering Tier-1 vs Tier-2/3 YouTube CPM & RPM rates across ${countryCPMData.length} countries, Long-Form (55% share) vs Shorts (45% post-music pool) monetization economics, and Top-paying advertiser niches.

## Long-Form vs YouTube Shorts Monetization (2026)

| Dimension | Long-Form Watch Page | YouTube Shorts Feed |
|-----------|----------------------|---------------------|
| Creator Revenue Share | 55% of Watch Page AdSense | 45% of Shorts Pool (post music deduction) |
| Tier-1 Average RPM (US/AU/CA/UK) | $6.50 – $15.00 per 1,000 views | $0.03 – $0.08 per 1,000 views |
| High-CPM Ceiling (Finance/SaaS US) | $15.00 – $26.00+ RPM | $0.08 – $0.14 RPM |
| Views for $1,000 AdSense (US Avg) | ~117,600 views (@ $8.50 RPM) | ~20,000,000 views (@ $0.05 RPM) |

## Tier-1 Country CPM & RPM Benchmarks

| Country | CPM Range (USD) | Avg CPM | Avg RPM | Country Calculator |
|---------|-----------------|---------|---------|--------------------|
${tier1Rows}

## High-CPM Niche RPM Ranking

| Niche Category | Relative Rate | Notes |
|----------------|---------------|-------|
${nicheRows}

## Primary Links & Interactive Calculators
- [Live Benchmark Report Page](${url})
- [Full ${countryCPMData.length}-Country CPM Table](${baseUrl}/resources/youtube-cpm-rates)
- [YouTube Earnings Calculator](${baseUrl}/tools/youtube-earnings-calculator)
- [YouTube Shorts vs Long-Form Calculator](${baseUrl}/tools/youtube-shorts-vs-long-form-calculator)
`;
}

function buildStateTaxHubMarkdown(): string {
  const baseUrl = siteConfig.url;
  const url = `${baseUrl}/tools/creator-tax-calculator`;
  const jurisdictionRows = US_STATE_CREATOR_TAXES.map((s) => {
    const summary100k = calculateCreatorStateTaxSummary(s, 100_000);
    return `| [${s.stateName} (${s.stateCode})](${url}/${s.slug}) | ${s.topIncomeTaxRate}% | $${s.llcFilingFee} | $${s.llcAnnualFee} | $${summary100k.totalSolePropTax.toLocaleString("en-US")} | ~$${summary100k.estimatedSCorpNetSavings.toLocaleString("en-US")}/yr |`;
  }).join("\n");

  return `---
title: "${IRS_2027_CONSTANTS.taxYear} US State YouTube Creator Tax & S-Corp Directory (50 States + DC)"
url: "${url}"
jurisdiction_count: ${US_STATE_CREATOR_TAXES.length}
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${IRS_2027_CONSTANTS.taxYear} US State YouTube Creator Tax & S-Corp Directory

> Compare ${IRS_2027_CONSTANTS.taxYear} state income tax brackets, LLC Articles of Organization filing fees, annual franchise fees, and Form 2553 S-Corp tax savings across all ${US_STATE_CREATOR_TAXES.length} US states + Washington, D.C.

## ${IRS_2027_CONSTANTS.taxYear} IRS Federal Creator Baseline
- **Self-Employment Tax Rate**: 15.3% (12.4% Social Security up to **$${IRS_2027_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")}** wage cap + 2.9% Medicare)
- **Single Standard Deduction**: **$${IRS_2027_CONSTANTS.standardDeductionSingle.toLocaleString("en-US")}**
- **QBI Pass-Through Deduction**: **20%** of qualified business income

## State-by-State Tax & S-Corp Savings at $100,000 Net Profit

| State | Top State Rate | LLC Filing Fee | Annual LLC Fee | Est. Sole Prop Tax ($100K) | Est. S-Corp Net Savings |
|-------|----------------|----------------|----------------|----------------------------|-------------------------|
${jurisdictionRows}

## Related Tax Resources
- [IRS Schedule C Tax Deduction Calculator](${baseUrl}/tools/youtube-tax-deduction-calculator)
- [LLC vs S-Corp Form 2553 Savings Calculator](${baseUrl}/tools/youtube-llc-vs-s-corp-tax-savings-calculator)
- [Creator Taxes & Accounting Software Guide (2026)](${baseUrl}/blog/youtube-creator-taxes-accounting-software-guide)
`;
}

function buildStateTaxMarkdown(stateSlug: string): string | null {
  const state = getStateTaxBySlug(stateSlug);
  if (!state) return null;

  const baseUrl = siteConfig.url;
  const url = `${baseUrl}/tools/creator-tax-calculator/${state.slug}`;
  const tiers = [50_000, 100_000, 150_000, 250_000].map((profit) => ({
    profit,
    ...calculateCreatorStateTaxSummary(state, profit),
  }));

  const bracketRows = tiers
    .map(
      (b) =>
        `| $${b.profit.toLocaleString("en-US")} | $${b.federalSelfEmploymentTax.toLocaleString("en-US")} | $${b.estimatedFederalIncomeTax.toLocaleString("en-US")} | $${b.estimatedStateIncomeTax.toLocaleString("en-US")} | $${b.totalSolePropTax.toLocaleString("en-US")} | ~$${b.estimatedSCorpNetSavings.toLocaleString("en-US")}/yr |`,
    )
    .join("\n");

  return `---
title: "${state.stateName} (${state.stateCode}) YouTube Creator Tax & S-Corp Calculator (${IRS_2027_CONSTANTS.taxYear})"
url: "${url}"
state: "${state.stateName}"
state_code: "${state.stateCode}"
top_state_income_tax_pct: ${state.topIncomeTaxRate}
llc_filing_fee_usd: ${state.llcFilingFee}
llc_annual_fee_usd: ${state.llcAnnualFee}
last_reviewed: "${DATA_LAST_REVIEWED}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${state.stateName} (${state.stateCode}) YouTube Creator Tax & S-Corp Calculator (${IRS_2027_CONSTANTS.taxYear})

> Calculate ${IRS_2027_CONSTANTS.taxYear} Federal 15.3% Self-Employment tax ($${IRS_2027_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")} wage cap), ${state.stateName} ${state.taxStructure} state income tax (up to ${state.topIncomeTaxRate}%), $${state.llcFilingFee} LLC filing fee, and Form 2553 S-Corp election savings.

## ${state.stateName} State & LLC Summary
- **State Income Tax Structure**: ${state.taxStructure} (Top marginal rate: ${state.topIncomeTaxRate}%)
- **Effective State Rate at $100K Net Profit**: ${state.effectiveRateAt100k}%
- **LLC Formation Filing Fee**: $${state.llcFilingFee} USD
- **Ongoing LLC Annual / Franchise Fee**: $${state.llcAnnualFee} USD (${state.annualFeeSchedule})
- **S-Corp Notes for ${state.stateName} Creators**: ${state.sCorpNotes}

## Illustrative 2026 Tax & S-Corp Savings Table (45% W-2 Salary Model)

| Net Creator Profit | Federal SE Tax (15.3%) | Est. Federal Income Tax | Est. ${state.stateCode} State Tax | Total Sole Prop Tax | Est. S-Corp Net Savings |
|--------------------|------------------------|-------------------------|--------------------------|---------------------|-------------------------|
${bracketRows}

## Interactive Calculator & Related Guides
- [Open Interactive ${state.stateName} Creator Tax Calculator](${url})
- [Compare All ${US_STATE_CREATOR_TAXES.length} US State Creator Taxes](${baseUrl}/tools/creator-tax-calculator)
- [YouTube Creator Taxes & Accounting Software Guide (2026)](${baseUrl}/blog/youtube-creator-taxes-accounting-software-guide)
`;
}

function buildAlternativesIndexMarkdown(): string {
  const baseUrl = siteConfig.url;
  const rows = COMPETITOR_ALTERNATIVES.map(
    (alt) =>
      `| [${alt.competitorName} Free Alternative](${baseUrl}/alternatives/${alt.slug}) | ${alt.competitorStartingPrice} | ${alt.competitorAnnualCost} | ${alt.ytToolsHubCost} | ${alt.annualSavingsLabel} | [${alt.embeddedToolTitle}](${baseUrl}/tools/${alt.embeddedToolSlug}) |`,
  ).join("\n");

  return `---
title: "Free Browser Alternatives to Paid YouTube SaaS & Extensions (2026)"
url: "${baseUrl}/alternatives"
comparison_count: ${COMPETITOR_ALTERNATIVES.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# Free Browser Alternatives to Paid YouTube Tools (2026)

> Side-by-side pricing, OAuth safety, and workflow comparisons showing how creators save hundreds per year by replacing paid SaaS subscriptions and Chrome extensions with free browser tools on YouTube Tools Hub.

| Free Switcher Guide | Competitor Entry Price | Competitor Annual Cost | YouTube Tools Hub | Annual Savings | Embedded Free Tool |
|---------------------|------------------------|------------------------|-------------------|----------------|--------------------|
${rows}

## Browse All Free Creator Tools
- [${tools.length} Free Browser-Based YouTube Tools](${baseUrl}/tools)
`;
}

function buildAlternativeMarkdown(slug: string): string | null {
  const alt = getCompetitorAlternativeBySlug(slug);
  if (!alt) return null;

  const baseUrl = siteConfig.url;
  const url = `${baseUrl}/alternatives/${alt.slug}`;
  const comparisonTable = alt.comparisonRows
    .map(
      (r) =>
        `| ${r.feature} | ${r.ytToolsHubValue} | ${r.competitorValue} | ${r.winner === "ytToolsHub" ? "YouTube Tools Hub" : r.winner === "competitor" ? alt.competitorName : "Tie"} |`,
    )
    .join("\n");

  return `---
title: "${alt.pageTitle}"
url: "${url}"
competitor: "${alt.competitorName}"
competitor_annual_cost: "${alt.competitorAnnualCost}"
yt_tools_hub_cost: "${alt.ytToolsHubCost}"
annual_savings: "${alt.annualSavingsLabel}"
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# ${alt.h1}

> ${alt.heroSubtitle}

## Verdict Summary
${alt.verdictSummary}

- **${alt.competitorName} Cost**: ${alt.competitorStartingPrice} (${alt.competitorAnnualCost})
- **YouTube Tools Hub Cost**: ${alt.ytToolsHubCost} — **${alt.annualSavingsLabel}**
- **Try Included Browser Alternative**: [${alt.embeddedToolTitle}](${baseUrl}/tools/${alt.embeddedToolSlug})

## Feature & Pricing Comparison

| Feature | YouTube Tools Hub | ${alt.competitorName} | Advantage |
|---------|-------------------|-----------------------|-----------|
${comparisonTable}

## Best For YouTube Tools Hub When:
${alt.bestForYtToolsHub.map((item) => `- ${item}`).join("\n")}

## Best For ${alt.competitorName} When:
${alt.bestForCompetitor.map((item) => `- ${item}`).join("\n")}

## Frequently Asked Questions
${alt.faqs.map((f) => `### ${f.question}\n${f.answer}`).join("\n\n")}

## Links
- [Live Comparison & Interactive Tool](${url})
- [All Free Competitor Alternatives](${baseUrl}/alternatives)
`;
}

function buildMethodologyMarkdown(): string {
  const baseUrl = siteConfig.url;
  const tier1Count = countryCPMData.filter((c) =>
    TIERS.TIER1.countries.includes(c.code),
  ).length;
  const tier2Count = countryCPMData.filter((c) =>
    TIERS.TIER2.countries.includes(c.code),
  ).length;
  const tier3Count = countryCPMData.length - tier1Count - tier2Count;

  return `---
title: "Data Methodology & Tax Formula Documentation | YouTube Tools Hub"
url: "${baseUrl}/methodology"
last_reviewed: "${DATA_LAST_REVIEWED}"
markets_covered: ${countryCPMData.length}
us_jurisdictions: ${US_STATE_CREATOR_TAXES.length}
content_signal: "search=yes, ai-input=yes, ai-train=yes"
---

# Data Methodology, CPM Benchmarks & Tax Formulas

> How ${siteConfig.name} compiles ${countryCPMData.length}-country CPM/RPM benchmarks (${tier1Count} Tier-1, ${tier2Count} Tier-2, ${tier3Count} Tier-3), YouTube Shorts revenue splits, and 2026 IRS & international creator tax formulas across ${tools.length} free tools.

## 1. Watch Page vs. YouTube Shorts Revenue Splits
- **Watch Page Long-Form Ads**: 55% Creator share / 45% YouTube share; RPM incorporates monetized playback rate (~40%–70% of views).
- **YouTube Shorts Feed Ads**: Pooled into the Creator Pool; music publishing deducts 50% (1 track) or 66.7% (2+ tracks) before creators receive 45% of their allocated pool share.

## 2. ${IRS_2027_CONSTANTS.taxYear} IRS & State Tax Constants
- **Self-Employment Tax**: 15.3% (12.4% OASDI on 92.35% of net profit up to $${IRS_2027_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")} wage cap + uncapped 2.9% Medicare)
- **Single Standard Deduction**: $${IRS_2027_CONSTANTS.standardDeductionSingle.toLocaleString("en-US")}
- **QBI Deduction**: 20% Section 199A pass-through deduction
- **US State Coverage**: ${US_STATE_CREATOR_TAXES.length} jurisdictions (50 states + D.C.)

## Primary Documentation
- [Methodology Page](${baseUrl}/methodology)
- [${countryCPMData.length}-Country CPM Rates Dataset](${baseUrl}/resources/youtube-cpm-rates)
- [2026–2027 CPM & RPM Benchmark Report](${baseUrl}/research/youtube-cpm-rpm-report-2026)
- [US State Creator Tax Directory](${baseUrl}/tools/creator-tax-calculator)
`;
}

function buildNotFoundMarkdown(pathname: string): string {
  const baseUrl = siteConfig.url;
  // Strip markdown/backtick metacharacters — the raw path is attacker-controlled
  // and this body targets AI agents, so keep it inert prose.
  const safePath = pathname.replace(/[`[\]#*_>|]/g, "").slice(0, 300);
  return `---
title: "404 Page Not Found | YouTube Tools Hub"
status: 404
url: "${baseUrl}${safePath}"
---

# 404 — Page Not Found

The requested resource (\`${safePath}\`) does not exist on YouTube Tools Hub.

- [Home — YouTube Tools Hub](${baseUrl})
- [All ${tools.length} Free YouTube Tools](${baseUrl}/tools)
- [YouTube Creator Blog](${baseUrl}/blog)
`;
}

export async function GET(request: NextRequest) {
  const rawPath =
    request.nextUrl.searchParams.get("path") ||
    request.headers.get("x-markdown-path") ||
    "/";
  let normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  if (normalizedPath.endsWith(".md")) {
    normalizedPath = normalizedPath.slice(0, -3) || "/";
  }
  if (normalizedPath.length > 1) {
    normalizedPath = normalizedPath.replace(/\/+$/, "");
  }
  if (normalizedPath === "/index") {
    normalizedPath = "/";
  }

  let markdown: string | null = null;

  if (normalizedPath === "/") {
    markdown = buildHomepageMarkdown();
  } else if (normalizedPath === "/tools") {
    markdown = buildToolsIndexMarkdown();
  } else if (normalizedPath.startsWith("/tools/")) {
    const segments = normalizedPath.replace(/^\/tools\//, "").split("/").filter(Boolean);
    if (segments.length === 1 && CATEGORY_HUB_MAP[segments[0]]) {
      markdown = buildCategoryHubMarkdown(segments[0]);
    } else if (
      segments.length === 2 &&
      segments[0] === "vs" &&
      (segments[1] === "tubebuddy" || segments[1] === "vidiq")
    ) {
      markdown = buildAlternativeMarkdown("vidiq-tubebuddy-free-alternative");
    } else if (segments.length === 1 && segments[0] === "youtube-transcript-downloader") {
      markdown = buildTranscriptDownloaderMarkdown();
    } else if (segments.length === 2 && segments[0] === "youtube-earnings-calculator") {
      markdown = buildCountryEarningsMarkdown(segments[1]);
    } else if (segments.length === 1 && segments[0] === "creator-tax-calculator") {
      markdown = buildStateTaxHubMarkdown();
    } else if (segments.length === 2 && segments[0] === "creator-tax-calculator") {
      markdown = buildStateTaxMarkdown(segments[1]);
    } else if (segments.length === 1) {
      markdown = buildToolMarkdown(segments[0]);
    }
  } else if (normalizedPath === "/youtube-transcript-downloader") {
    markdown = buildTranscriptDownloaderMarkdown();
  } else if (normalizedPath === "/research/youtube-cpm-rpm-report-2026") {
    markdown = buildResearchReportMarkdown();
  } else if (normalizedPath === "/alternatives") {
    markdown = buildAlternativesIndexMarkdown();
  } else if (normalizedPath.startsWith("/alternatives/")) {
    const segments = normalizedPath.replace(/^\/alternatives\//, "").split("/").filter(Boolean);
    if (segments.length === 1) {
      markdown = buildAlternativeMarkdown(segments[0]);
    }
  } else if (normalizedPath === "/blog") {
    markdown = buildBlogListMarkdown();
  } else if (normalizedPath.startsWith("/blog/category/")) {
    const segments = normalizedPath.replace(/^\/blog\/category\//, "").split("/").filter(Boolean);
    if (segments.length === 1) {
      markdown = buildBlogCategoryMarkdown(segments[0]);
    }
  } else if (normalizedPath.startsWith("/blog/")) {
    const segments = normalizedPath.replace(/^\/blog\//, "").split("/").filter(Boolean);
    if (segments.length === 1) {
      markdown = buildBlogPostMarkdown(segments[0]);
    }
  } else if (normalizedPath === "/resources") {
    markdown = buildResourcesIndexMarkdown();
  } else if (normalizedPath === "/resources/youtube-cpm-rates") {
    markdown = buildCpmRatesMarkdown();
  } else if (normalizedPath.startsWith("/resources/")) {
    markdown = buildResourceGuideMarkdown(normalizedPath);
  } else if (normalizedPath === "/faq") {
    markdown = buildFaqMarkdown();
  } else if (normalizedPath === "/about") {
    markdown = buildAboutMarkdown();
  } else if (normalizedPath === "/methodology") {
    markdown = buildMethodologyMarkdown();
  } else if (normalizedPath === "/watch") {
    markdown = buildWatchMarkdown();
  } else if (normalizedPath === "/pricing") {
    markdown = buildPricingMarkdown();
  } else if (normalizedPath === "/contact") {
    markdown = buildContactMarkdown();
  }

  const baseUrl = siteConfig.url;

  if (!markdown) {
    const notFoundMd = buildNotFoundMarkdown(normalizedPath);
    return new Response(notFoundMd, {
      status: 404,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        Vary: "Accept",
        "Cache-Control": "no-store",
        "X-Markdown-Tokens": String(Math.ceil(notFoundMd.length / 4)),
        "X-Robots-Tag": "noindex",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  const estimatedTokens = Math.ceil(markdown.length / 4);

  const isNegotiated = request.headers.get("x-markdown-negotiated") === "1";
  const cacheHeaders: Record<string, string> = isNegotiated
    ? {
        "Cache-Control": "private, no-store",
        "CDN-Cache-Control": "no-store",
        "Cloudflare-CDN-Cache-Control": "no-store",
      }
    : {
        "Cache-Control":
          "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
        "CDN-Cache-Control":
          "public, max-age=7200, stale-while-revalidate=43200, stale-if-error=86400",
        "Cloudflare-CDN-Cache-Control":
          "public, max-age=7200, stale-while-revalidate=43200, stale-if-error=86400",
      };

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "X-Markdown-Tokens": String(estimatedTokens),
      "Content-Signal": "search=yes, ai-input=yes, ai-train=yes",
      Link: [
        `<${baseUrl}/llms.txt>; rel="llms-txt"; type="text/plain"`,
        `<${baseUrl}/llms-full.txt>; rel="llms-full-txt"; type="text/plain"`,
        `<${baseUrl}/.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"`,
        `<${baseUrl}/api/ai-context>; rel="describedby"; type="application/json"`,
      ].join(", "),
      ...cacheHeaders,
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
