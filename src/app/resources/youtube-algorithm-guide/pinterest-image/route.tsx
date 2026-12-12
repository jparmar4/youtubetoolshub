import { renderPinterestPinResponse } from "@/lib/pinterest-pin";

export async function GET() {
  return renderPinterestPinResponse({
    eyebrow: "2026 Creator Algorithm Guide",
    accent: "purple",
    title: "How the YouTube Algorithm Works",
    subtitle: "7 ranking signals driving Home, Search, Suggested & Shorts recommendations in 2026.",
    bullets: [
      "CTR + average view duration signals",
      "Home vs Search vs Shorts distribution",
      "Actionable SEO packaging checklist",
      "youtubetoolshub.com/resources/youtube-algorithm-guide",
    ],
  });
}
