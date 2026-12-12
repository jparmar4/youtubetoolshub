import { renderPinterestPinResponse } from "@/lib/pinterest-pin";

export async function GET() {
  return renderPinterestPinResponse({
    eyebrow: "2026 YPP & RPM Guide",
    accent: "emerald",
    title: "YouTube Monetization Guide",
    subtitle: "Partner Program rules (1k subs + 4k watch hours or 10M Shorts), 8 revenue streams & RPM tips.",
    bullets: [
      "1k subs + 4,000 watch hours or 10M Shorts",
      "CPM vs RPM formula explained",
      "8 creator income streams compared",
      "youtubetoolshub.com/resources/youtube-monetization-guide",
    ],
  });
}
