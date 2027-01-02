import { tools, type Tool } from "@/config/tools";

/** High-intent tool slugs to push for monetization + rankings */
export const PRIORITY_TOOL_SLUGS = [
  "youtube-thumbnail-downloader",
  "youtube-keyword-difficulty-checker",
  "youtube-title-generator",
  "youtube-tag-generator",
  "youtube-earnings-calculator",
  "youtube-monetization-checker",
  "youtube-repurposer",
  "youtube-niche-outlier-explorer",
  "youtube-loudness-checker",
  "youtube-thumbnail-comparator",
  "youtube-script-pacing-analyzer",
  "youtube-ads-cost-calculator",
  "youtube-video-summary-generator",
  "youtube-subscribe-link-generator",
  "youtube-adsense-fee-calculator",
  "youtube-sponsorship-calculator",
  "youtube-channel-valuation-calculator",
  "youtube-tax-deduction-calculator",
  "youtube-outlier-calculator",
  "youtube-embed-code-generator",
  "youtube-tag-extractor",
  "youtube-description-generator",
  "youtube-channel-audit",
  "youtube-ai-thumbnail-generator",
  "youtube-hashtag-generator",
  "youtube-video-ideas-generator",
] as const;

const CATEGORY_TOOL_MAP: Record<string, string[]> = {
  "YouTube SEO": [
    "youtube-keyword-difficulty-checker",
    "youtube-title-generator",
    "youtube-tag-generator",
    "youtube-tag-extractor",
    "youtube-description-generator",
    "youtube-script-pacing-analyzer",
    "youtube-repurposer",
    "youtube-channel-audit",
    "youtube-embed-code-generator",
  ],
  Monetization: [
    "youtube-earnings-calculator",
    "youtube-monetization-checker",
    "youtube-ads-cost-calculator",
    "youtube-adsense-fee-calculator",
    "youtube-sponsorship-calculator",
    "youtube-channel-valuation-calculator",
    "youtube-tax-deduction-calculator",
    "youtube-llc-vs-s-corp-tax-savings-calculator",
    "youtube-engagement-rate-calculator",
  ],
  Thumbnails: [
    "youtube-thumbnail-downloader",
    "youtube-thumbnail-comparator",
    "youtube-thumbnail-generator",
    "youtube-ai-thumbnail-generator",
    "youtube-ai-thumbnail-prompt",
    "youtube-thumbnail-feed-previewer",
    "thumbnail-critique",
  ],
  Shorts: [
    "youtube-shorts-script-planner",
    "shorts-series-planner",
    "youtube-hashtag-generator",
    "youtube-title-generator",
    "youtube-video-ideas-generator",
  ],
  Growth: [
    "youtube-niche-outlier-explorer",
    "channel-outlier-scanner",
    "youtube-subscribe-link-generator",
    "youtube-outlier-calculator",
    "youtube-video-ideas-generator",
    "youtube-content-calendar-generator",
    "youtube-channel-audit",
    "youtube-trend-helper",
  ],
  Equipment: [
    "youtube-loudness-checker",
    "youtube-script-pacing-analyzer",
    "youtube-banner-logo-maker",
    "youtube-channel-name-generator",
    "youtube-intro-script-generator",
  ],
  AI: [
    "youtube-repurposer",
    "youtube-video-summary-generator",
    "youtube-ai-thumbnail-generator",
    "youtube-ai-thumbnail-prompt",
    "youtube-title-generator",
    "youtube-description-generator",
  ],
};

/**
 * Real post categories (30 drifting strings across 86 posts) → entries in
 * CATEGORY_TOOL_MAP. The fuzzy includes-match already catches variants like
 * "YouTube Growth" → Growth and "AI Tools" → AI; these aliases cover the
 * misses ("SEO & Metadata", "Thumbnail & Design", "Business", …) so posts
 * get topical tool links instead of falling straight to priority fallbacks.
 */
const CATEGORY_ALIASES: Record<string, string[]> = {
  "YouTube SEO": ["SEO", "SEO & Growth", "SEO & Metadata", "SEO Tools", "SEO Tips"],
  Monetization: ["Business", "YouTube Monetization", "Finance"],
  Thumbnails: ["Thumbnail & Design", "Thumbnail & CTR", "Design & Branding"],
  Growth: [
    "Content Strategy",
    "Content Ideas",
    "Getting Started",
    "Analytics & Growth",
  ],
  Equipment: [
    "Video Editing",
    "YouTube Gear",
    "Creator Gear",
    "Scripting",
    "YouTube Tutorials",
  ],
  AI: ["Automation", "Tools & Automation", "Tool Reviews", "YouTube Tools"],
};

