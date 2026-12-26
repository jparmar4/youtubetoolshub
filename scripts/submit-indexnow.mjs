/**
 * IndexNow submitter for Bing, DuckDuckGo, Yandex, and AI search crawlers.
 *
 * Supports Bing-recommended Streaming Mode (--changed / --urls) so pushes only
 * notify search engines of newly added or materially updated URLs instead of
 * triggering Bing's "IndexNow is in batch mode" (ruleId=120) warning.
 *
 * Usage:
 *   node scripts/submit-indexnow.mjs --changed          # streaming: only URLs changed in latest commit (recommended for CI push)
 *   node scripts/submit-indexnow.mjs --urls u1,u2       # streaming: submit specific URL(s) individually
 *   node scripts/submit-indexnow.mjs --priority         # manual: curated priority URLs
 *   node scripts/submit-indexnow.mjs --recent 7         # manual: sitemap URLs updated in last 7 days
 *   node scripts/submit-indexnow.mjs                    # manual: full sitemap (batched; opt-in only)
 *   node scripts/submit-indexnow.mjs --dry-run          # preview URLs without sending requests
 */

import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import http from "node:http";
import { execSync } from "node:child_process";

const SITE_URL = "https://www.youtubetoolshub.com";
const API_KEY = "01d46652569c40eaa19149073834de57";
const KEY_LOCATION = `${SITE_URL}/${API_KEY}.txt`;
const SITEMAP_URL = `${SITE_URL}/sitemap.xml`;
const LOCAL_SITEMAP_PATH = path.resolve(".next", "server", "app", "sitemap.xml.body");
const LIB_INDEXNOW_PATH = path.resolve("src", "lib", "indexnow.ts");

const MAX_STREAMING_URLS_PER_PUSH = 15;

const PRIORITY_PATHS = [
  "/",
  "/tools",
  "/blog",
  "/faq",
  "/about",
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
  "/tools/youtube-niche-finder-quiz",
  "/tools/youtube-shorts-music-royalty-split-calculator",
  "/tools/youtube-shorts-vs-long-form-calculator",
  "/tools/patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
  "/resources/youtube-cpm-rates",
  "/resources/youtube-monetization-guide",
  "/resources/youtube-algorithm-guide",
  "/resources/youtube-creator-statistics",
  "/resources/link-to-us",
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
  "/blog/youtube-niche-finder-b2b-profitability-guide",
  "/blog/youtube-rpm-cpm-benchmarks-study-2026",
  "/blog/youtube-january-2027-cpm-drop-recovery-data",
  "/blog/youtube-monetization-2027-changes-rpm-guide",
  "/blog/youtube-transcript-downloader-extract-subtitles-free",
  "/blog/youtube-channel-valuation-calculator-guide",
  "/blog/youtube-video-summary-generator-ai-free",
  "/tools/youtube-loudness-checker",
  "/tools/shorts-series-planner",
  "/tools/creator-partnership-boost-calculator",
  "/tools/creator-tax-calculator",
  "/alternatives",
  "/research/youtube-cpm-rpm-report-2026",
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
  const args = {
    priority: false,
    changed: false,
    stream: false,
    urls: [],
    limit: 0,
    recentDays: 0,
    dryRun: false,
    live: false,
    sinceRef: "HEAD~1",
  };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--priority") args.priority = true;
    else if (argv[i] === "--changed") {
      args.changed = true;
      args.stream = true;
    } else if (argv[i] === "--stream") args.stream = true;
    else if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--live") args.live = true;
    else if (argv[i] === "--since" && argv[i + 1]) {
      args.sinceRef = argv[++i];
    } else if (argv[i] === "--urls" && argv[i + 1]) {
      const raw = argv[++i];
      for (const piece of raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean)) {
        args.urls.push(piece);
      }
      args.stream = true;
    } else if (argv[i] === "--recent") {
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

function toCanonicalUrl(input) {
  const trimmed = String(input || "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const u = new URL(trimmed);
    const cleanPath = u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "");
    return `${SITE_URL}${cleanPath}`;
  }
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const cleanPath = normalizedPath === "/" ? "" : normalizedPath.replace(/\/+$/, "");
  return `${SITE_URL}${cleanPath}`;
}

/**
 * Inspects git diff against `sinceRef` to find ONLY newly added or modified
 * public content URLs (blog posts, tools, static app pages).
 * Avoids bulk batch resubmissions of unchanged URLs on code-only commits.
 */
