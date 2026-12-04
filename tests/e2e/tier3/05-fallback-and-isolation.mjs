import fs from "node:fs";
import { gotoTool, withPage } from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { API_FIXTURES, CSV_INJECTION_PAYLOADS, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 3;
export const checkCount = 8;

export function getTests(ctx) {
  const apiTimeoutMs = ctx.mode === "dev" ? 45_000 : 30_000;
  return [
    {
      id: "t3:fallback:zero-login-no-auth-guard-tour",
      tier: 3,
      feature: "zero-login-contract",
      title: "Zero-login policy: primary AI & browser tools render & operate with zero cookies and no <ToolAuthGuard> wall",
      checkCount: 1,
      async run() {
        const slugs = [
          "youtube-ai-thumbnail-prompt",
          "youtube-ai-thumbnail-generator",
          "youtube-title-generator",
          "youtube-banner-logo-maker",
          "youtube-loudness-checker",
        ];
        await withPage(ctx.browser, ctx.baseUrl, async ({ page, context }) => {
          for (const slug of slugs) {
            await gotoTool(page, ctx.baseUrl, slug);
            const cookies = await context.cookies();
            const sessionCookies = cookies.filter((c) => c.name.includes("session-token"));
            assertEqual(sessionCookies.length, 0, `Zero auth session cookies needed on ${slug}`);
            const authWallCount = await page
              .getByText(/Sign in with Google to Unlock|Authentication Required/i)
              .count();
            assertEqual(authWallCount, 0, `Zero auth wall blockers on ${slug}`);
          }
        });
      },
    },
    {
      id: "t3:fallback:masked-youtube-endpoints-no-500",
      tier: 3,
      feature: "youtube-api-fallback",
      title: "All 8 masked YouTube endpoints return zero HTTP 500s (/trending demo: true, /comment-picker 503)",
      checkCount: 1,
      async run() {
        const channelIdRes = await apiRequest(ctx.baseUrl, "/api/channel-id", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.10" },
          body: API_FIXTURES.youtubeApiPayloads.channelId.valid,
        });
        assert(
          API_FIXTURES.youtubeApiPayloads.channelId.allowedMaskedStatuses.includes(channelIdRes.status),
          `Masked /api/channel-id returned ${channelIdRes.status}`,
        );

        const outlierRes = await apiRequest(
          ctx.baseUrl,
          "/api/channel-outlier-scanner?handle=%40mkbhd",
          { headers: { "X-Forwarded-For": "10.34.5.11" } },
        );
        assert(outlierRes.status < 500 || [502, 503].includes(outlierRes.status), `Outlier status ${outlierRes.status} !== 500`);

        const tagsRes = await apiRequest(ctx.baseUrl, "/api/extract-tags", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.12" },
          body: API_FIXTURES.youtubeApiPayloads.extractTags.valid,
        });
        assertEqual(tagsRes.status, 200, "Masked /api/extract-tags 200 fallback");

        const txRes = await apiRequest(ctx.baseUrl, "/api/transcript", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.13" },
          body: API_FIXTURES.youtubeApiPayloads.transcript.valid,
        });
        assert([200, 404].includes(txRes.status), `Masked /api/transcript status ${txRes.status}`);

        const trendRes = await apiRequest(
          ctx.baseUrl,
          `/api/trending${API_FIXTURES.youtubeApiPayloads.trending.validQuery}`,
          { headers: { "X-Forwarded-For": "10.34.5.14" } },
        );
        assertEqual(trendRes.status, 200, "Masked /api/trending 200");
        assertEqual(trendRes.json?.demo, true, "Masked /api/trending demo: true");

        const xrayRes = await apiRequest(ctx.baseUrl, "/api/video-xray", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.15" },
          body: API_FIXTURES.youtubeApiPayloads.videoXray.valid,
        });
        assert([200, 404, 503].includes(xrayRes.status), `Masked /api/video-xray status ${xrayRes.status}`);

        const plRes = await apiRequest(ctx.baseUrl, "/api/playlist-length", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.16" },
          body: API_FIXTURES.youtubeApiPayloads.playlistLength.valid,
        });
        assert(
          API_FIXTURES.youtubeApiPayloads.playlistLength.allowedMaskedStatuses.includes(plRes.status),
          `Masked /api/playlist-length status ${plRes.status}`,
        );

        const cpRes = await apiRequest(ctx.baseUrl, "/api/comment-picker", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.17" },
          body: API_FIXTURES.youtubeApiPayloads.commentPicker.valid,
        });
        assertEqual(cpRes.status, 503, "Masked /api/comment-picker 503");
      },
    },
    {
      id: "t3:fallback:masked-ui-clean-banners",
      tier: 3,
      feature: "youtube-api-fallback",
      title: "Trend Helper & Comment Picker UI render clean user-facing fallback banners with zero .env/key leaks",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");
            await page
              .getByText("Live Regional Feed Temporarily Unavailable")
              .waitFor({ state: "visible", timeout: 10_000 });
            const trendDom = await page.locator("body").innerText();
            for (const secretHint of [".env.local", "YOUTUBE_API_KEY", "REPLICATE_API_TOKEN", "AI_API_KEY"]) {
              assert(!trendDom.includes(secretHint), `Trend Helper leaked ${secretHint}`);
            }

            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            await page.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            const [cpResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/comment-picker"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Load Comments" }).click(),
            ]);
            assertEqual(cpResp.status(), 503, "Masked /api/comment-picker UI received 503");
            await page
              .locator(".studio-console-3d")
              .getByText(/temporarily unavailable/i)
              .first()
              .waitFor({ state: "visible", timeout: 10_000 });
            const cpDom = await page.locator("body").innerText();
            for (const secretHint of [".env.local", "YOUTUBE_API_KEY", "REPLICATE_API_TOKEN", "AI_API_KEY"]) {
              assert(!cpDom.includes(secretHint), `Comment Picker leaked ${secretHint}`);
            }
          },
          {
            allowServer5xx: true,
            allowConsoleErrors: true,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/trending",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.5.20",
                      },
                    }),
                },
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/comment-picker",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.5.21",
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
      id: "t3:fallback:masked-db-endpoints-and-newsletter",
      tier: 3,
      feature: "db-missing-resilience",
      title: "Masked DB endpoints (/subscription, /usage, /history, /newsletter) & NewsletterSignup UI degrade gracefully",
      checkCount: 1,
      async run() {
        const subRes = await apiRequest(ctx.baseUrl, "/api/subscription", {
          headers: { "X-Forwarded-For": "10.34.5.30" },
        });
        assertEqual(subRes.status, 200, "/api/subscription 200");
        assertEqual(subRes.json?.isPro, false, "/api/subscription isPro=false");

        const usageGet = await apiRequest(ctx.baseUrl, "/api/usage", {
          headers: { "X-Forwarded-For": "10.34.5.31" },
        });
        assertEqual(usageGet.status, 200, "GET /api/usage 200");
        assertEqual(usageGet.json?.usage, null, "GET /api/usage null");
        const usagePost = await apiRequest(ctx.baseUrl, "/api/usage", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.32" },
          body: { toolSlug: "youtube-title-generator" },
        });
        assertEqual(usagePost.status, 401, "POST /api/usage 401");

        const histGet = await apiRequest(ctx.baseUrl, "/api/history", {
          headers: { "X-Forwarded-For": "10.34.5.33" },
        });
        assertEqual(histGet.status, 200, "GET /api/history 200");
        assertEqual(histGet.json?.authenticated, false, "GET /api/history authenticated=false");
        const histPost = await apiRequest(ctx.baseUrl, "/api/history", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.34" },
          body: { toolSlug: "youtube-title-generator", content: { title: "Test" } },
        });
        assertEqual(histPost.status, 401, "POST /api/history 401");

        const newsRes = await apiRequest(ctx.baseUrl, "/api/newsletter", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.35" },
          body: API_FIXTURES.dbResiliencePayloads.newsletter.valid,
        });
        assertEqual(newsRes.status, 503, "POST /api/newsletter masked DB 503");

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
            const emailInput = page.getByPlaceholder("Enter your creator email").first();
            await emailInput.scrollIntoViewIfNeeded();
            await emailInput.fill("creator@example.com");
            const [newsResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/newsletter"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: /Get Free Matrix/i }).first().click(),
            ]);
            assertEqual(newsResp.status(), 503, "Newsletter UI received 503");
            await page.getByRole("button", { name: "Try again" }).first().waitFor({ state: "visible", timeout: 10_000 });
          },
          {
            allowServer5xx: true,
            allowConsoleErrors: true,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => new URL(urlStr).pathname === "/api/newsletter",
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": "10.34.5.36",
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
      id: "t3:fallback:server-rate-limit-429-and-ip-isolation",
      tier: 3,
      feature: "rate-limit-isolation",
      title: "AI_TOOL_DAILY_FREE_LIMIT=2 returns 429 + Retry-After on IP1 #3, while IP2 and tool2 on IP1 succeed",
      checkCount: 1,
      async run() {
        const ip1 = { "X-Forwarded-For": "10.34.5.1" };
        const ip2 = { "X-Forwarded-For": "10.34.5.2" };
        const titlePayload = API_FIXTURES.generatePayloads.valid["title-generator"];
        const descPayload = API_FIXTURES.generatePayloads.valid["description-generator"];
        const okStatus = ctx.mode === "prod" ? 503 : 200;

        const r1 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ip1,
          body: titlePayload,
        });
        assertEqual(r1.status, okStatus, "IP1 call #1");

        const r2 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ip1,
          body: titlePayload,
        });
        assertEqual(r2.status, okStatus, "IP1 call #2");

        const r3 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ip1,
          body: titlePayload,
        });
        assertEqual(r3.status, 429, "IP1 call #3 rate-limited 429");
        assert(Boolean(r3.headers["retry-after"]), "Retry-After header present on 429");

        const ip2Res = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ip2,
          body: titlePayload,
        });
        assertEqual(ip2Res.status, okStatus, "IP2 isolated from IP1 bucket");

        const ip1Tool2 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ip1,
          body: descPayload,
        });
        assertEqual(ip1Tool2.status, okStatus, "Different tool on IP1 isolated from title-generator bucket");
      },
    },
    {
      id: "t3:fallback:origin-check-and-payload-limits",
      tier: 3,
      feature: "security-boundaries",
      title: "Disallowed Origins return 403 across AI/download endpoints & oversized payloads return 413",
      checkCount: 1,
      async run() {
        for (const badHeaders of API_FIXTURES.disallowedOriginHeaders) {
          const genRes = await apiRequest(ctx.baseUrl, "/api/generate", {
            method: "POST",
            omitOrigin: true,
            headers: { ...badHeaders, "X-Forwarded-For": "10.34.5.61" },
            body: API_FIXTURES.generatePayloads.valid["title-generator"],
          });
          assertEqual(genRes.status, 403, "/api/generate origin check 403");

          const imgRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
            method: "POST",
            omitOrigin: true,
            headers: { ...badHeaders, "X-Forwarded-For": "10.34.5.62" },
            body: API_FIXTURES.generateImagePayloads.valid,
          });
          assertEqual(imgRes.status, 403, "/api/generate-image origin check 403");

          const critRes = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
            method: "POST",
            omitOrigin: true,
            headers: { ...badHeaders, "X-Forwarded-For": "10.34.5.63" },
            body: API_FIXTURES.thumbnailCritiquePayloads.validDataUrl,
          });
          assertEqual(critRes.status, 403, "/api/thumbnail-critique origin check 403");

          const dlRes = await apiRequest(
            ctx.baseUrl,
            `/api/download-image${API_FIXTURES.downloadImageQueries.valid}`,
            {
              omitOrigin: true,
              headers: { ...badHeaders, "X-Forwarded-For": "10.34.5.64" },
            },
          );
          assertEqual(dlRes.status, 403, "/api/download-image origin check 403");
        }

        const bigGen = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.65" },
          body: {
            tool: "title-generator",
            topic: "X".repeat(API_FIXTURES.generatePayloads.invalid.oversizedBytes),
          },
        });
        assertEqual(bigGen.status, 413, "/api/generate >24KB returns 413");

        const bigImg = await apiRequest(ctx.baseUrl, "/api/generate-image", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.34.5.66" },
          body: API_FIXTURES.generateImagePayloads.oversizedPrompt,
        });
        assertEqual(bigImg.status, 413, "/api/generate-image >2000 chars returns 413");
      },
    },
    {
      id: "t3:fallback:csv-formula-injection-neutralization",
      tier: 3,
      feature: "csv-security",
      title: "generateCSV neutralizes =, +, -, @, tab, CR formula injection payloads in Title Generator & Transcript Downloader",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Title Generator CSV export
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("Security CSV Check");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByRole("button", { name: /^CSV$/i }).waitFor({ state: "visible", timeout: 10_000 });

            const [titleCsv] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /^CSV$/i }).click(),
            ]);
            const titleCsvText = fs.readFileSync(await titleCsv.path(), "utf8");
            assertIncludes(titleCsvText, "\"'=CMD", "Neutralized =CMD payload in Title CSV");
            assertIncludes(titleCsvText, "\"'+1+1", "Neutralized +1+1 payload in Title CSV");
            assertIncludes(titleCsvText, "\"'@SUM", "Neutralized @SUM payload in Title CSV");

            // 2. Transcript Downloader CSV export
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader", "?v=dQw4w9WgXcQ");
            await page.getByText("CSV Injection Video").waitFor({ state: "visible", timeout: 10_000 });
            const [txCsv] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /^CSV$/i }).click(),
            ]);
            const txCsvText = fs.readFileSync(await txCsv.path(), "utf8");
            assertIncludes(txCsvText, "\"'=CMD", "Neutralized =CMD payload in Transcript CSV");
            assertIncludes(txCsvText, "\"'-1+1", "Neutralized -1+1 payload in Transcript CSV");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify(
                      CSV_INJECTION_PAYLOADS.map((p, idx) => ({
                        title: p,
                        score: 85 + idx,
                        method: "Test",
                        why: p,
                      })),
                    ),
                  },
                },
                "/api/transcript": {
                  status: 200,
                  body: {
                    success: true,
                    hasCaptions: true,
                    videoId: "dQw4w9WgXcQ",
                    title: "CSV Injection Video",
                    channel: "Security Lab",
                    duration: "01:00",
                    durationSeconds: 60,
                    source: "youtube-captions",
                    languageCode: "en",
                    languageName: "English",
                    isAutoGenerated: false,
                    lines: CSV_INJECTION_PAYLOADS.map((p, idx) => ({
                      start: `00:0${idx}`,
                      seconds: idx,
                      duration: 2,
                      text: p,
                    })),
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:fallback:clipboard-rejection-graceful-ui",
      tier: 3,
      feature: "clipboard-resilience",
      title: "Clipboard rejection throws zero uncaught pageerrors on EarningsCalculator, WatchHoursCalculator & ShareModal",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.addInitScript(() => {
            const rejectWrite = () =>
              Promise.reject(new DOMException("Clipboard denied by policy", "NotAllowedError"));
            if (navigator.clipboard) {
              try {
                Object.defineProperty(navigator.clipboard, "writeText", {
                  configurable: true,
                  value: rejectWrite,
                });
              } catch {
                navigator.clipboard.writeText = rejectWrite;
              }
            }
          });

          // 1. EarningsCalculator
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByRole("button", { name: "Copy Summary" }).click();
          await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible" });

          // 2. WatchHoursCalculator
          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");
          await page.getByRole("button", { name: "Copy Plan" }).click();
          await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible" });

          // 3. Channel Audit ShareModal
          await gotoTool(page, ctx.baseUrl, "youtube-channel-audit");
          await page.locator('input[type="checkbox"]').first().check();
          await page.getByRole("button", { name: "Review Checklist" }).click();
          await page.getByRole("button", { name: "Share" }).click();
          const modal = page.getByRole("dialog");
          await modal.waitFor({ state: "visible" });
          await modal.getByRole("button", { name: "Copy Text" }).click();
          await modal.locator('[role="status"]').waitFor({ state: "visible" });
        });
      },
    },
  ];
}
