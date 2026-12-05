/**
 * IndexNow submitter for Bing, DuckDuckGo, Yandex, and AI search crawlers.
 *
 * Reads priority paths from src/lib/indexnow.ts and newest/updated URLs from the
 * built sitemap (.next/server/app/sitemap.xml.body) or live sitemap.xml, then
 * submits batches to https://api.indexnow.org/indexnow.
 *
 * Usage:
 *   node scripts/submit-indexnow.mjs              # newest + priority sitemap (batched)
 *   node scripts/submit-indexnow.mjs --priority   # money & research pages first
 *   node scripts/submit-indexnow.mjs --recent 14  # URLs modified within last 14 days + priority
 *   node scripts/submit-indexnow.mjs --limit 50   # cap URL count
 *   node scripts/submit-indexnow.mjs --dry-run    # preview URLs without sending POST
 *
 * After deploy: npm run seo:indexnow
 */

import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import http from "node:http";

const SITE_URL = "https://www.youtubetoolshub.com";
const API_KEY = "01d46652569c40eaa19149073834de57";
const KEY_LOCATION = `${SITE_URL}/${API_KEY}.txt`;
const SITEMAP_URL = `${SITE_URL}/sitemap.xml`;
const LOCAL_SITEMAP_PATH = path.resolve(".next", "server", "app", "sitemap.xml.body");
const LIB_INDEXNOW_PATH = path.resolve("src", "lib", "indexnow.ts");

