import { tools } from "@/config/tools";
import { siteConfig } from "@/config/site";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const baseUrl = siteConfig.url;
  const markdown = `# Pricing — ${siteConfig.name}

**Canonical Pricing Page:** ${baseUrl}/pricing
**Last Reviewed:** ${DATA_LAST_REVIEWED}
**Core Philosophy:** All ${tools.length} browser-based YouTube calculators, thumbnail downloaders, transcript extractors, and channel utilities are free to use with no mandatory account, credit card, or browser extension.

## Free Plan
- **Price:** $0/month USD — free forever
- **Signup Required:** Optional (core browser tools run immediately without login; AI tools require free member sign-in)
- **Limits:**
  - Unlimited use of client-side calculators, HD/4K thumbnail downloader, transcript/SRT extractor, tag extractor, -14 LUFS audio loudness checker, and packaging previewers
  - 2 shared AI prompt credits every 24 hours across all AI tools for signed-in free members
- **Features Included:**
  - Access to all ${tools.length} YouTube creator tools
  - Copy to clipboard & CSV/SRT/TXT exports
  - Country-level YouTube CPM & RPM benchmarks

## Pro Plan
- **Monthly Price:** $6/month USD
- **Annual Price:** $59/year USD (saves 17%)
- **Checkout:** International Visa, Mastercard, American Express cards and supported global wallets via Razorpay (billed in USD)
- **Limits:** Unlimited AI text generations & unlimited AI thumbnail image generations
- **Features Included:**
  - Everything in Free (${tools.length} YouTube creator tools + exports)
  - Unlimited AI title, tag, description, script, and hook generations
  - Unlimited AI thumbnail generations
  - Priority AI processing queue
  - 100% Ad-free workspace experience
  - Priority creator support (${siteConfig.contact.email})
- **Cancellation & Refunds:** Cancel anytime; 7-day money-back guarantee (${baseUrl}/refund-policy)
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