const KEYWORD_TOOL_HINTS: Array<{ pattern: RegExp; slugs: string[] }> = [
  {
    pattern: /youtube.?algorithm|algorithm.?explained|algorithm.?2027|viewed.?vs.?swiped/i,
    slugs: [
      "channel-outlier-scanner",
      "hook-auditor",
      "ab-packaging-studio",
      "youtube-channel-audit",
    ],
  },
  {
    pattern: /niche.?finder|profitable.?niche|b2b.?niche|high.?cpm.?niche/i,
    slugs: ["youtube-niche-finder-quiz", "youtube-earnings-calculator"],
  },
  {
    pattern: /shorts.*monetiz|rolling.?10m|feb.*2027.*shorts/i,
    slugs: [
      "youtube-shorts-vs-long-form-calculator",
      "youtube-shorts-music-royalty-split-calculator",
    ],
  },
  {
    pattern: /business.?bank|adsense.?payment|payment.?schedule|intermediary|swift|wire/i,
    slugs: ["youtube-adsense-fee-calculator", "youtube-earnings-calculator"],
  },
  {
    pattern: /membership|patreon|fourthwall/i,
    slugs: [
      "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
      "youtube-earnings-calculator",
    ],
  },
  {
    pattern: /summary|summariz|transcript|repurpos|notes/i,
    slugs: [
      "youtube-video-summary-generator",
      "youtube-transcript-downloader",
      "youtube-intro-script-generator",
      "youtube-description-generator",
      "youtube-timestamp-generator",
    ],
  },
  {
    pattern: /ads.?cost|cpv|cpc|google.?ads|ad.?spend|ad.?budget|cost.?per.?view|in-stream.?cost/i,
    slugs: ["youtube-ads-cost-calculator", "youtube-earnings-calculator"],
  },
  {
    pattern: /subscribe.?link|auto.?subscribe|\?sub_confirmation=1|confirmation.?dialog|subscriber.?growth/i,
    slugs: ["youtube-subscribe-link-generator", "youtube-channel-audit"],
  },
  {
    pattern: /outlier|viral.?ratio|benchmark|view.?to.?sub|viral.?video|10x.?views/i,
    slugs: ["youtube-outlier-calculator", "channel-outlier-scanner", "youtube-engagement-rate-calculator"],
  },
  {
    pattern: /embed|iframe|responsive.?embed|embed.?generator|embed.?code/i,
    slugs: ["youtube-embed-code-generator"],
  },
  {
    pattern: /wire.?fee|intermediary.?bank|adsense.?fee|bank.?fee|payout.?fee|forex.?fee|swift.?fee/i,
    slugs: ["youtube-adsense-fee-calculator", "youtube-earnings-calculator"],
  },
  { pattern: /sponsor|brand.?deal|media.?kit/i, slugs: ["youtube-sponsorship-calculator"] },
  { pattern: /valuation|channel.?worth|sell.*channel|buy.*channel/i, slugs: ["youtube-channel-valuation-calculator"] },
  { pattern: /s.?corp|llc.?tax/i, slugs: ["youtube-llc-vs-s-corp-tax-savings-calculator"] },
  { pattern: /patreon|fourthwall|membership.?fee/i, slugs: ["patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator"] },
  { pattern: /shorts.?music|royalty.?split|music.?tax/i, slugs: ["youtube-shorts-music-royalty-split-calculator"] },
  { pattern: /feed.?preview|safe.?zone|timestamp.?block/i, slugs: ["youtube-thumbnail-feed-previewer"] },
  { pattern: /tax|write.?off|deduct/i, slugs: ["youtube-tax-deduction-calculator"] },
  {
    pattern: /thumbnail|ctr|click.?through/i,
    slugs: [
      "youtube-thumbnail-downloader",
      "thumbnail-critique",
      "ab-packaging-studio",
      "youtube-thumbnail-generator",
      "youtube-ai-thumbnail-generator",
    ],
  },
  {
    pattern: /cpm|rpm|earn|monetiz|adsense|revenue|pay per|1 million views|media kit|sponsorship/i,
    slugs: ["youtube-earnings-calculator", "youtube-engagement-rate-calculator"],
  },
  {
    pattern: /1000 subscribers|1,000 subscribers|first 1000|watch hours|partner program/i,
    slugs: ["youtube-channel-audit", "youtube-video-ideas-generator", "youtube-content-calendar-generator"],
  },
  {
    pattern: /hook|retention|intro.?script|first.?30.?sec|drop.?off/i,
    slugs: ["hook-auditor", "youtube-intro-script-generator", "ab-packaging-studio"],
  },
  {
    pattern: /\btags?\b|keyword/i,
    slugs: ["youtube-tag-generator", "youtube-tag-extractor"],
  },
  {
    pattern: /title|headline/i,
    slugs: ["youtube-title-generator", "youtube-title-ab-tester"],
  },
  {
    pattern: /description|metadata|seo/i,
    slugs: [
      "youtube-description-generator",
      "youtube-tag-generator",
      "youtube-title-generator",
    ],
  },
  {
    pattern: /short/i,
    slugs: [
      "youtube-shorts-script-planner",
      "youtube-hashtag-generator",
      "youtube-video-ideas-generator",
    ],
  },
  {
    pattern: /algorithm|growth|subscriber|views/i,
    slugs: [
      "youtube-channel-audit",
      "youtube-video-ideas-generator",
      "youtube-content-calendar-generator",
    ],
  },
  {
    pattern: /hashtag/i,
    slugs: ["youtube-hashtag-generator"],
  },
  {
    pattern: /calendar|batch|schedule|ideas/i,
    slugs: [
      "youtube-content-calendar-generator",
      "youtube-video-ideas-generator",
    ],
  },
  {
    pattern: /tubebuddy|vidiq|alternative/i,
    slugs: [
      "youtube-tag-generator",
      "youtube-title-generator",
      "youtube-channel-audit",
    ],
  },
];

