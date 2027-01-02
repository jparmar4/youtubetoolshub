import { siteConfig } from "@/config/site";

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export const INDEXNOW_PRIORITY_PATHS = [
  "/",
  "/tools",
  "/watch",
  "/blog",
  "/faq",
  "/about",
  "/methodology",
  "/pricing",
  // Core High-CPC Finance & Creator Calculators
  "/tools/youtube-earnings-calculator",
  "/tools/youtube-sponsorship-calculator",
  "/tools/youtube-channel-valuation-calculator",
  "/tools/youtube-llc-vs-s-corp-tax-savings-calculator",
  "/tools/youtube-tax-deduction-calculator",
  "/tools/youtube-shorts-vs-long-form-calculator",
  "/tools/youtube-ads-cost-calculator",
  "/tools/youtube-adsense-fee-calculator",
  "/tools/creator-partnership-boost-calculator",
  "/tools/creator-tax-calculator",
  // Research & E-E-A-T Hubs
  "/research/youtube-cpm-rpm-report-2026",
  "/resources/youtube-cpm-rates",
  "/resources/youtube-monetization-guide",
  "/resources/youtube-algorithm-guide",
  "/resources/youtube-creator-statistics",
  "/resources/link-to-us",
  // Late-2026 -> 2027 Google Discover Editorial Pillars
  "/blog/youtube-algorithm-explained-2027",
  "/blog/youtube-niche-finder-b2b-profitability-guide",
  "/blog/youtube-january-2027-cpm-drop-recovery-data",
  "/blog/youtube-monetization-2027-changes-rpm-guide",
  "/blog/youtube-comment-picker-giveaway-community-polls",
  "/blog/youtube-rpm-cpm-benchmarks-study-2026",
  // Wave-1 & Wave-2 Multilingual Hubs (ES, PT, DE, FR, HI Flagship Pages)
  "/es",
  "/pt",
  "/de",
  "/fr",
  "/hi",
  "/es/tools/youtube-earnings-calculator",
  "/pt/tools/youtube-earnings-calculator",
  "/de/tools/youtube-earnings-calculator",
  "/fr/tools/youtube-earnings-calculator",
  "/hi/tools/youtube-earnings-calculator",
  "/es/resources/youtube-cpm-rates",
  "/pt/resources/youtube-cpm-rates",
  "/de/resources/youtube-cpm-rates",
  "/fr/resources/youtube-cpm-rates",
  "/hi/resources/youtube-cpm-rates",
] as const;

interface IndexNowParams {
    urls: string[];
}

/** Returns canonical priority URLs from src/lib/indexnow.ts */
export function getIndexNowPriorityUrls(): string[] {
    const baseUrl = siteConfig.seo.indexNow.url.replace(/\/$/, "");
    return INDEXNOW_PRIORITY_PATHS.map((path) =>
        path === "/" ? baseUrl : `${baseUrl}${path}`,
    );
}

/**
 * Submit URLs to IndexNow (Bing, Yandex, DuckDuckGo, AI search engines)
 * @see https://www.indexnow.org/documentation
 */
export async function submitToIndexNow({ urls }: IndexNowParams): Promise<{ success: boolean; message: string }> {
    const { key, url: host } = siteConfig.seo.indexNow;

    if (!key) {
        console.warn("IndexNow key not configured");
        return { success: false, message: "IndexNow key not configured" };
    }

    try {
        const response = await fetch(INDEXNOW_ENDPOINT, {
            method: "POST",
            headers: {
                "Content-Type": "application/json; charset=utf-8",
            },
            body: JSON.stringify({
                host: host.replace(/^https?:\/\//, ""), // Host should not include protocol
                key,
                keyLocation: `${host}/${key}.txt`,
                urlList: urls,
            }),
        });

        if (response.status === 200 || response.status === 202) {
            return { success: true, message: "Successfully submitted to IndexNow" };
        } else {
            const errorText = await response.text();
            return { success: false, message: `Failed to submit: ${response.status} ${errorText}` };
        }
    } catch (error) {
        console.error("IndexNow submission error:", error);
        return { success: false, message: "Internal error during IndexNow submission" };
    }
}
