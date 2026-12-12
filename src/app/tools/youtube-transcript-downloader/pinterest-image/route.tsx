import { getToolBySlug } from "@/config/tools";
import { renderToolPinterestPin } from "@/lib/pinterest-pin";

export async function GET() {
  const tool = getToolBySlug("youtube-transcript-downloader")!;
  return renderToolPinterestPin(tool);
}