function resolveTools(slugs: string[]): Tool[] {
  const seen = new Set<string>();
  const result: Tool[] = [];
  for (const slug of slugs) {
    if (seen.has(slug)) continue;
    const tool = tools.find((t) => t.slug === slug);
    if (tool) {
      seen.add(slug);
      result.push(tool);
    }
  }
  return result;
}

/**
 * Pick related free tools for a blog post based on category + keywords.
 * Used for internal linking / AEO contextual CTAs.
 */
export function getRelatedToolsForPost(
  post: {
    category?: string;
    keywords?: string[];
    title?: string;
    slug?: string;
  },
  limit = 4,
): Tool[] {
  const slugs: string[] = [];

  const haystack = [
    post.title || "",
    post.slug || "",
    ...(post.keywords || []),
  ].join(" ");

  for (const hint of KEYWORD_TOOL_HINTS) {
    if (hint.pattern.test(haystack)) {
      slugs.push(...hint.slugs);
    }
  }

  if (post.category) {
    const cat = post.category.toLowerCase();
    // 1. Direct alias hit
    for (const [mapKey, aliases] of Object.entries(CATEGORY_ALIASES)) {
      if (aliases.some((a) => a.toLowerCase() === cat)) {
        slugs.push(...CATEGORY_TOOL_MAP[mapKey]);
        break;
      }
    }
    // 2. Fuzzy match for unaliased variants
    const catKey = Object.keys(CATEGORY_TOOL_MAP).find(
      (k) =>
        cat.includes(k.toLowerCase()) ||
        k.toLowerCase().includes(cat),
    );
    if (catKey) slugs.push(...CATEGORY_TOOL_MAP[catKey]);
  }

  // Always ensure a few priority tools as fallback
  slugs.push(...PRIORITY_TOOL_SLUGS.slice(0, 4));

  return resolveTools(slugs).slice(0, limit);
}

export function getPriorityTools(limit = 8): Tool[] {
  return resolveTools([...PRIORITY_TOOL_SLUGS]).slice(0, limit);
}

const MONEY_TOPIC =
  /monetiz|adsense|cpm|rpm|earn|revenue|income|pay(?:s|ing|ment)?|sponsor|super.?thanks|partner.?program|how.?much.?youtube|money.?per|faceless.?income|profit|ypp/i;

/**
 * True when a blog post is primarily about money / monetization / CPM-RPM.
 * Used to auto-insert the Earnings Calculator CTA.
 */
