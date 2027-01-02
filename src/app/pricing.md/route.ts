import { buildCanonicalPricingMarkdown } from "@/lib/pricing-markdown";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const markdown = buildCanonicalPricingMarkdown();

  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
