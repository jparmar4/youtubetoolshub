import type { BlogPost } from "@/config/blog/types";

export interface PrimarySourceItem {
  title: string;
  url: string;
  publisher: string;
}

const FINANCE_PATTERN =
  /\b(tax|taxes|irs|1099|1040|s-?corp|llc|bank|banking|credit card|accounting|deduction|write-?off|valuation|exit multiple|adsense|wire fee|fx fee|insurance|quarterly estimated|w-8ben|cpm|rpm|payout|earnings|revenue|monetiz|membership|patreon|fourthwall|sponsorship|brand deal)\b/i;

const LEGAL_PATTERN =
  /\b(copyright|trademark|uspto|dmca|content id|fair use|music licens|royalty|giveaway rules|sweepstakes|ftc|contract|legal|disclosure law|terms of service|community guidelines)\b/i;

const HARD_FINANCE_YMYL =
  /\b(tax|taxes|irs|1099|1040|s-?corp|llc|bank|banking|credit card|accounting|deduction|write-?off|valuation|wire fee|fx fee|insurance|quarterly estimated|w-8ben|adsense payment|creator finance)\b/i;

/**
 * Classifies whether a blog post requires a YMYL compliance disclaimer
 * (Finance/Tax/Banking/Valuation/Insurance or Copyright/Trademark/Legal).
 */
export function getYmylDisclaimerType(
  post: Pick<BlogPost, "slug" | "title" | "category" | "keywords" | "ymylType">,
): "finance" | "legal" | null {
  if (post.ymylType === "none") return null;
  if (post.ymylType === "finance" || post.ymylType === "legal") {
    return post.ymylType;
  }

  const haystack = [
    post.slug,
    post.title,
    post.category,
    ...(post.keywords || []),
  ].join(" ");

  if (HARD_FINANCE_YMYL.test(haystack)) return "finance";
  if (LEGAL_PATTERN.test(haystack)) return "legal";
  if (/creator finance/i.test(post.category)) return "finance";
  return null;
}

/**
 * Selects authoritative primary sources for the structured footer block
 * on each blog article to strengthen YMYL E-E-A-T signals.
 */
export function getPrimarySourcesForPost(
  post: Pick<BlogPost, "slug" | "title" | "category" | "keywords" | "sources">,
): PrimarySourceItem[] {
  if (post.sources && post.sources.length > 0) {
    return post.sources.map((s) => ({
      title: s.title,
      url: s.url,
      publisher: s.publisher || new URL(s.url).hostname.replace(/^www\./, ""),
    }));
  }

  const haystack = [
    post.slug,
    post.title,
    post.category,
    ...(post.keywords || []),
  ].join(" ");

  const sources: PrimarySourceItem[] = [
    {
      title: "YouTube Partner Program Overview & Eligibility",
      url: "https://support.google.com/youtube/answer/72851",
      publisher: "YouTube Help (Google)",
    },
  ];

  if (/\b(tax|taxes|irs|1099|1040|s-?corp|llc|deduction|write-?off|accounting|quarterly|w-8ben)\b/i.test(haystack)) {
    sources.push(
      {
        title: "Self-Employed Individuals Tax Center (Schedule C & Form 1040-ES)",
        url: "https://www.irs.gov/businesses/small-businesses-self-employed/self-employed-individuals-tax-center",
        publisher: "IRS.gov",
      },
      {
        title: "Instructions for Form 2553 (S Corporation Election)",
        url: "https://www.irs.gov/forms-pubs/about-form-2553",
        publisher: "IRS.gov",
      },
    );
  }

  if (/\b(adsense|wire fee|payout|payment schedule|bank|w-8ben)\b/i.test(haystack)) {
    sources.push({
      title: "Google AdSense Payment Thresholds, Schedules & US Tax Info",
      url: "https://support.google.com/adsense/answer/1709871",
      publisher: "Google AdSense Help",
    });
  }

  if (/\b(shorts|music|royalty)\b/i.test(haystack)) {
    sources.push({
      title: "YouTube Shorts Monetization Policies & Creator Pool Revenue Split",
      url: "https://support.google.com/youtube/answer/12504220",
      publisher: "YouTube Help (Google)",
    });
  }

  if (/\b(copyright|content id|fair use|music licens)\b/i.test(haystack)) {
    sources.push(
      {
        title: "U.S. Copyright Office — Fair Use Index & Guidance",
        url: "https://www.copyright.gov/fair-use/",
        publisher: "U.S. Copyright Office",
      },
      {
        title: "How Content ID Works on YouTube",
        url: "https://support.google.com/youtube/answer/2797370",
        publisher: "YouTube Help (Google)",
      },
    );
  }

  if (/\b(trademark|brand name|channel name|logo)\b/i.test(haystack)) {
    sources.push({
      title: "Trademark Basics & Search Database",
      url: "https://www.uspto.gov/trademarks/basics",
      publisher: "USPTO.gov",
    });
  }

  if (/\b(sponsor|brand deal|giveaway|affiliate|ftc|disclosure|member)\b/i.test(haystack)) {
    sources.push({
      title: "FTC Endorsement Guides & Influencer Disclosure Rules",
      url: "https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers",
      publisher: "FTC.gov",
    });
  }

  if (FINANCE_PATTERN.test(haystack) && sources.length < 3) {
    sources.push({
      title: "Understand YouTube Ad Revenue, RPM & CPM Analytics",
      url: "https://support.google.com/youtube/answer/9314357",
      publisher: "YouTube Help (Google)",
    });
  }

  if (sources.length < 2) {
    sources.push({
      title: "YouTube Creator Policies, Discovery & Best Practices",
      url: "https://support.google.com/youtube/topic/9257894",
      publisher: "YouTube Help (Google)",
    });
  }

  // Dedupe by URL
  const seen = new Set<string>();
  return sources.filter((item) => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  }).slice(0, 5);
}