export function isMonetizationPost(post: {
  slug?: string;
  title?: string;
  category?: string;
  keywords?: string[];
  excerpt?: string;
  metaDescription?: string;
}): boolean {
  const haystack = [
    post.slug || "",
    post.title || "",
    post.category || "",
    post.excerpt || "",
    post.metaDescription || "",
    ...(post.keywords || []),
  ].join(" ");

  if (MONEY_TOPIC.test(haystack)) return true;

  const cat = (post.category || "").toLowerCase();
  if (
    cat.includes("monetiz") ||
    cat.includes("business") ||
    cat.includes("finance") ||
    cat.includes("earning")
  ) {
    return true;
  }

  return false;
}

/**
 * High-CPC bidirectional tool -> blog curated mappings.
 * Only slugs present in the passed `posts` array (published indexable posts)
 * are emitted, so upcoming Q1 2027 slugs auto-activate on publish with zero 404s.
 */
const CURATED_TOOL_GUIDES: Record<
  string,
  Array<{ slug: string; anchorText: string; description: string }>
> = {
  "channel-outlier-scanner": [
    {
      slug: "youtube-algorithm-explained-2027",
      anchorText: "YouTube Algorithm 2027 Explained: 4 Feeds, CTR & Shorts Benchmarks",
      description: "See how 3x–5x outlier signals trigger Home Browse, Suggested, Search, and Shorts reach.",
    },
    {
      slug: "best-youtube-growth-outlier-tools-2026",
      anchorText: "Best YouTube Growth & Outlier Video Finder Tools (Free vs. 1of10)",
      description: "Full outlier formula breakdown comparing median views against paid SaaS suites.",
    },
    {
      slug: "youtube-niche-finder-b2b-profitability-guide",
      anchorText: "YouTube Niche Finder & B2B Profitability Guide (2027)",
      description: "Pair breakout outlier demand with high-CPM and B2B lead-gen niche economics.",
    },
  ],
  "youtube-outlier-calculator": [
    {
      slug: "youtube-algorithm-explained-2027",
      anchorText: "YouTube Algorithm 2027 Explained: How Long-Form & Shorts Go Viral",
      description: "Turn outlier ratios into a repeatable 4-feed growth workflow and 15-min Studio triage.",
    },
    {
      slug: "best-youtube-growth-outlier-tools-2026",
      anchorText: "Best YouTube Growth & Outlier Tools Audited (1of10 vs. Free)",
      description: "Why median-based outlier math outperforms simple channel averages.",
    },
    {
      slug: "how-to-get-more-views-youtube-2026",
      anchorText: "How to Get More Views on YouTube: 15 Proven Tactics",
      description: "Combine outlier topic validation with CTR and retention execution.",
    },
  ],
  "hook-auditor": [
    {
      slug: "youtube-algorithm-explained-2027",
      anchorText: "YouTube Algorithm 2027 Explained: 30s Hook Hold & Satisfaction Signals",
      description: "How opening-30-second promise alignment decides Browse and Suggested expansion.",
    },
    {
      slug: "youtube-audience-retention-2026",
      anchorText: "YouTube Audience Retention: How to Read the Graph & Fix Drop-Offs",
      description: "Decode intro cliffs, dips, spikes, and plateaus inside YouTube Studio.",
    },
    {
      slug: "youtube-script-formula-retention",
      anchorText: "YouTube Script Formula for Higher Retention & Watch Time",
      description: "Proven opening structures that stop viewers from bouncing in the first 30 seconds.",
    },
  ],
  "ab-packaging-studio": [
    {
      slug: "youtube-algorithm-explained-2027",
      anchorText: "YouTube Algorithm 2027 Explained: Home Browse Packaging & CTR Benchmarks",
      description: "How title-thumbnail synergy lifts Browse CTR without triggering bounce penalties.",
    },
    {
      slug: "youtube-thumbnail-ab-testing-guide-2026",
      anchorText: "YouTube Thumbnail A/B Testing Step-by-Step (Test & Compare Guide)",
      description: "Run valid 3-way split tests and pick winners on Watch Time share.",
    },
    {
      slug: "how-to-optimize-youtube-thumbnails",
      anchorText: "How to Optimize YouTube Thumbnails for Higher Click-Through Rate",
      description: "Visual contrast, mobile legibility, and psychological hooks that earn clicks.",
    },
  ],
  "youtube-channel-audit": [
    {
      slug: "youtube-algorithm-explained-2027",
      anchorText: "YouTube Algorithm 2027 Explained: 15-Minute Flat Video Triage",
      description: "Diagnose low impressions, Browse CTR leaks, 30s hook drops, and Shorts swipe rates.",
    },
    {
      slug: "youtube-channel-audit-checklist-2026",
      anchorText: "Complete YouTube Channel Audit Checklist",
      description: "Step-by-step channel health review across packaging, playlists, and analytics.",
    },
    {
      slug: "how-to-get-more-views-youtube-2026",
      anchorText: "How to Get More Views on YouTube: 15 Proven Tactics",
      description: "Turn audit findings into higher Browse, Search, and Suggested traffic.",
    },
  ],
  "youtube-niche-finder-quiz": [
    {
      slug: "youtube-niche-finder-b2b-profitability-guide",
      anchorText: "YouTube Niche Finder & B2B Profitability Guide (2027)",
      description: "High-CPM niches, B2B lead-gen revenue models, and profitability benchmarks.",
    },
    {
      slug: "best-youtube-niches-2026",
      anchorText: "Highest-Paying YouTube Niches & CPM Profitability Guide (2026–2027)",
      description: "Compare RPM potential, advertiser demand, and competition across profitable niches.",
    },
    {
      slug: "youtube-rpm-cpm-benchmarks-study-2026",
      anchorText: "2026–2027 YouTube RPM & CPM Benchmark Study (52 Countries + 25 Niches)",
      description: "Verified niche and country RPM ranges to score your channel concept.",
    },
    {
      slug: "youtube-video-ideas-for-every-niche-2026",
      anchorText: "YouTube Video Ideas Blueprint for Every Profitable Niche",
      description: "Map winning topic clusters once you lock in your target niche.",
    },
  ],
  "youtube-earnings-calculator": [
    {
      slug: "youtube-niche-finder-b2b-profitability-guide",
      anchorText: "YouTube Niche Finder & B2B Profitability Calculator Guide (2027)",
      description: "Pair your RPM estimate with high-CPM & B2B lead-gen niche economics.",
    },
    {
      slug: "youtube-rpm-cpm-benchmarks-study-2026",
      anchorText: "YouTube RPM & CPM Benchmarks Study (52 Countries + 25 Niches)",
      description: "Cross-check your AdSense payout projection against country & niche benchmarks.",
    },
    {
      slug: "youtube-january-2027-cpm-drop-recovery-data",
      anchorText: "January 2027 YouTube CPM Drop & Recovery Data",
      description: "Plan Q1 revenue swings before annual advertiser budgets reset.",
    },
    {
      slug: "how-much-youtube-pays-per-1000-views-2026",
      anchorText: "How Much YouTube Pays Per 1,000 Views (1K to 1M Views Payout Guide)",
      description: "Real creator payouts, RPM vs. CPM math, and Tier-1 earnings examples.",
    },
  ],
  "youtube-shorts-music-royalty-split-calculator": [
    {
      slug: "youtube-shorts-monetization-2026",
      anchorText: "YouTube Shorts Monetization & Music Royalty Split Guide (2027)",
      description: "How 0, 1, and 2 licensed music tracks divide your Shorts Creator Pool payout.",
    },
    {
      slug: "youtube-monetization-2027-changes-rpm-guide",
      anchorText: "YouTube Monetization Changes Entering 2027: RPM & YPP Rules",
      description: "How rolling Shorts eligibility and Creator Pool shifts affect net RPM.",
    },
    {
      slug: "youtube-music-copyright-guide",
      anchorText: "YouTube Music Copyright & Content ID Licensing Guide",
      description: "Avoid revenue claims and protect Shorts and long-form monetization.",
    },
    {
      slug: "shorts-vs-reels-vs-tiktok-pay",
      anchorText: "YouTube Shorts vs. Reels vs. TikTok Pay Rates Comparison",
      description: "Benchmark short-form platform payouts and Creator Pool math.",
    },
  ],
  "youtube-shorts-vs-long-form-calculator": [
    {
      slug: "youtube-monetization-2027-changes-rpm-guide",
      anchorText: "YouTube Monetization Changes Entering 2027: RPM & Format Strategy",
      description: "Compare Shorts ($0.03–$0.07 RPM) vs. long-form mid-roll monetization.",
    },
    {
      slug: "youtube-shorts-monetization-2026",
      anchorText: "YouTube Shorts Monetization Requirements & Revenue Pool Guide",
      description: "Official 45% Shorts Creator Pool share vs. 55% long-form AdSense split.",
    },
    {
      slug: "shorts-vs-reels-vs-tiktok-pay",
      anchorText: "YouTube Shorts vs. Reels vs. TikTok Pay Rates Comparison",
      description: "Benchmark short-form platform RPMs before allocating editing hours.",
    },
    {
      slug: "how-much-youtube-pays-per-1000-views-2026",
      anchorText: "How Much YouTube Pays Per 1,000 Views (Long-Form vs. Shorts)",
      description: "Real creator payout comparisons across regions and niches.",
    },
  ],
  "youtube-adsense-fee-calculator": [
    {
      slug: "youtube-adsense-payment-schedule-2026",
      anchorText: "YouTube AdSense Payment Schedule, Wire Fees & Payout Dates",
      description: "Avoid intermediary SWIFT deductions and hit monthly payout cutoffs cleanly.",
    },
    {
      slug: "youtube-creator-business-bank-account-credit-cards-2026",
      anchorText: "Creator Business Banking & Tax-Safe AdSense Accounts Guide",
      description: "Choose low-FX business checking accounts and isolate 1099-NEC tax reserves.",
    },
    {
      slug: "youtube-1099-nec-quarterly-estimated-taxes-2026-2027",
      anchorText: "YouTube 1099-NEC & Quarterly Estimated Taxes Guide (2026–2027)",
      description: "Pair net AdSense deposits with IRS Form 1040-ES quarterly safe-harbor math.",
    },
  ],
  "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator": [
    {
      slug: "youtube-memberships-pricing-setup-guide",
      anchorText: "YouTube Channel Memberships Pricing, Tiers & Setup Guide",
      description: "Compare YouTube's 30% cut (plus iOS fees) against Patreon and Fourthwall tiers.",
    },
    {
      slug: "youtube-monetization-2027-changes-rpm-guide",
      anchorText: "YouTube Monetization Changes 2027: Diversifying Beyond AdSense",
      description: "Protect creator margins with owned memberships and fan-funding mixes.",
    },
    {
      slug: "youtube-rpm-cpm-benchmarks-study-2026",
      anchorText: "YouTube RPM & CPM Benchmarks Study: When Memberships Beat Ads",
      description: "See the view thresholds where recurring memberships out-earn AdSense RPM.",
    },
  ],
};

