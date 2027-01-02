import { tools } from "@/config/tools";
import { siteConfig } from "@/config/site";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  AI_FREE_DAILY_CREDITS,
  AI_GUEST_DAILY_CREDITS,
  AI_PRO_DAILY_IMAGE_LIMIT,
} from "@/lib/usage";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const baseUrl = siteConfig.url;
  const markdown = `# Pricing — ${siteConfig.name}

**Canonical Pricing Page:** ${baseUrl}/pricing
**Last Reviewed:** ${DATA_LAST_REVIEWED}
**Core Philosophy:** All ${tools.length} browser-based YouTube calculators, thumbnail downloaders, keyword SERP analyzers, monetization checkers, transcript extractors, and channel utilities are free to use with no mandatory account, credit card, or browser extension.

## Free Plan
- **Price:** $0/month USD — free forever
- **Signup Required:** Optional (core browser tools run immediately without login; visitors also receive ${AI_GUEST_DAILY_CREDITS} anonymous AI trials per 24 hours)
- **Limits:**
  - Unlimited use of client-side calculators, Video X-Ray, Keyword Difficulty & SERP Analyzer, Monetization Checker, Multi-Channel Niche Outlier Explorer, HD/4K thumbnail downloader, transcript/SRT extractor, tag extractor, and -14 LUFS audio loudness checker
  - ${AI_GUEST_DAILY_CREDITS} anonymous AI trial prompts / 24h without login, or ${AI_FREE_DAILY_CREDITS} shared AI prompt credits / 24h when signed in with Google
  - Up to 3 tracked channels in Competitor Watchlist & 14-day Cloud Vault retention (50 items)
- **Features Included:**
  - Access to all ${tools.length} YouTube creator tools
  - Copy to clipboard & CSV/SRT/TXT/PDF exports
  - Country-level YouTube CPM & RPM benchmarks (52 countries)

## Pro Plan
- **Monthly Price:** $6/month USD
- **Annual Price:** $59/year USD (saves 17%)
- **Checkout:** Global USD billing via Stripe / Razorpay (Visa, Mastercard, American Express, and supported wallets)
- **Limits:** Unlimited AI text/strategy prompts + up to ${AI_PRO_DAILY_IMAGE_LIMIT} HD AI thumbnail image generations per 24 hours
- **Features Included:**
  - Everything in Free (${tools.length} YouTube creator tools + exports)
  - Unlimited AI title, tag, description, repurposer, script, Vision critique, and hook generations on Priority Pro AI models
  - 100% Ad-Free workspace across tools and guides (zero display ads)
  - Never-expiring Cloud Vault (200 items) & cloud-synced Multi-Project Video Packs
  - Track up to 25 competitor channels with automated title-swap and outlier breakout alerts
  - Up to 5 Pro Developer & MCP API keys + priority creator support (${siteConfig.contact.email})
- **Cancellation & Refunds:** Manage billing or cancel anytime from Settings; 7-day money-back guarantee (${baseUrl}/refund-policy)
`;

  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
