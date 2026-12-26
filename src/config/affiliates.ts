/**
 * Centralized Affiliate & Partner Tools Configuration
 * Only blog-eligible affiliate programs are exported in VERIFIED_BLOG_AFFILIATES.
 * Do NOT enable blog affiliate CTAs for TubeBuddy (closed to new affiliates)
 * or HeyGen (prohibits blog-only/SEO affiliate promotion).
 */

export interface AffiliateTool {
  id: string;
  name: string;
  tagline: string;
  description: string;
  badge: string;
  link: string;
  ctaText: string;
  logoBg: string;
  badgeBg: string;
  featured?: boolean;
  /** True only when `link` carries an active publisher affiliate tracking ID. */
  verified?: boolean;
  /** True only when the program explicitly permits blog/SEO affiliate promotion. */
  blogEligible?: boolean;
}

const envAffiliateUrl = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed && /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
};

const ONE_OF_TEN_URL = envAffiliateUrl(process.env.NEXT_PUBLIC_AFFILIATE_1OF10_URL) || "https://1of10.com/?via=jyotsana";
const VIDIQ_URL = envAffiliateUrl(process.env.NEXT_PUBLIC_AFFILIATE_VIDIQ_URL) || "https://vidiq.com/jitu";
const ELEVENLABS_URL = envAffiliateUrl(process.env.NEXT_PUBLIC_AFFILIATE_ELEVENLABS_URL) || "https://try.elevenlabs.io/ysnwkjc2b79v";

export const AFFILIATE_TOOLS: Record<string, AffiliateTool> = {
  oneOfTen: {
    id: "oneOfTen",
    name: "1of10",
    tagline: "Find outlier video ideas & viral packaging formats before filming.",
    description:
      "1of10 surfaces high-performing outlier videos across YouTube niches and helps generate packaging concepts built to outperform channel averages.",
    badge: "Outlier Finder",
    link: ONE_OF_TEN_URL,
    ctaText: "Try 1of10 →",
    logoBg: "from-fuchsia-600 to-purple-700",
    badgeBg: "bg-fuchsia-500/10 text-fuchsia-700 border-fuchsia-200",
    featured: true,
    verified: true,
    blogEligible: true,
  },
  vidiq: {
    id: "vidiq",
    name: "vidIQ",
    tagline: "Double your YouTube views with AI keyword & competitor analysis.",
    description: "vidIQ helps creators find viral video ideas, optimize tags, and track channel analytics in real time.",
    badge: "Top Growth Tool",
    link: VIDIQ_URL,
    ctaText: "Try vidIQ Free →",
    logoBg: "from-blue-600 to-indigo-600",
    badgeBg: "bg-blue-500/10 text-blue-600 border-blue-200",
    featured: true,
    verified: true,
    blogEligible: true,
  },
  tubebuddy: {
    id: "tubebuddy",
    name: "TubeBuddy",
    tagline: "Browser extension for YouTube workflow tools.",
    description: "Extension-based workflow tool. Blog affiliate CTAs are intentionally disabled because the program is closed to new affiliates.",
    badge: "Not Affiliate-Eligible",
    link: "https://www.tubebuddy.com",
    ctaText: "Visit TubeBuddy",
    logoBg: "from-slate-500 to-slate-600",
    badgeBg: "bg-slate-100 text-slate-600 border-slate-200",
    featured: false,
    verified: false,
    blogEligible: false,
  },
  descript: {
    id: "descript",
    name: "Descript",
    tagline: "Edit YouTube videos as easily as editing a text document.",
    description: "Remove filler words ('um', 'uh'), generate studio-quality sound, and reframe videos for YouTube Shorts.",
    badge: "AI Video Editor",
    link: "https://www.descript.com",
    ctaText: "Explore Descript →",
    logoBg: "from-purple-600 to-pink-600",
    badgeBg: "bg-purple-500/10 text-purple-600 border-purple-200",
    featured: false,
    verified: false,
    blogEligible: false,
  },
  epidemic: {
    id: "epidemic",
    name: "Epidemic Sound",
    tagline: "35,000+ copyright-free music tracks for YouTube creators.",
    description: "Monetize videos without copyright strikes. Unlimited access to high-quality music and sound effects.",
    badge: "Copyright Free",
    link: "https://www.epidemicsound.com",
    ctaText: "Get 30 Days Free →",
    logoBg: "from-emerald-600 to-teal-600",
    badgeBg: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
    verified: false,
    blogEligible: false,
  },
  opusclip: {
    id: "opusclip",
    name: "OpusClip AI",
    tagline: "Turn 1 long video into 10 viral Shorts with 1 click.",
    description: "AI analyzes video retention curves, picks viral hooks, adds animated dynamic captions, and resizes to 9:16 automatically.",
    badge: "Viral Shorts AI",
    link: "https://www.opus.pro",
    ctaText: "Explore OpusClip →",
    logoBg: "from-violet-600 to-fuchsia-600",
    badgeBg: "bg-violet-500/10 text-violet-600 border-violet-200",
    featured: false,
    verified: false,
    blogEligible: false,
  },
  elevenlabs: {
    id: "elevenlabs",
    name: "ElevenLabs",
    tagline: "Studio-grade AI voiceovers and multilingual channel dubbing.",
    description: "Clone your voice or use realistic AI narrators in 29+ languages to scale your YouTube audience globally.",
    badge: "Voice & Dubbing",
    link: ELEVENLABS_URL,
    ctaText: "Try ElevenLabs Free →",
    logoBg: "from-sky-600 to-blue-700",
    badgeBg: "bg-sky-500/10 text-sky-600 border-sky-200",
    featured: true,
    verified: true,
    blogEligible: true,
  },
  wise: {
    id: "wise",
    name: "Wise Business",
    tagline: "Save 3%–5% on YouTube AdSense & Brand Sponsor Wire Fees.",
    description: "Get local US, UK & Euro bank account details. Receive Google AdSense USD payments via zero-fee ACH without predatory bank wire fees.",
    badge: "Save FX Fees",
    link: "https://wise.com/business",
    ctaText: "Compare Wire Fees →",
    logoBg: "from-emerald-500 to-green-600",
    badgeBg: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
    featured: false,
    verified: false,
    blogEligible: false,
  },
  payoneer: {
    id: "payoneer",
    name: "Payoneer",
    tagline: "Global creator payouts from YouTube, Patreon & brands.",
    description: "Receive international brand sponsorship payments in USD/EUR and withdraw directly to your local bank account in 150+ countries.",
    badge: "Global Payouts",
    link: "https://www.payoneer.com",
    ctaText: "Compare Payout Fees →",
    logoBg: "from-amber-500 to-orange-600",
    badgeBg: "bg-amber-500/10 text-amber-600 border-amber-200",
    verified: false,
    blogEligible: false,
  },
  artlist: {
    id: "artlist",
    name: "Artlist Max",
    tagline: "Unlimited royalty-free music, sound effects, footage & templates.",
    description: "All-in-one creator subscription covering commercial YouTube monetization rights with lifetime coverage on published videos.",
    badge: "Unlimited Music & SFX",
    link: "https://artlist.io",
    ctaText: "Explore Artlist →",
    logoBg: "from-yellow-500 to-amber-600",
    badgeBg: "bg-yellow-500/10 text-yellow-700 border-yellow-200",
    verified: false,
    blogEligible: false,
  },
};