/**
 * Related blog topics for a tool page (curated high-CPC bidirectional links first,
 * then keyword overlap on tool name/keywords).
 */
export function getRelatedBlogHintsForTool(
  tool: { name: string; keywords: string[]; slug: string },
  posts: Array<{
    slug: string;
    title: string;
    category: string;
    keywords: string[];
  }>,
  limit = 3,
): Array<{
  slug: string;
  title: string;
  category: string;
  anchorText?: string;
  description?: string;
}> {
  const postsBySlug = new Map(posts.map((p) => [p.slug, p]));
  const curated = CURATED_TOOL_GUIDES[tool.slug] ?? [];
  const results: Array<{
    slug: string;
    title: string;
    category: string;
    anchorText?: string;
    description?: string;
  }> = [];
  const seen = new Set<string>();

  for (const item of curated) {
    if (results.length >= limit) break;
    const match = postsBySlug.get(item.slug);
    if (!match || seen.has(match.slug)) continue;
    seen.add(match.slug);
    results.push({
      slug: match.slug,
      title: match.title,
      category: match.category,
      anchorText: item.anchorText,
      description: item.description,
    });
  }

  if (results.length >= limit) return results;

  const toolTerms = [
    tool.name.toLowerCase(),
    tool.slug.replace(/-/g, " "),
    ...tool.keywords.map((k) => k.toLowerCase()),
  ];

  const scored = posts
    .filter((post) => !seen.has(post.slug))
    .map((post) => {
      const postText = [post.title, post.category, ...post.keywords]
        .join(" ")
        .toLowerCase();
      let score = 0;
      for (const term of toolTerms) {
        if (term.length < 4) continue;
        if (postText.includes(term)) score += 2;
        const tokens = term.split(/\s+/).filter((t) => t.length > 3);
        for (const t of tokens) {
          if (postText.includes(t)) score += 1;
        }
      }
      return { post, score };
    });

  for (const { post } of scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)) {
    if (results.length >= limit) break;
    results.push({
      slug: post.slug,
      title: post.title,
      category: post.category,
    });
  }

  return results;
}
