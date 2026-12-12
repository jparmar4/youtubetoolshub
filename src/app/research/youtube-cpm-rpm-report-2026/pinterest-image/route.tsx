import { countryCPMData } from "@/lib/cpm-data";
import { renderPinterestPinResponse } from "@/lib/pinterest-pin";

export async function GET() {
  return renderPinterestPinResponse({
    eyebrow: "2026 Benchmark Study",
    accent: "emerald",
    title: "YouTube Pay Per 1,000 Views",
    subtitle: `${countryCPMData.length}-country CPM & RPM benchmarks, Long-Form vs Shorts payouts & top 12 niches.`,
    bullets: [
      `${countryCPMData.length} countries indexed for 2026`,
      "Tier-1 vs Tier-2/3 RPM gap data",
      "Top 12 high-CPM YouTube niches",
      "youtubetoolshub.com/research/youtube-cpm-rpm-report-2026",
    ],
  });
}
