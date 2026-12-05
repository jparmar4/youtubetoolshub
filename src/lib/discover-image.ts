import { siteConfig } from "@/config/site";
import { getCoverDimensions } from "@/config/blog/image-dimensions";
import type { BlogPost } from "@/config/blog/types";

export const DISCOVER_MIN_WIDTH = 1200;
export const DISCOVER_MIN_ASPECT_RATIO = 1.5;
export const DISCOVER_FALLBACK_WIDTH = 1280;
export const DISCOVER_FALLBACK_HEIGHT = 720;

export interface ResolvedDiscoverImage {
  /** Absolute canonical URL (suitable for OG, Twitter, JSON-LD, and RSS) */
  url: string;
  /** Local path or route usable as Next.js Image src */
  localSrc: string;
  width: number;
  height: number;
  mimeType: string;
  isFallback: boolean;
}

export function detectImageMimeType(url: string): string {
  const lower = url.toLowerCase();
  if (
    lower.endsWith(".png") ||
    lower.includes("/opengraph-image") ||
    lower.includes("/api/discover-image")
  ) {
    return "image/png";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  return "image/webp";
}

/** Builds a 1280x720 (16:9) Discover fallback URL served by /api/discover-image. */
export function buildDiscoverFallbackUrl(options: {
  slug?: string;
  title?: string;
  category?: string;
}): string {
  const params = new URLSearchParams();
  if (options.slug) params.set("slug", options.slug);
  if (options.title) params.set("title", options.title);
  if (options.category) params.set("category", options.category);
  return `${siteConfig.url}/api/discover-image?${params.toString()}`;
}

/**
 * Resolves the Google Discover compliant (>=1200px, >=1.5 aspect ratio) cover image
 * for a blog post. Existing >=1200px landscape hero covers are preserved untouched;
 * missing, narrow (<1200px), or non-landscape covers automatically fall back to the
 * 1280x720 /api/discover-image generator route.
 */
export function resolveBlogDiscoverImage(
  post: Pick<BlogPost, "slug" | "coverImage">,
): ResolvedDiscoverImage {
  const cover = post.coverImage?.trim();

  if (cover && cover.startsWith("http")) {
    return {
      url: cover,
      localSrc: cover,
      width: DISCOVER_FALLBACK_WIDTH,
      height: DISCOVER_FALLBACK_HEIGHT,
      mimeType: detectImageMimeType(cover),
      isFallback: false,
    };
  }

  if (cover) {
    const dims = getCoverDimensions(cover);
    const aspectRatio =
      dims && dims.height > 0 ? dims.width / dims.height : 0;

    if (
      dims &&
      dims.width >= DISCOVER_MIN_WIDTH &&
      aspectRatio >= DISCOVER_MIN_ASPECT_RATIO
    ) {
      return {
        url: `${siteConfig.url}${cover}`,
        localSrc: cover,
        width: dims.width,
        height: dims.height,
        mimeType: detectImageMimeType(cover),
        isFallback: false,
      };
    }
  }

  const localRoute = `/api/discover-image?slug=${encodeURIComponent(post.slug)}`;
  return {
    url: `${siteConfig.url}${localRoute}`,
    localSrc: localRoute,
    width: DISCOVER_FALLBACK_WIDTH,
    height: DISCOVER_FALLBACK_HEIGHT,
    mimeType: "image/png",
    isFallback: true,
  };
}