export type VerifiedBlogAffiliateKey =
  | "oneOfTen"
  | "vidiq"
  | "elevenlabs";

export interface VerifiedBlogAffiliateEntry {
  id: VerifiedBlogAffiliateKey;
  name: string;
  bestFor: string;
  pricingSummary: string;
  commissionNote: string;
  description: string;
  highlights: string[];
  link: string;
  ctaText: string;
  envVar: string;
  hasCustomTrackingUrl: boolean;
}

/**
 * Active verified blog-eligible SaaS affiliate programs ONLY:
 * 1of10, ElevenLabs, and vidIQ.
 */
export const VERIFIED_BLOG_AFFILIATES: Record<
  VerifiedBlogAffiliateKey,
  VerifiedBlogAffiliateEntry
> = {
  oneOfTen: {
    id: "oneOfTen",
    name: "1of10",
    bestFor: "Outlier Research & Ideation",
    pricingSummary: "Paid ($29+/mo)",
    commissionNote: "30% lifetime recurring",
    description:
      "Built for discovering high-multiplier outlier videos across YouTube niches and modeling winning title/thumbnail concepts.",
    highlights: [
      "Filter outlier videos by views vs. channel average",
      "Ideation & packaging inspiration workflows",
      "Strong fit for faceless & B2B growth channels",
    ],
    link: ONE_OF_TEN_URL,
    ctaText: "Explore 1of10",
    envVar: "NEXT_PUBLIC_AFFILIATE_1OF10_URL",
    hasCustomTrackingUrl: true,
  },
  vidiq: {
    id: "vidiq",
    name: "vidIQ",
    bestFor: "Keyword Research & Channel Tracking",
    pricingSummary: "Free + Paid",
    commissionNote: "15%–25% lifetime recurring",
    description:
      "Comprehensive YouTube keyword explorer, competitor velocity alerts, daily ideas, and upload optimization coaching.",
    highlights: [
      "Keyword volume & competition scoring",
      "Competitor upload & outlier monitoring",
      "Usable free tier to test before upgrading",
    ],
    link: VIDIQ_URL,
    ctaText: "Try vidIQ Free",
    envVar: "NEXT_PUBLIC_AFFILIATE_VIDIQ_URL",
    hasCustomTrackingUrl: true,
  },
  elevenlabs: {
    id: "elevenlabs",
    name: "ElevenLabs",
    bestFor: "AI Voiceovers & Multi-Language Dubbing",
    pricingSummary: "Free + Paid",
    commissionNote: "22% recurring (12 mo via PartnerStack)",
    description:
      "Studio-grade voice synthesis and audio dubbing Studio for YouTube Multi-Language Audio tracks and faceless narration.",
    highlights: [
      "Natural narration & voice cloning across 29+ languages",
      "Supports YouTube Multi-Language Audio track scaling",
      "Granular pronunciation & pacing controls",
    ],
    link: ELEVENLABS_URL,
    ctaText: "Try ElevenLabs Free",
    envVar: "NEXT_PUBLIC_AFFILIATE_ELEVENLABS_URL",
    hasCustomTrackingUrl: true,
  },
};

export const DEFAULT_AFFILIATE_DISCLOSURE =
  "Disclosure: Some links on this page are affiliate links. If you sign up through them, we may earn a commission at no additional cost to you.";