const PRIORITY_PATHS = [
  "/",
  "/tools",
  "/blog",
  "/faq",
  "/about",
  // Money / commercial intent
  "/tools/youtube-earnings-calculator",
  "/tools/youtube-ads-cost-calculator",
  "/tools/youtube-adsense-fee-calculator",
  "/tools/youtube-sponsorship-calculator",
  "/tools/youtube-channel-valuation-calculator",
  "/tools/youtube-tax-deduction-calculator",
  "/tools/channel-outlier-scanner",
  "/tools/ab-packaging-studio",
  "/tools/thumbnail-critique",
  "/tools/hook-auditor",
  "/tools/youtube-title-ab-tester",
  "/tools/youtube-channel-id-finder",
  "/tools/youtube-playlist-length-calculator",
  "/tools/youtube-milestone-countdown-calculator",
  "/resources/youtube-cpm-rates",
  "/resources/youtube-monetization-guide",
  "/resources/youtube-algorithm-guide",
  "/resources/youtube-creator-statistics",
  "/resources/link-to-us",
  // High-volume acquisition tools
  "/tools/youtube-thumbnail-downloader",
  "/tools/youtube-subscribe-link-generator",
  "/tools/youtube-video-summary-generator",
  "/tools/youtube-outlier-calculator",
  "/tools/youtube-embed-code-generator",
  "/tools/youtube-title-generator",
  "/tools/youtube-tag-generator",
  "/tools/youtube-tag-extractor",
  "/tools/youtube-description-generator",
  "/tools/youtube-channel-audit",
  "/tools/youtube-ai-thumbnail-generator",
  "/tools/youtube-hashtag-generator",
  "/tools/youtube-video-ideas-generator",
  "/tools/youtube-content-calendar-generator",
  "/tools/youtube-channel-name-generator",
  "/tools/youtube-timestamp-generator",
  "/tools/youtube-transcript-downloader",
  "/blog/youtube-transcript-downloader-extract-subtitles-free",
  "/blog/youtube-channel-valuation-calculator-guide",
  "/blog/youtube-video-summary-generator-ai-free",
  "/tools/youtube-loudness-checker",
  "/tools/shorts-series-planner",
  "/tools/creator-partnership-boost-calculator",
  "/tools/creator-tax-calculator",
  "/alternatives",
  "/alternatives/1of10-free-alternative",
  "/alternatives/pikzels-free-alternative",
  "/alternatives/socialblade-alternative",
  "/alternatives/vidiq-tubebuddy-free-alternative",
  "/alternatives/viewstats-free-alternative",
  "/alternatives/nexlev-free-alternative",
  "/alternatives/spotter-studio-free-alternative",
  "/alternatives/morningfame-free-alternative",
  "/research/youtube-cpm-rpm-report-2026",
  "/tools/seo-tools",
  "/tools/thumbnail-tools",
  "/tools/analytics-tools",
  "/tools/channel-tools",
  "/tools/utility-tools",
  // Top indexable country calculators (Tier-1, Tier-2 & GSC-allowlisted EG/ID/ZA)
  "/tools/youtube-earnings-calculator/usa",
  "/tools/youtube-earnings-calculator/uk",
  "/tools/youtube-earnings-calculator/canada",
  "/tools/youtube-earnings-calculator/australia",
  "/tools/youtube-earnings-calculator/germany",
  "/tools/youtube-earnings-calculator/switzerland",
  "/tools/youtube-earnings-calculator/singapore",
  "/tools/youtube-earnings-calculator/uae",
  "/tools/youtube-earnings-calculator/qatar",
  "/tools/youtube-earnings-calculator/greece",
  "/tools/youtube-earnings-calculator/egypt",
  "/tools/youtube-earnings-calculator/indonesia",
  "/tools/youtube-earnings-calculator/south-africa",
  // Flagship guides (canonical URLs only — never retired/redirecting slugs)
  "/blog/youtube-tags-how-to-find-the-best-tags-2026",
  "/blog/youtube-thumbnail-size-2026",
  "/blog/how-to-download-youtube-thumbnail-2026",
  "/blog/youtube-description-template-2026",
  "/blog/youtube-channel-name-ideas-2026",
  "/blog/youtube-chapters-template-2026",
  "/blog/youtube-shorts-monetization-2026",
  "/blog/how-much-youtube-pays-per-1000-views-2026",
  "/blog/youtube-adsense-payment-schedule-2026",
  "/blog/youtube-media-kit-template-2026",
  "/blog/youtube-script-formula-retention",
  "/blog/get-1000-subscribers-youtube-fast-2026",
  "/blog/faceless-youtube-channel-2026",
  "/blog/youtube-hashtag-generator-best-tags-videos-2026",
  // Category hubs, glossary, alternatives, and Q4/finance guides
  "/blog/category/channel-growth",
  "/blog/category/monetization",
  "/blog/category/youtube-seo",
  "/blog/category/ai-tools",
  "/blog/category/thumbnails-design",
  "/blog/category/gear-equipment",
  "/blog/category/video-editing",
  "/blog/category/shorts",
  "/blog/category/creator-tools",
  "/resources/youtube-glossary",
  "/blog/vidiq-tubebuddy-alternatives-2026",
  "/blog/youtube-banner-size-2026",
  "/blog/youtube-q4-cpm-rpm-surge-2026-black-friday-data",
  "/blog/youtube-creator-business-bank-account-credit-cards-2026",
  "/blog/youtube-1099-nec-quarterly-estimated-taxes-2026-2027",
  "/blog/best-ai-video-dubbing-translator-tools-youtube-2026",
  "/blog/best-youtube-growth-outlier-tools-2026",
  "/blog/youtube-ads-cost-per-view-cpv-marketing-tools",
  "/blog/youtube-money-per-subscriber-2026",
  "/blog/best-video-editing-laptops-2026",
  "/blog/youtube-memberships-pricing-setup-guide",
  "/blog/youtube-super-thanks-earnings",
  "/blog/youtube-subscriber-milestones",
  "/blog/youtube-music-copyright-guide",
  "/blog/youtube-keyword-research-tools-2026",
  "/blog/youtube-shorts-ideas-2026",
  "/blog/youtube-banner-makers-2026",
  "/blog/author/jitu",
];

