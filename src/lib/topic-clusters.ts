/**
 * Topic cluster map for internal linking & topical authority.
 * Each cluster: 1 pillar + spokes (existing site pages only).
 * Used by content-processor auto-links and llms/GEO surfaces.
 */

export type ClusterPage = {
  path: string;
  title: string;
  /** Phrases that should auto-link to this page (longer first preferred) */
  anchors: string[];
};

export type TopicCluster = {
  id: string;
  name: string;
  pillar: ClusterPage;
  spokes: ClusterPage[];
};

export const topicClusters: TopicCluster[] = [
  {
    id: "monetization",
    name: "YouTube Monetization",
    pillar: {
      path: "/resources/youtube-monetization-guide",
      title: "YouTube Monetization Guide",
      anchors: [
        "youtube monetization guide",
        "youtube partner program",
        "youtube monetization",
        "how to monetize youtube",
      ],
    },
    spokes: [
      {
        path: "/tools/youtube-earnings-calculator",
        title: "YouTube Earnings Calculator",
        anchors: [
          "youtube earnings calculator",
          "youtube revenue calculator",
          "adsense earnings calculator",
        ],
      },
      {
        path: "/tools/youtube-monetization-checker",
        title: "YouTube Monetization Checker",
        anchors: [
          "youtube monetization checker",
          "check if a youtube channel is monetized",
          "is this youtube channel monetized",
        ],
      },
      {
        path: "/watch",
        title: "YouTube Video X-Ray Inspector & Comment Miner",
        anchors: [
          "youtube video x-ray",
          "video x-ray inspector",
          "youtube video audit tool",
          "comment question miner",
        ],
      },
      {
        path: "/tools/youtube-keyword-difficulty-checker",
        title: "YouTube Keyword Difficulty & Live SERP Analyzer",
        anchors: [
          "youtube keyword difficulty checker",
          "youtube serp analyzer",
          "youtube keyword difficulty",
          "youtube keyword competition",
        ],
      },
      {
        path: "/tools/youtube-loudness-checker",
        title: "YouTube -14 LUFS Audio Loudness & Mastering Checker",
        anchors: [
          "youtube loudness checker",
          "-14 lufs checker",
          "youtube audio loudness",
          "loudness penalty checker",
        ],
      },
      {
        path: "/tools/youtube-repurposer",
        title: "YouTube-to-Multi-Platform Content Repurposer",
        anchors: [
          "youtube content repurposer",
          "repurpose youtube video",
          "youtube to blog and twitter thread",
        ],
      },
      {
        path: "/tools/youtube-niche-outlier-explorer",
        title: "Multi-Channel YouTube Niche Outlier Explorer",
        anchors: [
          "youtube niche outlier explorer",
          "youtube outlier finder",
          "viral outlier explorer",
        ],
      },
      {
        path: "/tools/youtube-thumbnail-comparator",
        title: "Side-by-Side Thumbnail A/B Blind Test Studio",
        anchors: [
          "youtube thumbnail comparator",
          "thumbnail blind test",
          "compare youtube thumbnails side by side",
        ],
      },
      {
        path: "/tools/youtube-script-pacing-analyzer",
        title: "YouTube Script Pacing & Retention Drop-Off Analyzer",
        anchors: [
          "youtube script pacing analyzer",
          "script retention analyzer",
          "spoken runtime calculator",
        ],
      },
      {
        path: "/tools/youtube-sponsorship-calculator",
        title: "YouTube Sponsorship Rate Calculator",
        anchors: [
          "youtube sponsorship calculator",
          "sponsorship rate calculator",
          "brand deal calculator",
          "youtube brand deals",
        ],
      },
      {
        path: "/tools/youtube-channel-valuation-calculator",
        title: "YouTube Channel Valuation Calculator",
        anchors: [
          "channel valuation calculator",
          "youtube channel net worth",
          "how much is my youtube channel worth",
          "youtube channel worth",
        ],
      },
      {
        path: "/tools/youtube-tax-deduction-calculator",
        title: "YouTube Creator Tax & Write-Off Calculator",
        anchors: [
          "creator tax calculator",
          "youtube tax deductions",
          "creator write off calculator",
        ],
      },
      {
        path: "/tools/youtube-llc-vs-s-corp-tax-savings-calculator",
        title: "YouTube LLC vs S-Corp Tax Savings Calculator",
        anchors: [
          "youtube llc vs s corp calculator",
          "s corp tax savings calculator",
          "form 2553 tax calculator",
        ],
      },
      {
        path: "/blog/youtube-creator-taxes-accounting-software-guide",
        title: "YouTube Creator Taxes & Accounting Software Guide (2026)",
        anchors: [
          "youtube creator taxes write offs",
          "best accounting software for youtubers",
          "llc vs s corp for youtubers",
          "25 youtube tax deductions checklist",
          "youtube creator taxes",
        ],
      },
      {
        path: "/resources/youtube-cpm-rates",
        title: "YouTube CPM Rates by Country",
        anchors: ["youtube cpm rates", "cpm by country", "youtube rpm by country"],
      },
      {
        path: "/blog/youtube-partner-program-2026",
        title: "YouTube Partner Program 2026",
        anchors: ["partner program requirements", "ypp requirements"],
      },
      {
        path: "/blog/youtube-shorts-monetization-2026",
        title: "YouTube Shorts Monetization",
        anchors: ["shorts monetization", "youtube shorts pay"],
      },
      {
        path: "/blog/how-much-youtube-pays-per-1000-views-2026",
        title: "How Much YouTube Pays Per 1,000 Views",
        anchors: ["how much youtube pays", "pay per 1000 views", "youtube pay per view"],
      },
      {
        path: "/blog/how-much-youtube-pays-per-1000-views-2026",
        title: "How Much YouTube Pays (1,000 & 1 Million Views)",
        anchors: ["1 million views", "youtube pay for 1 million views", "earnings on 1 million views"],
      },
      {
        path: "/blog/youtube-money-per-subscriber-2026",
        title: "How Much YouTube Pays Per Subscriber (2026)",
        anchors: [
          "youtube money per subscriber",
          "how much does youtube pay per subscriber",
          "pay per subscriber youtube",
        ],
      },
      {
        path: "/blog/youtube-rpm-vs-cpm-explained",
        title: "YouTube RPM vs CPM Explained",
        anchors: ["rpm vs cpm", "cpm vs rpm"],
      },
      {
        path: "/resources/youtube-monetization-guide",
        title: "YouTube Monetization Guide 2026",
        anchors: ["monetization requirements 2026"],
      },
      {
        path: "/blog/best-youtube-niches-2026",
        title: "Best YouTube Niches (by CPM Tier)",
        anchors: ["high cpm niches", "most profitable youtube niches"],
      },
      {
        path: "/blog/youtube-media-kit-template-2026",
        title: "YouTube Media Kit Template",
        anchors: ["youtube media kit", "creator media kit", "media kit template"],
      },
      {
        path: "/blog/youtube-adsense-payment-schedule-2026",
        title: "YouTube AdSense Payment Schedule",
        anchors: ["adsense payment schedule", "when does youtube pay"],
      },
      {
        path: "/tools/youtube-ads-cost-calculator",
        title: "YouTube Ads Cost & CPV Calculator",
        anchors: [
          "youtube ads cost calculator",
          "youtube cpv calculator",
          "google ads cost youtube",
          "youtube ad budget calculator",
        ],
      },
      {
        path: "/blog/youtube-ads-cost-per-view-cpv-marketing-tools",
        title: "YouTube Video Ads Cost in 2026 (CPV, CPM & Brand Tools)",
        anchors: [
          "youtube ads cost per view 2026",
          "how much do youtube ads cost",
          "youtube promote vs google ads cpv",
          "youtube marketing tools for brands",
          "youtube video ads cost 2026",
        ],
      },
      {
        path: "/tools/youtube-adsense-fee-calculator",
        title: "YouTube AdSense Wire Fee & Net Payout Calculator",
        anchors: [
          "adsense wire fee calculator",
          "adsense bank fee calculator",
          "youtube payout fee calculator",
          "adsense wire transfer fees",
        ],
      },
      {
        path: "/blog/youtube-creator-business-bank-account-credit-cards-2026",
        title: "Best Business Bank Accounts & Credit Cards for YouTubers (2026)",
        anchors: [
          "youtube business bank account",
          "creator business checking",
          "youtube tax vault",
          "best credit card for youtube gear",
        ],
      },
      {
        path: "/blog/youtube-1099-nec-quarterly-estimated-taxes-2026-2027",
        title: "YouTube 1099-NEC & Quarterly Estimated Taxes (2026–2027)",
        anchors: [
          "youtube quarterly estimated taxes",
          "form 1040-es youtube",
          "youtube 1099-nec taxes",
          "safe harbor creator taxes",
        ],
      },
    ],
  },
  {
    id: "cpm-rates",
    name: "CPM & RPM Data",
    pillar: {
      path: "/resources/youtube-cpm-rates",
      title: "YouTube CPM Rates by Country 2026",
      anchors: [
        "youtube cpm rates by country",
        "youtube cpm rates",
        "average youtube cpm",
      ],
    },
    spokes: [
      {
        path: "/tools/youtube-earnings-calculator",
        title: "Earnings Calculator",
        anchors: ["estimate youtube earnings", "calculate youtube revenue"],
      },
      {
        path: "/tools/youtube-earnings-calculator/usa",
        title: "US YouTube Earnings",
        anchors: ["youtube cpm usa", "us youtube cpm", "youtube earnings usa"],
      },
      {
        path: "/tools/youtube-earnings-calculator/uk",
        title: "UK YouTube Earnings",
        anchors: ["youtube cpm uk", "uk youtube cpm", "youtube earnings uk"],
      },
      {
        path: "/tools/youtube-earnings-calculator/australia",
        title: "Australia YouTube Earnings",
        anchors: ["youtube cpm australia", "australia youtube cpm", "youtube earnings australia"],
      },
      {
        path: "/tools/youtube-earnings-calculator/canada",
        title: "Canada YouTube Earnings",
        anchors: ["youtube cpm canada", "canada youtube cpm", "youtube earnings canada"],
      },
      {
        path: "/tools/youtube-earnings-calculator/germany",
        title: "Germany YouTube Earnings",
        anchors: ["youtube cpm germany", "germany youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/switzerland",
        title: "Switzerland YouTube Earnings",
        anchors: ["youtube cpm switzerland", "switzerland youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/norway",
        title: "Norway YouTube Earnings",
        anchors: ["youtube cpm norway", "norway youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/new-zealand",
        title: "New Zealand YouTube Earnings",
        anchors: ["youtube cpm new zealand", "new zealand youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/singapore",
        title: "Singapore YouTube Earnings",
        anchors: ["youtube cpm singapore", "singapore youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/netherlands",
        title: "Netherlands YouTube Earnings",
        anchors: ["youtube cpm netherlands", "netherlands youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/sweden",
        title: "Sweden YouTube Earnings",
        anchors: ["youtube cpm sweden", "sweden youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/france",
        title: "France YouTube Earnings",
        anchors: ["youtube cpm france", "france youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/uae",
        title: "UAE YouTube Earnings",
        anchors: ["youtube cpm uae", "uae youtube cpm", "youtube cpm dubai"],
      },
      {
        path: "/tools/youtube-earnings-calculator/japan",
        title: "Japan YouTube Earnings",
        anchors: ["youtube cpm japan", "japan youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/south-korea",
        title: "South Korea YouTube Earnings",
        anchors: ["youtube cpm south korea", "south korea youtube cpm"],
      },
      {
        path: "/tools/youtube-earnings-calculator/india",
        title: "India YouTube Earnings",
        anchors: ["youtube cpm india", "india youtube cpm"],
      },
      {
        path: "/resources/youtube-cpm-rates",
        title: "CPM Rates by Country",
        anchors: ["cpm rates guide", "tier 1 cpm comparison"],
      },
      {
        path: "/blog/youtube-q4-cpm-rpm-surge-2026-black-friday-data",
        title: "YouTube Q4 CPM & RPM Surge (2026)",
        anchors: [
          "youtube q4 cpm surge",
          "black friday youtube rpm",
          "january youtube rpm drop",
          "highest youtube cpm months",
        ],
      },
      {
        path: "/resources/youtube-creator-statistics",
        title: "Creator Statistics",
        anchors: ["youtube creator statistics", "creator economy stats"],
      },
    ],
  },
  {
    id: "seo",
    name: "YouTube SEO & Algorithm",
    pillar: {
      path: "/resources/youtube-algorithm-guide",
      title: "YouTube Algorithm Guide",
      anchors: [
        "youtube algorithm guide",
        "how the youtube algorithm works",
        "youtube algorithm",
      ],
    },
    spokes: [
      {
        path: "/blog/youtube-algorithm-explained-2027",
        title: "YouTube Algorithm 2027 Explained: 4 Feeds, CTR & Shorts Benchmarks",
        anchors: [
          "youtube algorithm 2027",
          "youtube algorithm explained",
          "youtube shorts algorithm 2027",
          "viewed vs swiped away benchmark",
          "youtube suggested videos algorithm",
        ],
      },
      {
        path: "/blog/youtube-seo-checklist-2026",
        title: "YouTube SEO Checklist 2026",
        anchors: ["youtube seo checklist", "youtube seo tips"],
      },
      {
        path: "/blog/youtube-seo-complete-guide-to-ranking-videos-2026",
        title: "Algorithm Ranking Factors 2026",
        anchors: ["youtube ranking factors", "rank on youtube"],
      },
      {
        path: "/tools/youtube-title-generator",
        title: "Title Generator",
        anchors: ["youtube title generator", "seo title generator"],
      },
      {
        path: "/blog/youtube-title-generator-clickable-titles-free",
        title: "YouTube Title Generator Guide",
        anchors: [
          "free youtube title generator",
          "clickable youtube titles",
          "youtube title maker",
        ],
      },
      {
        path: "/tools/youtube-transcript-downloader",
        title: "YouTube Transcript Downloader",
        anchors: ["youtube transcript downloader", "transcript downloader", "extract subtitles free"],
      },
      {
        path: "/blog/youtube-transcript-downloader-extract-subtitles-free",
        title: "YouTube Transcript Downloader & Keyword Extractor Guide",
        anchors: [
          "download youtube transcript free",
          "extract subtitles from youtube",
          "youtube transcript keyword research",
        ],
      },
      {
        path: "/tools/youtube-tag-generator",
        title: "Tag Generator",
        anchors: ["youtube tag generator", "video tags generator"],
      },
      {
        path: "/blog/youtube-hashtag-generator-best-tags-videos-2026",
        title: "YouTube Hashtag Generator Guide",
        anchors: [
          "youtube hashtag generator guide",
          "how to use youtube hashtags",
          "best youtube hashtags",
          "youtube hashtags 2026",
        ],
      },
      {
        path: "/tools/youtube-description-generator",
        title: "Description Generator",
        anchors: ["youtube description generator", "video description template"],
      },
      {
        path: "/blog/youtube-description-template-2026",
        title: "YouTube Description Template",
        anchors: [
          "youtube description template",
          "youtube description examples",
          "video description seo",
        ],
      },
      {
        path: "/blog/youtube-description-generator-free-ai-tool-2026",
        title: "YouTube Description Generator: Free AI Tool",
        anchors: [
          "free ai youtube description generator",
          "youtube description generator guide",
          "ai description generator for youtube",
        ],
      },
      {
        path: "/blog/youtube-script-formula-retention",
        title: "YouTube Script Formula",
        anchors: [
          "youtube script formula",
          "youtube script template",
          "youtube hook examples",
        ],
      },
      {
        path: "/blog/youtube-chapters-template-2026",
        title: "YouTube Chapters Template",
        anchors: [
          "youtube chapters template",
          "youtube timestamps",
          "youtube chapters format",
          "key moments youtube",
        ],
      },
      {
        path: "/tools/youtube-tag-extractor",
        title: "Tag Extractor",
        anchors: ["youtube tag extractor", "extract youtube tags"],
      },
      {
        path: "/blog/youtube-keyword-research-tools-2026",
        title: "Keyword Research Tools",
        anchors: ["youtube keyword research"],
      },
      {
        path: "/tools/seo-tools",
        title: "SEO Tools Hub",
        anchors: ["youtube seo tools", "free youtube seo tools"],
      },
      {
        path: "/blog/youtube-playlist-description-2026",
        title: "YouTube Playlist Description Template",
        anchors: ["youtube playlist description", "playlist description template"],
      },
      {
        path: "/blog/youtube-tag-extractor-2026",
        title: "YouTube Tag Extractor Guide",
        anchors: [
          "youtube tag extractor guide",
          "how to extract youtube tags",
          "extract tags from youtube video",
        ],
      },
      {
        path: "/tools/youtube-embed-code-generator",
        title: "YouTube Responsive Embed Code Generator",
        anchors: [
          "youtube embed code generator",
          "responsive youtube embed generator",
          "custom youtube iframe generator",
          "embed youtube video responsive",
        ],
      },
    ],
  },
  {
    id: "thumbnails",
    name: "Thumbnails & CTR",
    pillar: {
      path: "/tools/youtube-thumbnail-downloader",
      title: "YouTube Thumbnail Downloader",
      anchors: [
        "youtube thumbnail downloader",
        "download youtube thumbnail",
        "thumbnail downloader",
      ],
    },
    spokes: [
      {
        path: "/tools/youtube-ai-thumbnail-generator",
        title: "AI Thumbnail Generator",
        anchors: ["ai thumbnail generator", "youtube thumbnail maker"],
      },
      {
        path: "/tools/youtube-thumbnail-generator",
        title: "Thumbnail Text Generator",
        anchors: ["thumbnail text generator", "thumbnail text ideas"],
      },
      {
        path: "/tools/youtube-ai-thumbnail-prompt",
        title: "AI Thumbnail Prompt Generator",
        anchors: ["thumbnail prompt", "ai thumbnail prompt"],
      },
      {
        path: "/blog/how-to-optimize-youtube-thumbnails",
        title: "How to Optimize Thumbnails",
        anchors: ["optimize youtube thumbnails", "thumbnail optimization", "thumbnail psychology", "thumbnail design tips"],
      },
      {
        path: "/blog/youtube-thumbnail-size-2026",
        title: "YouTube Thumbnail Size 2026",
        anchors: [
          "youtube thumbnail size",
          "thumbnail size",
          "1280x720 thumbnail",
          "thumbnail dimensions",
        ],
      },
      {
        path: "/blog/how-to-download-youtube-thumbnail-2026",
        title: "How to Download a YouTube Thumbnail",
        anchors: [
          "how to download youtube thumbnail",
          "download youtube thumbnail hd",
          "get youtube thumbnail",
        ],
      },
      {
        path: "/blog/youtube-thumbnail-ab-testing-guide-2026",
        title: "Thumbnail A/B Testing",
        anchors: ["thumbnail ab testing", "thumbnail a/b test"],
      },
      {
        path: "/blog/youtube-banner-size-2026",
        title: "YouTube Banner Size 2026",
        anchors: [
          "youtube banner size",
          "youtube banner size 2026",
          "youtube banner dimensions",
          "channel art size",
        ],
      },
      {
        path: "/tools/thumbnail-tools",
        title: "All Thumbnail Tools",
        anchors: ["thumbnail tools"],
      },
    ],
  },
  {
    id: "shorts",
    name: "YouTube Shorts",
    pillar: {
      path: "/blog/youtube-shorts-monetization-2026",
      title: "YouTube Shorts Monetization 2026",
      anchors: ["youtube shorts monetization", "shorts revenue"],
    },
    spokes: [
      {
        path: "/tools/youtube-shorts-script-planner",
        title: "Shorts Script Planner",
        anchors: ["shorts script planner", "shorts script"],
      },
      {
        path: "/blog/youtube-shorts-ideas-2026",
        title: "Shorts Ideas 2026",
        anchors: ["youtube shorts ideas", "shorts video ideas"],
      },
      {
        path: "/blog/youtube-shorts-viral-strategy-2026",
        title: "Shorts Viral Strategy",
        anchors: ["viral shorts strategy", "make shorts go viral"],
      },
      {
        path: "/blog/shorts-vs-reels-vs-tiktok-pay",
        title: "Shorts vs Reels vs TikTok Pay",
        anchors: ["shorts vs reels", "shorts vs tiktok"],
      },
      {
        path: "/tools/youtube-hashtag-generator",
        title: "Hashtag Generator",
        anchors: ["youtube hashtag generator", "shorts hashtags"],
      },
      {
        path: "/blog/youtube-hashtag-generator-best-tags-videos-2026",
        title: "Best YouTube Hashtags 2026",
        anchors: ["best youtube hashtags for shorts"],
      },
    ],
  },
  {
    id: "growth",
    name: "Channel Growth",
    pillar: {
      path: "/blog/how-to-get-more-views-youtube-2026",
      title: "How to Get More Views on YouTube",
      anchors: [
        "how to get more views on youtube",
        "get more youtube views",
        "grow youtube channel",
      ],
    },
    spokes: [
      {
        path: "/blog/how-to-start-youtube-channel-2026",
        title: "How to Start a YouTube Channel",
        anchors: ["start a youtube channel", "how to start youtube"],
      },
      {
        path: "/blog/youtube-channel-name-ideas-2026",
        title: "YouTube Channel Name Ideas",
        anchors: [
          "youtube channel name ideas",
          "youtube channel names",
          "how to name a youtube channel",
          "channel name ideas",
        ],
      },
      {
        path: "/blog/get-1000-subscribers-youtube-fast-2026",
        title: "Get 1,000 Subscribers",
        anchors: ["get 1000 subscribers", "first 1000 subscribers"],
      },
      {
        path: "/tools/youtube-channel-audit",
        title: "Channel Audit Checklist",
        anchors: ["youtube channel audit", "channel audit checklist"],
      },
      {
        path: "/tools/youtube-video-ideas-generator",
        title: "Video Ideas Generator",
        anchors: ["youtube video ideas", "video ideas generator"],
      },
      {
        path: "/tools/youtube-content-calendar-generator",
        title: "Content Calendar Generator",
        anchors: ["youtube content calendar", "content calendar generator"],
      },
      {
        path: "/blog/best-time-upload-youtube-2026",
        title: "Best Time to Upload",
        anchors: ["best time to upload youtube", "best upload time"],
      },
      {
        path: "/tools/youtube-subscriber-count-checker",
        title: "Subscriber Count Checker",
        anchors: ["subscriber count checker", "check subscribers"],
      },
      {
        path: "/blog/youtube-end-screen-best-practices-2026",
        title: "YouTube End Screen Best Practices",
        anchors: ["youtube end screen best practices", "youtube end screens"],
      },
      {
        path: "/blog/youtube-channel-audit-checklist-2026",
        title: "YouTube Channel Audit Checklist",
        anchors: ["youtube channel audit checklist", "channel audit checklist 2026"],
      },
      {
        path: "/blog/youtube-live-stream-setup-2026",
        title: "YouTube Live Stream Setup",
        anchors: ["youtube live stream setup", "live stream setup youtube"],
      },
      {
        path: "/tools/youtube-subscribe-link-generator",
        title: "YouTube Auto-Subscribe Link Generator",
        anchors: [
          "youtube subscribe link generator",
          "auto subscribe link generator",
          "sub_confirmation=1 link generator",
          "youtube confirmation popup link",
        ],
      },
      {
        path: "/tools/youtube-outlier-calculator",
        title: "YouTube Video Outlier & 10x Viral Multiplier Calculator",
        anchors: [
          "youtube outlier calculator",
          "video outlier multiplier",
          "channel outlier score",
          "youtube viral benchmark calculator",
        ],
      },
      {
        path: "/blog/best-youtube-growth-outlier-tools-2026",
        title: "Best YouTube Growth & Outlier Video Finder Tools (2026)",
        anchors: [
          "best youtube growth tools",
          "1of10 review outlier video finder",
          "best youtube outlier tool",
          "youtube outlier video finder",
          "free youtube growth tools no signup",
        ],
      },
    ],
  },
  {
    id: "niches",
    name: "Niche Selection",
    pillar: {
      path: "/blog/best-youtube-niches-2026",
      title: "Best YouTube Niches 2026",
      anchors: ["best youtube niches", "youtube niche ideas", "high cpm youtube niches", "most profitable youtube niches"],
    },
    spokes: [
      {
        path: "/tools/youtube-niche-finder-quiz",
        title: "Niche Finder Quiz",
        anchors: ["niche finder", "youtube niche quiz"],
      },
      {
        path: "/blog/faceless-youtube-channel-2026",
        title: "Faceless YouTube Channel",
        anchors: ["faceless youtube channel", "faceless channel"],
      },
      {
        path: "/blog/faceless-youtube-channel-ideas-2026",
        title: "Faceless Channel Ideas",
        anchors: ["faceless youtube ideas", "faceless channel ideas"],
      },
      {
        path: "/blog/faceless-youtube-channel-2026",
        title: "Faceless Channel Blueprint",
        anchors: ["faceless youtube blueprint", "faceless production stack"],
      },
    ],
  },
  {
    id: "ai-tools",
    name: "AI Creator Tools",
    pillar: {
      path: "/blog/ai-tools-youtube-creators-2026",
      title: "Best AI Tools for YouTube Creators",
      anchors: [
        "best ai tools for youtube",
        "ai tools for youtube creators",
        "ai youtube tools",
      ],
    },
    spokes: [
      {
        path: "/tools",
        title: "Free YouTube Tools Suite",
        anchors: [
          "free youtube tools",
          "youtube tools hub",
          "free tubebuddy alternative",
        ],
      },
      {
        path: "/alternatives/vidiq-tubebuddy-free-alternative",
        title: "Free VidIQ & TubeBuddy Alternative",
        anchors: ["tubebuddy alternative", "tube buddy alternative", "vidiq alternative", "vid iq alternative"],
      },
      {
        path: "/blog/best-youtube-seo-tools-2026",
        title: "YouTube SEO Tools",
        anchors: ["best youtube seo tools", "free youtube seo software"],
      },
      {
        path: "/tools/youtube-title-generator",
        title: "AI Title Generator",
        anchors: ["ai title generator"],
      },
      {
        path: "/blog/youtube-video-summary-generator-ai-free",
        title: "YouTube Video Summary Generator AI Guide",
        anchors: [
          "youtube video summary generator ai",
          "ai youtube summarizer free",
          "summarize youtube video with ai",
          "youtube video to blog post notes",
        ],
      },
      {
        path: "/tools/youtube-video-summary-generator",
        title: "YouTube Video Summary Generator AI",
        anchors: [
          "youtube video summary generator tool",
          "free youtube video summary generator",
          "summarize youtube video tool",
        ],
      },
    ],
  },
  {
    id: "analytics",
    name: "Analytics & Planning",
    pillar: {
      path: "/resources/youtube-creator-statistics",
      title: "YouTube Creator Statistics",
      anchors: [
        "youtube creator statistics",
        "youtube statistics 2026",
        "creator statistics",
      ],
    },
    spokes: [
      {
        path: "/blog/youtube-analytics-guide-beginners-2026",
        title: "YouTube Analytics Guide",
        anchors: ["youtube analytics guide", "youtube studio analytics"],
      },
      {
        path: "/tools/youtube-engagement-rate-calculator",
        title: "Engagement Rate Calculator",
        anchors: ["engagement rate calculator", "youtube engagement rate"],
      },
      {
        path: "/tools/youtube-channel-audit",
        title: "Channel Audit",
        anchors: ["audit your channel"],
      },
      {
        path: "/tools/analytics-tools",
        title: "Analytics Tools",
        anchors: ["youtube analytics tools"],
      },
      {
        path: "/blog/youtube-studio-walkthrough",
        title: "YouTube Studio Walkthrough",
        anchors: ["youtube studio guide", "youtube studio walkthrough"],
      },
      {
        path: "/blog/best-youtube-analytics-tools-2026",
        title: "Best YouTube Analytics Tools 2026",
        anchors: [
          "best youtube analytics tools",
          "youtube analytics tools 2026",
          "youtube analytics tool comparison",
        ],
      },
      {
        path: "/blog/youtube-competitor-analysis-2026",
        title: "YouTube Competitor Analysis",
        anchors: ["youtube competitor analysis", "competitor analysis youtube"],
      },
      {
        path: "/blog/youtube-audience-retention-2026",
        title: "YouTube Audience Retention",
        anchors: ["youtube audience retention", "audience retention graph"],
      },
    ],
  },
  {
    id: "content-strategy",
    name: "Content Strategy",
    pillar: {
      path: "/blog/youtube-video-ideas-for-every-niche-2026",
      title: "YouTube Video Ideas for Every Niche",
      anchors: ["youtube video ideas that work", "content ideas for youtube", "youtube video ideas"],
    },
    spokes: [
      {
        path: "/tools/youtube-video-ideas-generator",
        title: "Video Ideas Generator",
        anchors: ["video ideas generator"],
      },
      {
        path: "/blog/youtube-content-batching",
        title: "Content Batching",
        anchors: ["content batching", "batch youtube videos"],
      },
      {
        path: "/blog/youtube-script-formula-retention",
        title: "Script Formula for Retention",
        anchors: ["youtube script formula", "retention script"],
      },
      {
        path: "/tools/youtube-intro-script-generator",
        title: "Intro Script Generator",
        anchors: ["intro script generator", "youtube hook script"],
      },
      {
        path: "/tools/youtube-timestamp-generator",
        title: "Timestamp Generator",
        anchors: ["youtube chapters", "timestamp generator", "youtube timestamps"],
      },
      {
        path: "/blog/how-to-write-catchy-youtube-titles",
        title: "Catchy YouTube Titles",
        anchors: ["catchy youtube titles", "write youtube titles"],
      },
      {
        path: "/blog/youtube-title-generator-clickable-titles-free",
        title: "Free YouTube Title Generator Guide",
        anchors: ["youtube title generator free", "clickable title ideas"],
      },
      {
        path: "/tools/youtube-title-generator",
        title: "Title Generator Tool",
        anchors: ["title generator tool", "generate youtube titles"],
      },
      {
        path: "/blog/youtube-content-calendar-template-2026",
        title: "YouTube Content Calendar Template",
        anchors: [
          "youtube content calendar template",
          "content calendar template youtube",
          "youtube editorial calendar",
        ],
      },
      {
        path: "/blog/youtube-hook-examples-2026",
        title: "YouTube Hook Examples",
        anchors: ["youtube hook examples", "hook examples for youtube", "video hook examples"],
      },
      {
        path: "/blog/youtube-content-repurposing-2026",
        title: "Repurpose YouTube Content",
        anchors: [
          "youtube content repurposing",
          "repurpose youtube content",
          "repurpose youtube videos",
        ],
      },
    ],
  },
  /* ── High-CPC clusters (target $10-50 CPC keywords) ─────────────── */
  {
    id: "creator-business",
    name: "Creator Business & Legal",
    pillar: {
      path: "/blog/how-to-start-youtube-business-2026",
      title: "Running Your YouTube Channel as a Business",
      anchors: [
        "youtube as a business",
        "youtube channel business",
        "creator business",
      ],
    },
    spokes: [
      {
        path: "/blog/youtube-sponsorship-guidelines-2026",
        title: "Creator Contracts & Sponsorship Agreements",
        anchors: ["creator contracts", "sponsorship contract", "youtube brand deal contract"],
      },
      {
        path: "/blog/youtube-music-copyright-guide",
        title: "YouTube Copyright Guide",
        anchors: ["youtube copyright", "copyright claim", "fair use youtube"],
      },
      {
        path: "/resources/youtube-monetization-guide",
        title: "YouTube Monetization Guide",
        anchors: ["youtube monetization", "monetize youtube"],
      },
      {
        path: "/blog/hire-youtube-video-editor-2026",
        title: "How to Hire a YouTube Video Editor",
        anchors: ["hire youtube video editor", "youtube video editor for hire"],
      },
    ],
  },
  {
    id: "software-reviews",
    name: "Software & SaaS Reviews",
    pillar: {
      path: "/blog/ai-tools-youtube-creators-2026",
      title: "Best AI Tools for YouTube Creators 2026",
      anchors: [
        "best software for youtube",
        "youtube creator software",
        "saas for creators",
      ],
    },
    spokes: [
      {
        path: "/blog/best-ai-video-editing-software-2026",
        title: "Best Video Editing Software for YouTube",
        anchors: ["video editing software", "best editor for youtube", "youtube editing software"],
      },
      {
        path: "/blog/best-free-video-editors-youtube-2026",
        title: "Best Free Video Editors for YouTube",
        anchors: ["free video editor", "best free editor youtube"],
      },
      {
        path: "/blog/ai-tools-youtube-creators-2026",
        title: "AI Tools for YouTube Creators",
        anchors: ["ai tools youtube", "best free ai tools"],
      },
      {
        path: "/alternatives/vidiq-tubebuddy-free-alternative",
        title: "YouTube Tools Hub vs VidIQ & TubeBuddy",
        anchors: ["tubebuddy alternative", "free tubebuddy", "vidiq alternative", "free vidiq"],
      },
    ],
  },
  {
    id: "creator-finance",
    name: "Creator Finance & Taxes",
    pillar: {
      path: "/resources/youtube-monetization-guide",
      title: "YouTube Monetization Guide",
      anchors: [
        "creator finance",
        "youtube taxes",
        "youtuber income",
      ],
    },
    spokes: [
      {
        path: "/blog/youtube-sponsorship-guidelines-2026",
        title: "YouTube Sponsorship Rates",
        anchors: ["sponsorship rates", "youtube sponsorship pricing", "how much sponsors pay"],
      },
      {
        path: "/blog/youtube-adsense-payment-schedule-2026",
        title: "AdSense Payment Schedule",
        anchors: ["adsense payment", "youtube payment schedule"],
      },
      {
        path: "/blog/how-much-youtube-pays-per-1000-views-2026",
        title: "How Much YouTube Pays Per 1,000 Views",
        anchors: ["youtube pay per view", "how much per 1000 views"],
      },
      {
        path: "/tools/youtube-earnings-calculator",
        title: "Earnings Calculator",
        anchors: ["calculate youtube earnings", "youtube income calculator"],
      },
      {
        path: "/blog/youtube-media-kit-template-2026",
        title: "Media Kit Template",
        anchors: ["media kit", "creator media kit"],
      },
      {
        path: "/tools/youtube-ads-cost-calculator",
        title: "YouTube Ads Cost Calculator",
        anchors: ["calculate youtube ad costs", "estimate youtube cpv"],
      },
      {
        path: "/tools/youtube-adsense-fee-calculator",
        title: "AdSense Net Payout Calculator",
        anchors: ["calculate adsense bank fee", "net adsense payout"],
      },
    ],
  },
];

/** Flat map of anchor phrase (lowercase) → path for auto-linking */
export function getClusterKeywordMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const cluster of topicClusters) {
    const pages = [cluster.pillar, ...cluster.spokes];
    for (const page of pages) {
      for (const anchor of page.anchors) {
        const key = anchor.toLowerCase();
        // Prefer first registration (pillar anchors often registered first in cluster order)
        if (!map[key]) {
          map[key] = page.path;
        }
      }
    }
  }
  return map;
}

/** Resolve cluster for a path (blog slug or full path) */
export function getClusterForPath(pathOrSlug: string): TopicCluster | undefined {
  const normalized = pathOrSlug.startsWith("/")
    ? pathOrSlug
    : `/blog/${pathOrSlug}`;
  return topicClusters.find(
    (c) =>
      c.pillar.path === normalized ||
      c.spokes.some((s) => s.path === normalized),
  );
}

/** Sibling pages in the same cluster (excluding self) for plain-text related links */
export function getClusterSiblings(
  pathOrSlug: string,
  limit = 5,
): ClusterPage[] {
  const path = pathOrSlug.startsWith("/")
    ? pathOrSlug
    : `/blog/${pathOrSlug}`;
  const cluster = getClusterForPath(path);
  if (!cluster) return [];
  const all = [cluster.pillar, ...cluster.spokes].filter((p) => p.path !== path);
  return all.slice(0, limit);
}
