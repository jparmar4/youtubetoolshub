import { ImageResponse } from "next/og";
import { getBlogPostBySlug } from "@/config/blog";
import { resolveAuthor } from "@/config/blog/authors";
import { siteConfig } from "@/config/site";

const DISCOVER_IMAGE_SIZE = {
  width: 1280,
  height: 720,
} as const;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug")?.trim() || "";
  const post = slug ? getBlogPostBySlug(slug) : undefined;

  const rawTitle =
    post?.title ??
    searchParams.get("title")?.trim() ??
    "YouTube Creator Growth, CPM & Revenue Benchmarks (2026–2027)";
  const title =
    rawTitle.length > 96 ? `${rawTitle.slice(0, 93).trimEnd()}...` : rawTitle;

  const category =
    post?.category ??
    searchParams.get("category")?.trim() ??
    "YouTube Creator Guide";

  const authorName = post
    ? resolveAuthor(post.author).name
    : siteConfig.editorial.name;
  const metaBadge = post?.readTime
    ? `${post.readTime} · 2026–2027 Verified`
    : "2026–2027 Verified Research";

  return new ImageResponse(
    (
      <div
        style={{
          width: DISCOVER_IMAGE_SIZE.width,
          height: DISCOVER_IMAGE_SIZE.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          background:
            "linear-gradient(135deg, #090d16 0%, #1e1b4b 48%, #064e3b 100%)",
          color: "#ffffff",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          position: "relative",
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 22px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.18)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              color: "#6ee7b7",
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            <span>{category}</span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              color: "#e2e8f0",
              fontSize: "19px",
              fontWeight: 600,
            }}
          >
            <span>{metaBadge}</span>
          </div>
        </div>

        {/* Main Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "1100px",
          }}
        >
          <div
            style={{
              fontSize: title.length > 68 ? "50px" : "58px",
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: "-0.025em",
              color: "#ffffff",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "24px",
              fontWeight: 500,
              color: "#cbd5e1",
              lineHeight: 1.4,
            }}
          >
            Actionable data benchmarks, free zero-login creator workflows &amp; monetization takeaways.
          </div>
        </div>

        {/* Footer Brand Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "26px",
            borderTop: "1px solid rgba(255, 255, 255, 0.16)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "linear-gradient(135deg, #10b981, #7c3aed)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 900,
                color: "#ffffff",
              }}
            >
              YT
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "24px", fontWeight: 800, color: "#ffffff" }}>
                YouTube Tools Hub
              </span>
              <span style={{ fontSize: "17px", color: "#94a3b8" }}>
                youtubetoolshub.com
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: "20px",
              fontWeight: 600,
              color: "#a7f3d0",
            }}
          >
            By {authorName}
          </div>
        </div>
      </div>
    ),
    {
      width: DISCOVER_IMAGE_SIZE.width,
      height: DISCOVER_IMAGE_SIZE.height,
      headers: {
        "Cache-Control":
          "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