function loadLibPriorityPaths() {
  try {
    const src = fs.readFileSync(LIB_INDEXNOW_PATH, "utf8");
    const match = src.match(/INDEXNOW_PRIORITY_PATHS\s*=\s*\[([\s\S]*?)\]\s*as const/);
    if (!match) return [];
    return [...match[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
  } catch {
    return [];
  }
}

function parseArgs(argv) {
  const args = { priority: false, limit: 0, recentDays: 0, dryRun: false, live: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--priority") args.priority = true;
    else if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--live") args.live = true;
    else if (argv[i] === "--recent") {
      const next = argv[i + 1];
      if (next && /^\d+$/.test(next)) {
        args.recentDays = parseInt(argv[++i], 10);
      } else {
        args.recentDays = 14;
      }
    } else if (argv[i] === "--limit" && argv[i + 1]) {
      args.limit = parseInt(argv[++i], 10) || 0;
    }
  }
  return args;
}

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    lib
      .get(url, { headers: { "User-Agent": "YouTubeToolsHub-IndexNow/1.0" } }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          fetchUrl(res.headers.location).then(resolve).catch(reject);
          return;
        }
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode && res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode} for ${url}`));
            return;
          }
          resolve(data);
        });
      })
      .on("error", reject);
  });
}

function submitBatch(urls) {
  const payload = JSON.stringify({
    host: "www.youtubetoolshub.com",
    key: API_KEY,
    keyLocation: KEY_LOCATION,
    urlList: urls,
  });

  const options = {
    hostname: "api.indexnow.org",
    path: "/indexnow",
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(payload),
      "User-Agent": "YouTubeToolsHub-IndexNow/1.0",
    },
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () =>
        resolve({ statusCode: res.statusCode, body: body || "(empty)" }),
      );
    });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

function extractEntries(xml) {
  const byUrl = new Map();
  const blockRe = /<url>\s*([\s\S]*?)\s*<\/url>/gi;
  let match;
  while ((match = blockRe.exec(xml)) !== null) {
    const loc = match[1].match(/<loc>\s*([^<\s]+)\s*<\/loc>/i)?.[1]?.trim();
    const lastmodRaw = match[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/i)?.[1]?.trim();
    if (!loc) continue;
    const lastmodMs = lastmodRaw ? new Date(lastmodRaw).getTime() : 0;
    byUrl.set(loc, Number.isNaN(lastmodMs) ? 0 : lastmodMs);
  }
  if (byUrl.size === 0) {
    const locRe = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
    while ((match = locRe.exec(xml)) !== null) {
      byUrl.set(match[1].trim(), 0);
    }
  }
  return byUrl;
}

function prioritize(urls, libPriorityPaths, lastmodMap = new Map()) {
  const combinedPriority = new Set([
    ...PRIORITY_PATHS,
    ...libPriorityPaths,
  ].map((p) => `${SITE_URL}${p === "/" ? "" : p}`));

  const scored = urls.map((url) => {
    const bare = url.replace(/\/$/, "") || SITE_URL;
    let score = 0;
    if (combinedPriority.has(url) || combinedPriority.has(bare)) score += 100;
    if (url.includes("/tools/youtube-")) score += 20;
    if (url.includes("/blog/")) score += 10;
    if (url.includes("/resources/")) score += 15;
    if (url.includes("/methodology")) score += 30;
    if (url.includes("/alternatives/")) score += 25;
    if (/\/tools\/[^/]+\/[^/]+$/.test(url) && !url.includes("earnings-calculator")) {
      score -= 5;
    }
    const ts = lastmodMap.get(url) ?? 0;
    return { url, score, ts };
  });
  scored.sort((a, b) => (b.ts - a.ts) || (b.score - a.score));
  return scored.map((s) => s.url);
}

async function main() {
  const args = parseArgs(process.argv);
  const libPriorityPaths = loadLibPriorityPaths();
  const mergedPriorityPaths = [...new Set([...libPriorityPaths, ...PRIORITY_PATHS])];

  console.log("IndexNow submitter");
  console.log(`  site: ${SITE_URL}`);
  console.log(`  endpoint: https://api.indexnow.org/indexnow`);
  console.log(
    `  mode: ${args.priority ? "priority-first" : args.recentDays > 0 ? `recent (${args.recentDays}d)` : "newest + full sitemap"}${args.dryRun ? " [dry-run]" : ""}`,
  );

  let urls = [];
  let lastmodMap = new Map();

  if (args.priority) {
    urls = mergedPriorityPaths.map((p) =>
      p === "/" ? SITE_URL : `${SITE_URL}${p}`,
    );
    console.log(`Priority list from src/lib/indexnow.ts: ${urls.length} URLs`);
  } else if (!args.live && fs.existsSync(LOCAL_SITEMAP_PATH)) {
    console.log(`Reading local build sitemap: ${LOCAL_SITEMAP_PATH}`);
    const xml = fs.readFileSync(LOCAL_SITEMAP_PATH, "utf8");
    lastmodMap = extractEntries(xml);
    urls = [...lastmodMap.keys()];
    console.log(`Found ${urls.length} URLs in built sitemap`);
  } else {
    console.log(`Fetching live sitemap: ${SITEMAP_URL}`);
    try {
      const xml = await fetchUrl(SITEMAP_URL);
      lastmodMap = extractEntries(xml);
      urls = [...lastmodMap.keys()];
      console.log(`Found ${urls.length} URLs in live sitemap`);
    } catch (err) {
      console.error("Sitemap fetch failed:", err.message);
      console.log("Falling back to src/lib/indexnow.ts priority URL list...");
      urls = mergedPriorityPaths.map((p) =>
        p === "/" ? SITE_URL : `${SITE_URL}${p}`,
      );
    }
  }

  if (args.recentDays > 0 && lastmodMap.size > 0) {
    const maxTs = Math.max(...lastmodMap.values(), Date.now());
    const cutoff = maxTs - args.recentDays * 24 * 60 * 60 * 1000;
    urls = urls.filter((u) => (lastmodMap.get(u) ?? 0) >= cutoff);
    console.log(`Filtered to ${urls.length} URLs updated within ${args.recentDays} days`);
  }

  // Always ensure curated URLs from src/lib/indexnow.ts are included
  for (const p of mergedPriorityPaths) {
    const u = p === "/" ? SITE_URL : `${SITE_URL}${p}`;
    if (!urls.includes(u)) urls.unshift(u);
  }

  urls = prioritize([...new Set(urls)], libPriorityPaths, lastmodMap);

  if (args.limit > 0) {
    urls = urls.slice(0, args.limit);
    console.log(`Limited to first ${urls.length} URLs`);
  }

  if (urls.length === 0) {
    console.error("No URLs to submit.");
    process.exit(1);
  }

  if (args.dryRun) {
    console.log(`Dry-run complete: ${urls.length} URLs ready for POST to https://api.indexnow.org/indexnow.`);
    console.log("Top 10 URLs:", urls.slice(0, 10));
    return;
  }

  const batchSize = 1000;
  let ok = 0;
  let fail = 0;

  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    const n = Math.floor(i / batchSize) + 1;
    console.log(`Submitting batch ${n} (${batch.length} URLs)...`);
    console.log(`  first: ${batch[0]}`);
    try {
      const result = await submitBatch(batch);
      console.log(`  status: ${result.statusCode} ${result.body}`);
      // IndexNow: 200/202 success
      if (result.statusCode === 200 || result.statusCode === 202) ok++;
      else fail++;
    } catch (err) {
      console.error(`  error: ${err.message}`);
      fail++;
    }
    // polite pause between batches
    if (i + batchSize < urls.length) {
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  console.log(`Done. Batches ok=${ok} fail=${fail}. Total URLs=${urls.length}`);
  if (fail > 0) process.exitCode = 1;
}

main();
