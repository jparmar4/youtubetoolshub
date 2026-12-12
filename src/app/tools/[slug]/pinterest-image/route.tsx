import { tools } from "@/config/tools";
import { renderToolPinterestPin, renderPinterestPinResponse } from "@/lib/pinterest-pin";

export const dynamicParams = false;

const DEDICATED_PIN_SLUGS = new Set([
  "youtube-earnings-calculator",
  "youtube-transcript-downloader",
]);

export function generateStaticParams() {
  return tools
    .filter((tool) => !DEDICATED_PIN_SLUGS.has(tool.slug))
    .map((tool) => ({ slug: tool.slug }));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const tool = tools.find((t) => t.slug === slug);

  if (!tool) {
    return renderPinterestPinResponse({
      eyebrow: "Free YouTube Creator Suite",
      accent: "purple",
      title: "YouTube Tools Hub",
      subtitle: "Free browser tools for creators — thumbnails, SEO, transcripts & RPM calculators.",
      bullets: [
        "No login required",
        "No Chrome extension",
        "Fast browser workflows",
        "youtubetoolshub.com/tools",
      ],
    });
  }

  return renderToolPinterestPin(tool);
}