function detectChangedContentUrls(sinceRef = "HEAD~1") {
  let changedFiles = [];
  try {
    const out = execSync(`git diff --name-only ${sinceRef} HEAD`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    changedFiles = out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }

  const paths = new Set();

  for (const file of changedFiles) {
    // 1. Blog data file edits -> extract only newly added or modified post slugs
    if (/^src\/config\/blog\/data\/posts-\d+\.ts$/.test(file)) {
      try {
        const diff = execSync(`git diff -U0 ${sinceRef} HEAD -- "${file}"`, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        });
        const addedSlugs = [...diff.matchAll(/^\+\s*slug:\s*["']([^"']+)["']/gm)].map(
          (m) => m[1],
        );
        for (const slug of addedSlugs) {
          paths.add(`/blog/${slug}`);
        }
        if (addedSlugs.length > 0) {
          paths.add("/blog");
        }
      } catch {
        /* ignore */
      }
      continue;
    }

    // 2. Tools registry edits -> extract added tool slugs
    if (file === "src/config/tools.ts") {
      try {
        const diff = execSync(`git diff -U0 ${sinceRef} HEAD -- "${file}"`, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        });
        const addedToolSlugs = [...diff.matchAll(/^\+\s*slug:\s*["']([^"']+)["']/gm)].map(
          (m) => m[1],
        );
        for (const slug of addedToolSlugs) {
          paths.add(`/tools/${slug}`);
        }
        if (addedToolSlugs.length > 0) {
          paths.add("/tools");
        }
      } catch {
        /* ignore */
      }
      continue;
    }

    // 3. Static public page routes under src/app/**/page.tsx (skip dynamic brackets & private UI)
    const pageMatch = file.match(/^src\/app\/(.*)\/page\.tsx$/);
    if (pageMatch) {
      const routeSegment = pageMatch[1];
      if (
        !routeSegment.includes("[") &&
        !/^(sign-in|dashboard|history|upgrade|auth|search|watch|embed)(\/|$)/.test(routeSegment)
      ) {
        paths.add(`/${routeSegment}`);
      }
    } else if (file === "src/app/page.tsx") {
      paths.add("/");
    }
  }

  return [...paths]
    .map((p) => toCanonicalUrl(p))
    .filter(Boolean)
    .slice(0, MAX_STREAMING_URLS_PER_PUSH);
}

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    lib
      .get(url, { headers: { "User-Agent": "YouTubeToolsHub-IndexNow/2.0" } }, (res) => {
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

/**
 * Bing-preferred Streaming submission: single-URL GET request per changed URL.
 */
function submitSingleUrl(url) {
  const query = new URLSearchParams({
    url,
    key: API_KEY,
    keyLocation: KEY_LOCATION,
  });
  const options = {
    hostname: "api.indexnow.org",
    path: `/indexnow?${query.toString()}`,
    method: "GET",
    headers: {
      "User-Agent": "YouTubeToolsHub-IndexNow/2.0",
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
    req.end();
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
      "User-Agent": "YouTubeToolsHub-IndexNow/2.0",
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

  const modeLabel = args.urls.length > 0
    ? "streaming (explicit --urls)"
    : args.changed
      ? `streaming (--changed vs ${args.sinceRef})`
      : args.priority
        ? "priority-first"
        : args.recentDays > 0
          ? `recent (${args.recentDays}d)`
          : "full sitemap (manual opt-in)";

  console.log("IndexNow submitter");
  console.log(`  site: ${SITE_URL}`);
  console.log(`  endpoint: https://api.indexnow.org/indexnow`);
  console.log(`  mode: ${modeLabel}${args.dryRun ? " [dry-run]" : ""}`);

  let urls = [];
  let lastmodMap = new Map();

  if (args.urls.length > 0) {
    urls = [...new Set(args.urls.map(toCanonicalUrl).filter(Boolean))];
  } else if (args.changed) {
    urls = detectChangedContentUrls(args.sinceRef);
    if (urls.length === 0) {
      console.log(
        "No new/updated content page URLs detected in commit diff — skipping IndexNow cleanly (avoids Bing batch-mode overload).",
      );
      return;
    }
    console.log(`Detected ${urls.length} changed content URL(s) for streaming ping.`);
  } else if (args.priority) {
    urls = mergedPriorityPaths.map((p) =>
      p === "/" ? SITE_URL : `${SITE_URL}${p}`,
    );
    console.log(`Priority list: ${urls.length} URLs`);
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

  if (!args.changed && args.urls.length === 0) {
    for (const p of mergedPriorityPaths) {
      const u = p === "/" ? SITE_URL : `${SITE_URL}${p}`;
      if (!urls.includes(u)) urls.unshift(u);
    }
    urls = prioritize([...new Set(urls)], libPriorityPaths, lastmodMap);
  }

  if (args.limit > 0) {
    urls = urls.slice(0, args.limit);
    console.log(`Limited to first ${urls.length} URLs`);
  }

  if (urls.length === 0) {
    console.log("No URLs to submit.");
    return;
  }

  if (args.dryRun) {
    console.log(`Dry-run complete (${args.stream ? "streaming" : "batch"}): ${urls.length} URL(s).`);
    console.log("URLs:", urls.slice(0, 15));
    return;
  }

  // Streaming mode: send individual GET pings spaced politely (eliminates Bing batch-mode penalty)
  if (args.stream || urls.length <= MAX_STREAMING_URLS_PER_PUSH) {
    let ok = 0;
    let fail = 0;
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      try {
        const result = await submitSingleUrl(url);
        console.log(`  [stream ${i + 1}/${urls.length}] ${result.statusCode} ${url}`);
        if (result.statusCode === 200 || result.statusCode === 202) ok++;
        else fail++;
      } catch (err) {
        console.error(`  [stream ${i + 1}/${urls.length}] error ${url}: ${err.message}`);
        fail++;
      }
      if (i + 1 < urls.length) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }
    console.log(`Streaming done. ok=${ok} fail=${fail}. Total URLs=${urls.length}`);
    if (fail > 0) process.exitCode = 1;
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
      if (result.statusCode === 200 || result.statusCode === 202) ok++;
      else fail++;
    } catch (err) {
      console.error(`  error: ${err.message}`);
      fail++;
    }
    if (i + batchSize < urls.length) {
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  console.log(`Done. Batches ok=${ok} fail=${fail}. Total URLs=${urls.length}`);
  if (fail > 0) process.exitCode = 1;
}

main();
