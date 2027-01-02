// Site Configuration - All branding and settings in one place
import { toolMeta } from "@/config/tool-meta";

export const siteConfig = {
  // Branding
  name: "YouTube Tools Hub",
  tagline: "Free YouTube Growth & AI Tools Suite (2026–2027)",
  description:
    `${toolMeta.length} free YouTube creator tools: download thumbnails, draft titles and tags, and estimate AdSense earnings by country. No signup required.`,

  // URLs
  url: "https://www.youtubetoolshub.com",
  language: "en",
  locale: "en_US",
  globalMarkets: [
    "United States",
    "United Kingdom",
    "Canada",
    "Australia",
    "Switzerland",
    "Germany",
    "Norway",
    "New Zealand",
    "Sweden",
    "Netherlands",
    "Singapore",
    "France",
    "United Arab Emirates",
    "Japan",
    "South Korea",
    "India",
    "Brazil",
    "Mexico",
    "Worldwide",
  ],

  // Brand colors are tokenized in src/app/globals.css (--primary, --gradient-brand, …)

  // Navigation (5 clean primary destinations)
  nav: [
    { name: "Tools", href: "/tools" },
    { name: "Creator Finance", href: "/tools/analytics-tools" },
    { name: "CPM Rates", href: "/resources/youtube-cpm-rates" },
    { name: "Blog", href: "/blog" },
    { name: "Pricing", href: "/pricing" },
  ],

  // High-CPC Creator Finance shortcuts for navigation & homepage link equity
  creatorFinance: [
    {
      name: "YouTube Earnings & RPM",
      shortNote: "52-country AdSense math",
      badge: "RPM",
      href: "/tools/youtube-earnings-calculator",
    },
    {
      name: "LLC vs. S-Corp Tax Savings",
      shortNote: "15.3% SE tax & Form 2553",
      badge: "S-CORP",
      href: "/tools/youtube-llc-vs-s-corp-tax-savings-calculator",
    },
    {
      name: "Creator Tax Write-Offs",
      shortNote: "US, UK, CA & AU deductions",
      badge: "TAX",
      href: "/tools/youtube-tax-deduction-calculator",
    },
    {
      name: "Brand Sponsorship Rates",
      shortNote: "Mid-roll pricing & pitch kit",
      badge: "B2B",
      href: "/tools/youtube-sponsorship-calculator",
    },
    {
      name: "Channel Exit Valuation",
      shortNote: "24x–45x monthly net multiples",
      badge: "EXIT",
      href: "/tools/youtube-channel-valuation-calculator",
    },
  ],

  // Footer Links
  footerLinks: {
    legal: [
      { name: "About Us", href: "/about" },
      { name: "Data Methodology", href: "/methodology" },
      { name: "Privacy Policy", href: "/privacy-policy" },
      { name: "Terms of Use", href: "/terms-of-use" },
      { name: "Refund Policy", href: "/refund-policy" },
      { name: "Disclaimer", href: "/disclaimer" },
      { name: "Contact", href: "/contact" },
    ],
    social: [
      {
        name: "X (Twitter)",
        href: "https://x.com/JITU20",
        icon: "twitter",
      },
      {
        name: "Telegram",
        href: "https://t.me/youtubetoolshub",
        icon: "telegram",
      },
      {
        name: "Facebook",
        href: "https://www.facebook.com/profile.php?id=61585430621256",
        icon: "facebook",
      },
      {
        name: "Pinterest",
        href: "https://www.pinterest.com/jitu4ulove/",
        icon: "pinterest",
      },
      {
        name: "Medium",
        href: "https://medium.com/@jitu4ulove",
        icon: "medium",
      },
      {
        name: "Reddit",
        href: "https://www.reddit.com/r/YouTubeToolsHub/",
        icon: "reddit",
      },
    ],
    resources: [
      { name: "2027 CPM & RPM Report", href: "/research/youtube-cpm-rpm-report-2026" },
      { name: "Video X-Ray & Comment Miner", href: "/watch" },
      { name: "US State Creator Tax Guide", href: "/tools/creator-tax-calculator" },
      { name: "Free 1of10 Alternative", href: "/alternatives/1of10-free-alternative" },
      { name: "Free Pikzels Alternative", href: "/alternatives/pikzels-free-alternative" },
      { name: "Free SocialBlade Alternative", href: "/alternatives/socialblade-alternative" },
      { name: "Free VidIQ & TubeBuddy Alternative", href: "/alternatives/vidiq-tubebuddy-free-alternative" },
      { name: "Free Viewstats Alternative", href: "/alternatives/viewstats-free-alternative" },
      { name: "Free NexLev Alternative", href: "/alternatives/nexlev-free-alternative" },
      { name: "Free ThumbnailTest Alternative", href: "/alternatives/thumbnailtest-free-alternative" },
      { name: "Free Rapidtags Alternative", href: "/alternatives/rapidtags-free-alternative" },
      { name: "Free Subscribr Alternative", href: "/alternatives/subscribr-free-alternative" },
      { name: "Why Choose Us", href: "/blog/why-youtube-tools-hub" },
      { name: "Link to Us", href: "/resources/link-to-us" },
      {
        name: "YouTube Algorithm Guide (2026–2027)",
        href: "/resources/youtube-algorithm-guide",
      },
      {
        name: "YouTube Monetization Guide",
        href: "/resources/youtube-monetization-guide",
      },
      { name: "YouTube CPM Rates (2026–2027)", href: "/resources/youtube-cpm-rates" },
      { name: "Creator Statistics", href: "/resources/youtube-creator-statistics" },
      { name: "YouTube Glossary", href: "/resources/youtube-glossary" },
      { name: "Growth Guides Hub", href: "/blog/category/channel-growth" },
      { name: "YouTube SEO Blog", href: "/blog" },
      { name: "Public API & MCP Docs", href: "/api-docs" },
      { name: "FAQ", href: "/faq" },
    ],
  },

  // SEO Defaults
  seo: {
    // Keep brand suffix short so SERP titles stay ~50–60 chars with page titles
    titleTemplate: "%s | YouTube Tools Hub",
    defaultTitle:
      "Free YouTube Tools — Thumbnail Downloader, Tags & Earnings Calculator",
    defaultDescription:
      `${toolMeta.length} free YouTube tools to download HD thumbnails, generate titles and tags, and estimate AdSense earnings by country. No signup required.`,
    alternates: {},
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: "YouTube Tools Hub",
    },
    indexNow: {
      key: process.env.INDEXNOW_KEY || "01d46652569c40eaa19149073834de57",
      url: "https://www.youtubetoolshub.com",
    },
  },

  // Contact — only publish verified, real contact channels (never placeholder 555 numbers or shell-agent addresses)
  contact: {
    email: "support@youtubetoolshub.com",
    contactUrl: "https://www.youtubetoolshub.com/contact",
  },

  /** Editorial entity for Person schema / E-E-A-T (invisible + JSON-LD) — the one real human behind every guide */
  editorial: {
    name: "Jitu",
    jobTitle: "Founder & Author",
    description:
      "Founder of YouTube Tools Hub. Built the site's free browser-based creator tools and authors its guides on YouTube monetization, CPM/RPM benchmarks, SEO, and channel growth, compiled from public YouTube data with estimates clearly labeled.",
    url: "https://www.youtubetoolshub.com/blog/author/jitu",
  },
};

export type SiteConfig = typeof siteConfig;
