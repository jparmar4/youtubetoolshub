import { Metadata } from "next";
import Breadcrumb from "@/components/ui/Breadcrumb";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import WatchBridgeClient from "@/components/watch/WatchBridgeClient";
import { siteConfig } from "@/config/site";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import { DATA_LAST_REVIEWED } from "@/lib/seo-data";
import {
  combineSchemasToGraph,
  getBreadcrumbSchema,
  getGlobalAlternates,
  getSoftwareApplicationSchema,
  noIndexRobots,
} from "@/lib/seo";

interface WatchPageProps {
  searchParams: Promise<{ v?: string | string[] }>;
}

export async function generateMetadata({
  searchParams,
}: WatchPageProps): Promise<Metadata> {
  const resolved = await searchParams;
  const rawVideoId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;
  const hasVideoQuery = Boolean(rawVideoId && rawVideoId.trim().length > 0);

  return {
    title: {
      absolute: "YouTube Video X-Ray Audit & Comment Question Miner (Free)",
    },
    description:
      "Inspect any YouTube video's SEO score, hidden tags, timed captions, outlier ratio, RPM estimate, and comment questions—free in browser.",
    alternates: getGlobalAlternates("/watch"),
    robots: hasVideoQuery
      ? noIndexRobots
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph: {
      title: "YouTube Video X-Ray Audit & Comment Question Miner",
      description:
        "Audit any YouTube video's packaging score, outlier multiplier, backend tags, captions, and viewer questions in one click without login.",
      url: `${siteConfig.url}/watch`,
      type: "website",
      images: [
        {
          url: `${siteConfig.url}/og-image.png`,
          width: 1200,
          height: 630,
          alt: "YouTube Video X-Ray Audit & Comment Question Miner",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "YouTube Video X-Ray Audit & Comment Question Miner",
      description:
        "Inspect any YouTube video's SEO score, hidden tags, timed captions, outlier ratio & comment questions free without login.",
      images: [`${siteConfig.url}/og-image.png`],
    },
  };
}

export default async function WatchPage({ searchParams }: WatchPageProps) {
  const resolved = await searchParams;
  const rawVideoId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;

  const watchGraphSchema = combineSchemasToGraph(
    getSoftwareApplicationSchema({
      name: "YouTube Video X-Ray Audit & Comment Question Miner",
      description:
        "Browser-based YouTube video inspector revealing packaging SEO scores, viral outlier multipliers, hidden meta tags, timed transcripts, RPM estimates, and unanswered viewer questions from comments without login or extensions.",
      url: `${siteConfig.url}/watch`,
      category: "analytics-earnings",
      dateModified: DATA_LAST_REVIEWED,
    }),
    getBreadcrumbSchema([
      { name: "Home", url: siteConfig.url },
      { name: "Tools", url: `${siteConfig.url}/tools` },
      { name: "Video X-Ray Audit", url: `${siteConfig.url}/watch` },
    ]),
  );

  return (
    <div className="min-h-screen py-10 sm:py-14 relative overflow-hidden bg-slate-50">
      <GeoAeoHead
        {...GEO_AEO_PRESETS.toolPage(
          "YouTube Video X-Ray Audit & Comment Question Miner",
          "Inspect any YouTube video's packaging score, outlier multiplier, backend tags, timed captions, RPM estimate, and top viewer questions free without login.",
          "analytics-earnings",
        )}
        pathname="/watch"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(watchGraphSchema) }}
      />
      <div className="nebula-bg" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { name: "Home", href: "/" },
            { name: "Tools", href: "/tools" },
            { name: "Video X-Ray Audit" },
          ]}
          className="mb-6"
        />
        <WatchBridgeClient key={rawVideoId || "empty"} initialVideoId={rawVideoId || ""} />
      </div>
    </div>
  );
}
