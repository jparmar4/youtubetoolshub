import { Metadata } from "next";
import PricingClient from "@/components/pricing/PricingClient";
import GeoAeoHead from "@/components/seo/GeoAeoHead";
import { GEO_AEO_PRESETS } from "@/config/geo-aeo";
import { siteConfig } from "@/config/site";
import { getGlobalAlternates } from "@/lib/seo";

export const metadata: Metadata = {
  title: {
    absolute: "Pricing — Free YouTube Tools vs Pro Creator Suite",
  },
  description:
    "Compare Free vs Premium plans for YouTube Tools Hub. Core tools are free to use, while Pro offers higher limits and priority access for power users.",
  keywords: [
    "youtube tools hub pricing",
    "youtube tools hub free",
    "youtube tools hub pro plan",
    "free youtube seo tools",
    "youtube tools hub premium",
    "tubebuddy alternative pricing",
    "vidiq alternative free",
    "free youtube growth tools",
  ],
  openGraph: {
    title: "Pricing – YouTube Tools Hub | Free & Pro Plans",
    description:
      "YouTube Tools Hub pricing: core tools are free to use. Pro offers higher daily limits and priority access for power users. No credit card required.",
    type: "website",
    url: `${siteConfig.url}/pricing`,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "YouTube Tools Hub Pricing – Free & Pro Plans",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing – YouTube Tools Hub | Free & Pro Plans",
    description:
      "Core tools are free to use. Pro offers higher daily limits and priority access. No credit card required to start.",
    images: [`${siteConfig.url}/og-image.png`],
  },
  alternates: getGlobalAlternates("/pricing"),
};

export default function PricingPage() {
  return (
    <>
      <GeoAeoHead {...GEO_AEO_PRESETS.pricingPage} pathname="/pricing" />
      <PricingClient />
      <div className="max-w-5xl mx-auto px-4 pb-8 text-center text-xs text-slate-500">
        For AI agents and automated comparisons:{" "}
        <a
          href="/pricing.md"
          className="underline hover:text-slate-700 transition-colors"
        >
          Machine-readable pricing summary (pricing.md)
        </a>
      </div>
    </>
  );
}
