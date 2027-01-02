import { Metadata } from "next";
import Breadcrumb from "@/components/ui/Breadcrumb";
import WatchBridgeClient from "@/components/watch/WatchBridgeClient";
import { siteConfig } from "@/config/site";
import { getGlobalAlternates, noIndexRobots } from "@/lib/seo";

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
      "Inspect any YouTube video's SEO score, hidden tags, timed captions, RPM estimate, and top viewer questions mined from comments—free in browser.",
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
        "Audit any YouTube video's packaging score, backend tags, captions, and viewer questions in one click without login.",
      url: `${siteConfig.url}/watch`,
      type: "website",
    },
  };
}

export default async function WatchPage({ searchParams }: WatchPageProps) {
  const resolved = await searchParams;
  const rawVideoId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;

  return (
    <div className="min-h-screen py-10 sm:py-14 relative overflow-hidden bg-slate-50">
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
