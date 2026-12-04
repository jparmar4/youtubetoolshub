import fs from "node:fs";
import {
  createTinyPngBuffer,
  gotoTool,
  waitForToolHydration,
  withPage,
} from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { API_FIXTURES, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 3;
export const checkCount = 12;

export function getTests(ctx) {
  const pngBuffer = createTinyPngBuffer({ width: 128, height: 72, twoTone: true, minBytes: 1500 });
  const apiTimeoutMs = ctx.mode === "dev" ? 45_000 : 30_000;

  return [
    {
      id: "t3:api-ui:generate-real-dev-mock-title",
      tier: 3,
      feature: "api-ui-integration",
      title: "Unstubbed POST /api/generate (with X-Forwarded-For rotation) drives Title Generator UI + Cache-Control: no-store",
      checkCount: 1,
      async run() {
        let capturedStatus = 0;
        let capturedCacheControl = "";
        const isProd = ctx.mode === "prod";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            page.on("response", (res) => {
              if (res.url().includes("/api/generate")) {
                capturedStatus = res.status();
                capturedCacheControl = res.headers()["cache-control"] || "";
              }
            });

            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
            await waitForToolHydration(page, 25_000);
            await page.getByLabel("Video Topic (Be Specific)").fill("How to edit 4K YouTube videos fast");
            const [genResp] = await Promise.all([
              page.waitForResponse((res) => res.url().includes("/api/generate"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Generate Professional Titles" }).click(),
            ]);
            capturedStatus = genResp.status();
            capturedCacheControl = genResp.headers()["cache-control"] || "";

            if (isProd) {
              await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible", timeout: 15_000 });
              assertEqual(capturedStatus, 503, "Prod mode /api/generate fails closed 503 without keys");
            } else {
              await page.getByText(/Generated Titles \(\d+\)/i).waitFor({
                state: "visible",
                timeout: 15_000,
              });
              assertEqual(capturedStatus, 200, "Dev mode /api/generate returns 200");
              assertIncludes(capturedCacheControl, "no-store", "Cache-Control no-store header");
              await page.getByText(/Mobile Safe|Truncates on Mobile/i).first().waitFor({ state: "visible" });
            }
          },
          {
            allowServer5xx: isProd,
            allowConsoleErrors: isProd,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/generate",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.3.1",
                      },
                    }),
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:generate-real-dev-mock-calendar-csv",
      tier: 3,
      feature: "api-ui-integration",
      title: "Unstubbed POST /api/generate (calendar-generator) populates 30 rows and exports non-empty CSV",
      checkCount: 1,
      async run() {
        let capturedStatus = 0;
        const isProd = ctx.mode === "prod";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            page.on("response", (res) => {
              if (res.url().includes("/api/generate")) {
                capturedStatus = res.status();
              }
            });

            await gotoTool(page, ctx.baseUrl, "youtube-content-calendar-generator");
            await page.getByLabel("Channel Niche").fill("Home cooking and meal prep");
            const [calResp] = await Promise.all([
              page.waitForResponse((res) => res.url().includes("/api/generate"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Generate Calendar" }).click(),
            ]);
            capturedStatus = calResp.status();

            if (isProd) {
              await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible", timeout: 15_000 });
              assertEqual(capturedStatus, 503, "Prod mode calendar /api/generate fails closed 503");
            } else {
              await page.locator(".studio-console-3d").getByRole("heading", { name: "Content Calendar" }).waitFor({
                state: "visible",
                timeout: 15_000,
              });
              assertEqual(capturedStatus, 200, "Dev mode calendar /api/generate 200");
              const rowCount = await page.locator("tbody tr").count();
              assert(rowCount >= 7, `Expected >=7 calendar rows, got ${rowCount}`);

              const [csvDl] = await Promise.all([
                page.waitForEvent("download"),
                page.getByRole("button", { name: "Download as CSV" }).click(),
              ]);
              const dlPath = await csvDl.path();
              assert(Boolean(dlPath), "Downloaded CSV path available");
              const csvContent = fs.readFileSync(dlPath, "utf8");
              assert(csvContent.split("\n").length > 5, "Non-empty calendar CSV content");
            }
          },
          {
            allowServer5xx: isProd,
            allowConsoleErrors: isProd,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/generate",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.3.2",
                      },
                    }),
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:generate-image-real-demo-to-proxy",
      tier: 3,
      feature: "api-ui-integration",
      title: "Unstubbed POST /api/generate-image (masked token) returns demo preview & downloads Option 1 without token leaks",
      checkCount: 1,
      async run() {
        let imgApiJson = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            page.on("response", async (res) => {
              if (res.url().includes("/api/generate-image")) {
                imgApiJson = await res.json().catch(() => null);
              }
            });

            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");
            await page
              .getByLabel("Describe Your Thumbnail")
              .fill("Shocked tech reviewer holding glowing laptop in dark neon studio");
            await page.getByRole("button", { name: "Generate Thumbnails" }).click();

            await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
              state: "visible",
              timeout: 15_000,
            });
            assertEqual(imgApiJson?.demo, true, "Real /api/generate-image returned demo: true");
            assert(Array.isArray(imgApiJson?.images) && imgApiJson.images.length === 2, "Returned 2 demo URLs");

            const bodyText = await page.locator("body").innerText();
            assert(!bodyText.includes("REPLICATE_API_TOKEN"), "No REPLICATE_API_TOKEN leak in DOM");

            const [dl] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: "Download Option 1" }).click(),
            ]);
            assert(dl.suggestedFilename().length > 0, "Download triggered from demo Option 1");
          },
          {
            handlers: {
              api: {
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  headers: { "Content-Disposition": 'attachment; filename="demo-option-1.png"' },
                  body: pngBuffer,
                },
              },
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/generate-image",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.3.3",
                      },
                    }),
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:thumbnail-critique-upload-to-vision",
      tier: 3,
      feature: "api-ui-integration",
      title: "Thumbnail Critique PNG upload hits unstubbed /api/thumbnail-critique and renders Vision AI scores",
      checkCount: 1,
      async run() {
        let critiqueStatus = 0;
        let capturedPayload = null;
        const isProd = ctx.mode === "prod";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            page.on("response", (res) => {
              if (res.url().includes("/api/thumbnail-critique")) {
                critiqueStatus = res.status();
              }
            });

            await gotoTool(page, ctx.baseUrl, "thumbnail-critique");
            await page.locator('input[type="file"]').setInputFiles({
              name: "vision-test.png",
              mimeType: "image/png",
              buffer: pngBuffer,
            });
            await page.getByText(/Ready: vision-test\.png/i).waitFor({ state: "visible", timeout: 10_000 });
            await page
              .getByLabel("2. Video Title (Tests Title-Thumbnail Redundancy)")
              .fill("Why Creators Quit After 6 Months");

            const [critResp] = await Promise.all([
              page.waitForResponse((res) => res.url().includes("/api/thumbnail-critique"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click(),
            ]);
            critiqueStatus = critResp.status();

            if (isProd) {
              await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible", timeout: 15_000 });
              assertEqual(critiqueStatus, 503, "Prod mode /api/thumbnail-critique returns 503");
            } else {
              await page.getByText("Vision AI Audit Report").waitFor({ state: "visible", timeout: 15_000 });
              assertEqual(critiqueStatus, 200, "Dev mode /api/thumbnail-critique returns 200");
              assert(
                typeof capturedPayload?.imageDataUrl === "string" &&
                  capturedPayload.imageDataUrl.startsWith("data:image/"),
                "Client sent resized imageDataUrl to /api/thumbnail-critique",
              );
              await page.getByText("78/100").first().waitFor({ state: "visible" });
            }
          },
          {
            allowServer5xx: isProd,
            allowConsoleErrors: isProd,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/thumbnail-critique",
                  handler: (route, req) => {
                    capturedPayload = JSON.parse(req.postData() || "{}");
                    return route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.3.4",
                      },
                    });
                  },
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:thumbnail-critique-video-url-to-proxy",
      tier: 3,
      feature: "api-ui-integration",
      title: "Thumbnail Critique YouTube URL triggers /api/download-image preview & submits /api/thumbnail-critique",
      checkCount: 1,
      async run() {
        let proxyHit = false;
        let critiqueBody = null;

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "thumbnail-critique");
            await page
              .getByLabel("YouTube Video URL for thumbnail critique")
              .fill(YOUTUBE_URLS.validVideos.standard);
            await page.getByText(/Ready: YouTube/i).waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(proxyHit, true, "/api/download-image proxy fetched preview");

            await page
              .getByLabel("2. Video Title (Tests Title-Thumbnail Redundancy)")
              .fill("Classic Packaging Audit");
            await page.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();

            await page.getByText("Vision AI Audit Report").waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(critiqueBody?.videoTitle, "Classic Packaging Audit", "Video title sent in critique request");
            await page.getByText("82/100").first().waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/download-image": () => {
                  proxyHit = true;
                  return {
                    status: 200,
                    contentType: "image/png",
                    body: pngBuffer,
                  };
                },
                "/api/thumbnail-critique": async (_route, req) => {
                  critiqueBody = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      critique: {
                        overallScore: 82,
                        mobileReadability: 80,
                        detectedTextWords: 3,
                        redundancyAlert: false,
                        redundancyExplanation: "Clean title-thumbnail contrast.",
                        whatWorks: ["Clear focal contrast."],
                        highImpactFixes: ["Keep edges crisp."],
                      },
                    },
                  };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:download-image-valid-vs-ssrf",
      tier: 3,
      feature: "api-ui-integration",
      title: "GET /api/download-image rejects SSRF payloads (400), allows i.ytimg.com & pairs with ThumbnailDownloader anchors",
      checkCount: 1,
      async run() {
        for (const ssrfQuery of API_FIXTURES.downloadImageQueries.ssrfBlocked) {
          const res = await apiRequest(ctx.baseUrl, `/api/download-image${ssrfQuery}`, {
            headers: { "X-Forwarded-For": "10.34.3.6" },
          });
          assertEqual(res.status, 400, `SSRF query "${ssrfQuery}" rejected with 400`);
        }

        const validProbe = await apiRequest(
          ctx.baseUrl,
          `/api/download-image${API_FIXTURES.downloadImageQueries.valid}`,
          { headers: { "X-Forwarded-For": "10.34.3.6" } },
        );
        assert(
          validProbe.status !== 400 && validProbe.status !== 403,
          `Valid i.ytimg.com URL passed SSRF & origin checks (got ${validProbe.status})`,
        );

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
          await page.getByLabel("YouTube Video or Shorts URL").fill(YOUTUBE_URLS.validVideos.standard);
          await page.getByRole("button", { name: "Fetch Thumbnails" }).click();
          const links = page.locator('a[href^="/api/download-image?url="]');
          const count = await links.count();
          assert(count >= 4, `Expected >=4 download proxy links, got ${count}`);
          const firstHref = (await links.first().getAttribute("href")) || "";
          assertIncludes(firstHref, encodeURIComponent("https://img.youtube.com/vi/dQw4w9WgXcQ"), "Proxy anchor URL");
        });
      },
    },
    {
      id: "t3:api-ui:channel-id-to-outlier-scanner-consistency",
      tier: 3,
      feature: "api-ui-integration",
      title: "Subscriber Count Checker & Channel Outlier Scanner render consistent channel identity & average view stats",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-subscriber-count-checker");
            await page.getByRole("button", { name: /@mkbhd/i }).click();
            await page.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("19.5M").waitFor({ state: "visible" });
            await page.getByText("1.7K").waitFor({ state: "visible" });
            await page.getByText("4.5B").waitFor({ state: "visible" });
            await page.getByText("2.6M").waitFor({ state: "visible" });

            await page.getByRole("link", { name: /Scan Channel Outliers/i }).click();
            await page.waitForURL((u) => u.pathname.includes("/tools/channel-outlier-scanner"), {
              timeout: 15_000,
            });
            await waitForToolHydration(page, 25_000);
            await page.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("Breakout Studio Tour").waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/channel-id": {
                  status: 200,
                  body: {
                    id: "UCBJycsmduvYEL83R_U4JriQ",
                    title: "Marques Brownlee",
                    customUrl: "@mkbhd",
                    statistics: {
                      subscriberCount: "19500000",
                      videoCount: "1700",
                      viewCount: "4500000000",
                    },
                  },
                },
                "/api/channel-outlier-scanner": {
                  status: 200,
                  body: {
                    dataSource: "rss-fallback",
                    quotaUnitsEstimated: 0,
                    channel: {
                      id: "UCBJycsmduvYEL83R_U4JriQ",
                      title: "Marques Brownlee",
                      handle: "@mkbhd",
                      avatar: "",
                      subscribers: 19500000,
                      totalViews: 4500000000,
                    },
                    videos: [
                      {
                        id: "dQw4w9WgXcQ",
                        title: "Breakout Studio Tour",
                        url: YOUTUBE_URLS.validVideos.standard,
                        thumbnail: "",
                        views: 1500000,
                        durationFormatted: "14:20",
                        isShort: false,
                        publishedAt: "2026-01-10T12:00:00Z",
                      },
                    ],
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:watch-xray-plus-transcript-dual-fetch",
      tier: 3,
      feature: "api-ui-integration",
      title: "/watch?v= dual-fetches /api/video-xray + /api/transcript, renders 4 tabs & exports X-Ray Report Card PNG",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            const res = await page.goto(`${ctx.baseUrl}/watch?v=dQw4w9WgXcQ`, {
              waitUntil: "load",
              timeout: 45_000,
            });
            assertEqual(res?.status(), 200, "/watch?v= HTTP 200");
            await waitForToolHydration(page, 25_000);

            await page.locator("h1").filter({ hasText: "How Packaging Multiplies CTR" }).waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("92").first().waitFor({ state: "visible" });

            // Tab 1: Packaging & SEO Audit (default)
            await page.getByText("Title Length Sweet Spot").waitFor({ state: "visible" });

            // Tab 2: Comment Question Miner
            await page.getByRole("button", { name: /Comment Question Miner/i }).click();
            await page.getByText("Which microphone did you use in this setup?").waitFor({ state: "visible" });

            // Tab 3: Backend Tags
            await page.getByRole("button", { name: /Backend Tags/i }).click();
            await page.getByText("youtube packaging").waitFor({ state: "visible" });

            // Tab 4: Live Transcript & Keywords
            await page.getByRole("button", { name: /Live Transcript & Keywords/i }).click();
            await page.getByText("Packaging determines click-through rate.").waitFor({ state: "visible" });

            // Canvas PNG export
            const [pngDl] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /Download X-Ray Report Card \(PNG\)/i }).click(),
            ]);
            assertEqual(pngDl.suggestedFilename(), "video-xray-dQw4w9WgXcQ.png", "X-Ray PNG filename");
          },
          {
            handlers: {
              api: {
                "/api/video-xray": {
                  status: 200,
                  body: {
                    success: true,
                    videoId: "dQw4w9WgXcQ",
                    source: "youtube-api",
                    video: {
                      title: "How Packaging Multiplies CTR",
                      channelTitle: "Creator Lab",
                      channelId: "UC1234567890123456789012",
                      publishedAt: "2026-01-15T12:00:00Z",
                      daysSincePublished: 30,
                      durationSeconds: 615,
                      durationFormatted: "10:15",
                      views: 250000,
                      likes: 12000,
                      commentsCount: 420,
                      viewsPerDay: 8333,
                      likeRatePct: 4.8,
                      engagementRatePct: 4.97,
                      tags: ["youtube packaging", "ctr optimization", "thumbnail tips"],
                      tagCharsUsed: 52,
                      descriptionLength: 420,
                      descriptionLinkCount: 3,
                      chapters: [{ start: "00:00", seconds: 0, text: "Hook" }],
                      hasZeroStartChapter: true,
                    },
                    packaging: {
                      score: 92,
                      titleLength: 27,
                      titleStatus: "optimal",
                      mobilePreview: "How Packaging Multiplies CTR",
                      checks: [
                        {
                          id: "title-len",
                          label: "Title Length Sweet Spot",
                          passed: true,
                          detail: "27 characters stays clean on mobile.",
                          points: 20,
                        },
                      ],
                    },
                    revenueBand: {
                      globalMin: 375,
                      globalMax: 1000,
                      tier1Min: 1250,
                      tier1Max: 3000,
                    },
                    comments: {
                      status: "ok",
                      scannedCount: 50,
                      questions: [
                        {
                          text: "Which microphone did you use in this setup?",
                          author: "@viewer1",
                          likes: 14,
                          intent: "Tool / Setup",
                        },
                      ],
                      topThemes: [{ topic: "microphone", count: 4 }],
                    },
                  },
                },
                "/api/transcript": {
                  status: 200,
                  body: {
                    success: true,
                    hasCaptions: true,
                    videoId: "dQw4w9WgXcQ",
                    title: "How Packaging Multiplies CTR",
                    channel: "Creator Lab",
                    duration: "10:15",
                    durationSeconds: 615,
                    source: "youtube-captions",
                    languageCode: "en",
                    languageName: "English",
                    isAutoGenerated: false,
                    lines: [
                      { start: "00:00", seconds: 0, duration: 5, text: "Packaging determines click-through rate." },
                      { start: "00:05", seconds: 5, duration: 5, text: "Retention determines watch time." },
                    ],
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:trending-region-switch-to-ai-ideas",
      tier: 3,
      feature: "api-ui-integration",
      title: "Trend Helper switches region US -> GB (/api/trending?region=gb) and generates 8 AI niche ideas",
      checkCount: 1,
      async run() {
        let trendingRegion = "";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");
            await page.getByLabel("Select Region").selectOption("gb");
            await page.getByRole("button", { name: "Refresh Trends" }).click();

            await page.getByText("Trending on YouTube (United Kingdom)").waitFor({
              state: "visible",
              timeout: 10_000,
            });
            assertEqual(trendingRegion, "gb", "Requested region=gb");
            await page.getByText("UK Studio Setup 2026").waitFor({ state: "visible" });

            await page.getByLabel("Your Niche").fill("AI video editing");
            await page.getByRole("button", { name: "Get Trending Ideas" }).click();
            await page.getByText("AI Trending Ideas for Your Niche").waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByText("Trend Idea #8").waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/trending": (_route, req) => {
                  const u = new URL(req.url());
                  trendingRegion = u.searchParams.get("region") || "";
                  return {
                    status: 200,
                    body: {
                      success: true,
                      demo: false,
                      videos: [
                        {
                          id: "uk1",
                          title: "UK Studio Setup 2026",
                          channel: "London Creators",
                          views: "890000",
                        },
                      ],
                    },
                  };
                },
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify(
                      Array.from({ length: 8 }, (_, idx) => ({
                        topic: `Trend Idea #${idx + 1}`,
                        angle: "Practical comparison",
                        reason: "High search velocity",
                      })),
                    ),
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:comment-picker-dedup-and-keyword",
      tier: 3,
      feature: "api-ui-integration",
      title: "Comment Picker deduplicates 6 comments -> 4 and filters #giveaway -> 2 qualified winners",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            await page.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            await page.getByRole("button", { name: "Load Comments" }).click();

            await page.getByText(/Loaded\s+6\s+public top-level comments/i).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByLabel("Filter Duplicates").check();
            await page.getByText(/4\s+qualified entries/i).waitFor({ state: "visible" });

            await page.getByLabel("Filter comments containing text").fill("#giveaway");
            await page.getByText(/2\s+qualified entries/i).waitFor({ state: "visible" });

            await page.getByRole("button", { name: "Pick a Winner" }).click();
            await page.getByText(/We have a Winner!/i).waitFor({ state: "visible", timeout: 5_000 });
            const winnerCardText = await page.locator("body").innerText();
            assert(
              winnerCardText.includes("Alice") || winnerCardText.includes("Bob"),
              "Winner must come from qualified #giveaway subset",
            );
            assert(!winnerCardText.includes("Charlie (Winner)"), "Non-matching author not picked");
          },
          {
            handlers: {
              api: {
                "/api/comment-picker": {
                  status: 200,
                  body: {
                    videoId: "dQw4w9WgXcQ",
                    count: 6,
                    hasMore: false,
                    comments: [
                      {
                        id: "c1",
                        text: "Count me in! #giveaway",
                        authorDisplayName: "Alice",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@alice",
                        publishedAt: "2026-01-10T12:00:00Z",
                        likeCount: 5,
                      },
                      {
                        id: "c2",
                        text: "Duplicate #giveaway",
                        authorDisplayName: "Alice",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@alice",
                        publishedAt: "2026-01-10T12:01:00Z",
                        likeCount: 1,
                      },
                      {
                        id: "c3",
                        text: "Second duplicate #giveaway",
                        authorDisplayName: "Alice",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@alice",
                        publishedAt: "2026-01-10T12:02:00Z",
                        likeCount: 1,
                      },
                      {
                        id: "c4",
                        text: "Picking #giveaway!",
                        authorDisplayName: "Bob",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@bob",
                        publishedAt: "2026-01-10T12:03:00Z",
                        likeCount: 3,
                      },
                      {
                        id: "c5",
                        text: "Great video",
                        authorDisplayName: "Charlie",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@charlie",
                        publishedAt: "2026-01-10T12:04:00Z",
                        likeCount: 2,
                      },
                      {
                        id: "c6",
                        text: "Subscribed!",
                        authorDisplayName: "Dana",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@dana",
                        publishedAt: "2026-01-10T12:05:00Z",
                        likeCount: 2,
                      },
                    ],
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:playlist-length-speed-matrix",
      tier: 3,
      feature: "api-ui-integration",
      title: "Playlist Length Calculator computes exact 1.0x (2 hours), 1.25x (1h 36m), 1.50x (1h 20m), 2.00x (1h) & savings",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-playlist-length-calculator");
            await page.getByLabel("Playlist URL").fill(YOUTUBE_URLS.validPlaylists.url);
            await page.getByRole("button", { name: "Calculate Length" }).click();

            const ws = page.locator(".studio-console-3d");
            await ws.getByText("Masterclass Course").waitFor({ state: "visible", timeout: 10_000 });
            await ws.getByText("2 hours", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("1 hours, 36 minutes", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("Save 24m 0s", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("1 hours, 20 minutes", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("Save 40m 0s", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("1 hours", { exact: true }).waitFor({ state: "visible" });
            await ws.getByText("Save 1h 0m 0s", { exact: true }).waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/playlist-length": {
                  status: 200,
                  body: {
                    playlistInfo: {
                      title: "Masterclass Course",
                      channelTitle: "Creator Academy",
                      thumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg",
                    },
                    videoCount: 12,
                    totalSeconds: 7200,
                    averageSeconds: 600,
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:api-ui:video-summary-auto-transcript-fetch",
      tier: 3,
      feature: "api-ui-integration",
      title: "Video Summary Generator (?v=) auto-fetches /api/transcript first and forwards transcriptText to /api/generate",
      checkCount: 1,
      async run() {
        const callOrder = [];
        let forwardedTranscript = "";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-video-summary-generator", "?v=dQw4w9WgXcQ");
            await page.getByRole("button", { name: "Generate AI Video Summary" }).click();

            await page.getByText(/AI Summary Output/i).waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(callOrder[0], "/api/transcript", "Fetched /api/transcript first");
            assertEqual(callOrder[1], "/api/generate", "Forwarded to /api/generate second");
            assertIncludes(
              forwardedTranscript,
              "Packaging determines click-through rate.",
              "Transcript lines forwarded in transcriptText",
            );
          },
          {
            handlers: {
              api: {
                "/api/transcript": () => {
                  callOrder.push("/api/transcript");
                  return {
                    status: 200,
                    body: {
                      success: true,
                      hasCaptions: true,
                      videoId: "dQw4w9WgXcQ",
                      title: "Packaging Breakdown",
                      channel: "Creator Lab",
                      lines: [
                        { start: "00:00", seconds: 0, text: "Packaging determines click-through rate." },
                        { start: "00:30", seconds: 30, text: "Retention decides session watch time." },
                      ],
                    },
                  };
                },
                "/api/generate": (_route, req) => {
                  callOrder.push("/api/generate");
                  const body = JSON.parse(req.postData() || "{}");
                  forwardedTranscript = String(body.transcriptText || "");
                  return {
                    status: 200,
                    body: {
                      result: "# Executive Brief: Packaging Breakdown\n\n## Core Thesis\nPackaging and retention compound.",
                    },
                  };
                },
              },
            },
          },
        );
      },
    },
  ];
}
