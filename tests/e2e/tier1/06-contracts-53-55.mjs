import { gotoTool, withPage } from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { API_FIXTURES } from "../lib/fixtures.mjs";

export const tier = 1;
export const checkCount = 22;

function parseJsonResult(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export function getTests(ctx) {
  return [
    // =========================================================================
    // Contract #53 — DB-Missing / Subscription / Newsletter Resilience (6 checks)
    // =========================================================================
    {
      id: "t1:c53:subscription",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.1: GET /api/subscription returns 200 { isPro: false } when DB is masked",
      checkCount: 1,
      async run() {
        const res = await apiRequest(ctx.baseUrl, "/api/subscription", {
          headers: { "X-Forwarded-For": "10.20.53.1" },
        });
        assertEqual(res.status, 200, "/api/subscription status");
        assertEqual(res.json?.isPro, false, "/api/subscription isPro");
      },
    },
    {
      id: "t1:c53:usage",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.2: /api/usage returns 200 { usage: null } on GET and 401 on unauthenticated POST (never 500)",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.53.2" };
        const getRes = await apiRequest(ctx.baseUrl, "/api/usage", { headers: ip });
        assertEqual(getRes.status, 200, "GET /api/usage status");
        assertEqual(getRes.json?.usage, null, "GET /api/usage usage");

        const postRes = await apiRequest(ctx.baseUrl, "/api/usage", {
          method: "POST",
          headers: ip,
          body: { toolSlug: "youtube-title-generator" },
        });
        assertEqual(postRes.status, 401, "POST /api/usage unauthenticated status");
      },
    },
    {
      id: "t1:c53:history",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.3: /api/history returns 200 { authenticated: false, items: [] } on GET and 401 on POST",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.53.3" };
        const getRes = await apiRequest(ctx.baseUrl, "/api/history", { headers: ip });
        assertEqual(getRes.status, 200, "GET /api/history status");
        assertEqual(getRes.json?.authenticated, false, "GET /api/history authenticated");
        assert(Array.isArray(getRes.json?.items), "GET /api/history items array");

        const postRes = await apiRequest(ctx.baseUrl, "/api/history", {
          method: "POST",
          headers: ip,
          body: { toolSlug: "youtube-title-generator", data: { title: "Test" } },
        });
        assertEqual(postRes.status, 401, "POST /api/history unauthenticated status");
      },
    },
    {
      id: "t1:c53:newsletter-masked-db",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.4: POST /api/newsletter returns graceful 503 (never 500) when DB is masked",
      checkCount: 1,
      async run() {
        const res = await apiRequest(ctx.baseUrl, "/api/newsletter", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.53.4" },
          body: API_FIXTURES.dbResiliencePayloads.newsletter.valid,
        });
        assertEqual(res.status, 503, "POST /api/newsletter masked DB status");
        assert(typeof res.json?.error === "string" && res.json.error.length > 0, "Structured error string");
      },
    },
    {
      id: "t1:c53:newsletter-validation",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.5: /api/newsletter validates email format, length, and rejects GET with 405",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.53.5" };
        const badEmail = await apiRequest(ctx.baseUrl, "/api/newsletter", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.dbResiliencePayloads.newsletter.invalidEmail,
        });
        assertEqual(badEmail.status, 400, "Invalid email status");

        const longEmail = await apiRequest(ctx.baseUrl, "/api/newsletter", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.dbResiliencePayloads.newsletter.tooLongEmail,
        });
        assertEqual(longEmail.status, 400, "Oversized email status");

        const getRes = await apiRequest(ctx.baseUrl, "/api/newsletter", { headers: ip });
        assertEqual(getRes.status, 405, "GET /api/newsletter method not allowed");
      },
    },
    {
      id: "t1:c53:newsletter-ui",
      tier: 1,
      feature: "contract-53",
      title: "Contract #53.6: NewsletterSignup UI degrades gracefully to role=alert with Try again when DB is masked",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
            const newsletterCard = page
              .locator("#main-content div.glass-premium")
              .filter({ hasText: "Get the 2026 YouTube SEO & High-CPM Matrix" })
              .first();
            const emailInput = newsletterCard.getByPlaceholder("Enter your creator email");
            await emailInput.scrollIntoViewIfNeeded();
            await emailInput.fill("creator@example.com");
            await newsletterCard.getByRole("button", { name: /Get Free Matrix/i }).click();
            const alert = newsletterCard.locator('[role="alert"]');
            await alert.waitFor({ state: "visible", timeout: 10_000 });
            const alertText = await alert.innerText();
            assertIncludes(alertText, "temporarily unavailable", "Graceful UI newsletter message");
            await newsletterCard.getByRole("button", { name: "Try again" }).waitFor({ state: "visible" });
          },
          { allowServer5xx: true, allowConsoleErrors: true },
        );
      },
    },

    // =========================================================================
    // Contract #54 — YouTube API Fallbacks & Quota Shield (9 checks)
    // =========================================================================
    {
      id: "t1:c54:channel-id-classification",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.1: POST /api/channel-id validates empty query, returns 422 on search phrases, and does not misclassify 11-char channel names",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.1" };
        const emptyRes = await apiRequest(ctx.baseUrl, "/api/channel-id", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.channelId.invalid,
        });
        assertEqual(emptyRes.status, 400, "Empty channel-id query");

        const phraseRes = await apiRequest(ctx.baseUrl, "/api/channel-id", {
          method: "POST",
          headers: ip,
          body: { query: "some unknown phrase with spaces" },
        });
        assertEqual(phraseRes.status, 422, "Search phrase 422 status");

        const elevenCharName = await apiRequest(ctx.baseUrl, "/api/channel-id", {
          method: "POST",
          headers: ip,
          body: { query: "MrBeast6000" },
        });
        assert(
          [200, 404, 503].includes(elevenCharName.status),
          `Expected 200/404/503 (never 500) for 11-char channel name, got ${elevenCharName.status}`,
        );
      },
    },
    {
      id: "t1:c54:channel-id-fallback",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.2: POST /api/channel-id falls back cleanly on @mkbhd when YOUTUBE_API_KEYS is empty",
      checkCount: 1,
      async run() {
        const res = await apiRequest(ctx.baseUrl, "/api/channel-id", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.54.2" },
          body: API_FIXTURES.youtubeApiPayloads.channelId.valid,
        });
        assert(
          API_FIXTURES.youtubeApiPayloads.channelId.allowedMaskedStatuses.includes(res.status),
          `Unexpected /api/channel-id masked status ${res.status}`,
        );
        if (res.status === 200) {
          assertEqual(res.json?.fallback, true, "Fallback flag on 200");
          assert(
            String(res.json?.channelId || res.json?.id || "").startsWith("UC"),
            "Resolved UC channelId",
          );
        }
      },
    },
    {
      id: "t1:c54:comment-picker-masked",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.3: POST /api/comment-picker returns 400 on invalid URL and 503 (never 500) when YOUTUBE_API_KEYS is empty",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.3" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/comment-picker", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.commentPicker.invalid,
        });
        assertEqual(badRes.status, 400, "Invalid comment-picker URL");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/comment-picker", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.commentPicker.valid,
        });
        assertEqual(
          maskedRes.status,
          API_FIXTURES.youtubeApiPayloads.commentPicker.expectedMaskedStatus,
          "Masked comment-picker status",
        );
      },
    },
    {
      id: "t1:c54:playlist-length-masked",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.4: POST /api/playlist-length returns 400 on invalid playlist and public fallback or 503 (never 500) when masked",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.4" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/playlist-length", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.playlistLength.invalid,
        });
        assertEqual(badRes.status, 400, "Invalid playlist URL");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/playlist-length", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.playlistLength.valid,
        });
        assert(
          API_FIXTURES.youtubeApiPayloads.playlistLength.allowedMaskedStatuses.includes(maskedRes.status),
          `Unexpected /api/playlist-length masked status ${maskedRes.status}`,
        );
      },
    },
    {
      id: "t1:c54:extract-tags-fallback",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.5: POST /api/extract-tags returns 400 on invalid URL and 200 fallback/demo (never 500) when masked",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.5" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/extract-tags", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.extractTags.invalid,
        });
        assertEqual(badRes.status, 400, "Invalid extract-tags URL");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/extract-tags", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.extractTags.valid,
        });
        assertEqual(maskedRes.status, 200, "Masked extract-tags status");
        assert(
          maskedRes.json?.fallback === true || maskedRes.json?.demo === true || Array.isArray(maskedRes.json?.tags),
          "Expected structured fallback/demo/tags response",
        );
      },
    },
    {
      id: "t1:c54:transcript-fallback",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.6: POST /api/transcript returns 400 on invalid URL and 200 or 404 (never 500) when masked",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.6" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/transcript", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.transcript.invalid,
        });
        assertEqual(badRes.status, 400, "Invalid transcript URL");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/transcript", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.transcript.valid,
        });
        assert(
          [200, 404].includes(maskedRes.status),
          `Expected 200 or 404 (never 500) for /api/transcript, got ${maskedRes.status}`,
        );
      },
    },
    {
      id: "t1:c54:channel-outlier-rss",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.7: GET /api/channel-outlier-scanner returns 400 on empty handle and RSS fallback (never 500) when masked",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.7" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/channel-outlier-scanner?handle=", {
          headers: ip,
        });
        assertEqual(badRes.status, 400, "Empty handle 400");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/channel-outlier-scanner?handle=%40mkbhd", {
          headers: ip,
        });
        assert(
          [200, 404, 502, 503].includes(maskedRes.status),
          `Expected non-500 status for /api/channel-outlier-scanner, got ${maskedRes.status}`,
        );
        if (maskedRes.status === 200) {
          assertEqual(maskedRes.json?.dataSource, "rss-fallback", "RSS fallback dataSource");
        }
      },
    },
    {
      id: "t1:c54:trending-masked",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.8: GET /api/trending returns 200 { demo: true } when masked and 400 on invalid category",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.8" };
        const maskedRes = await apiRequest(
          ctx.baseUrl,
          `/api/trending${API_FIXTURES.youtubeApiPayloads.trending.validQuery}`,
          { headers: ip },
        );
        assertEqual(maskedRes.status, 200, "Masked /api/trending status");
        assertEqual(maskedRes.json?.demo, true, "Masked /api/trending demo=true");
        assert(Array.isArray(maskedRes.json?.videos), "videos array present");

        const badRes = await apiRequest(
          ctx.baseUrl,
          `/api/trending${API_FIXTURES.youtubeApiPayloads.trending.invalidQuery}`,
          { headers: ip },
        );
        assertEqual(badRes.status, 400, "Invalid category status");
      },
    },
    {
      id: "t1:c54:video-xray-fallback",
      tier: 1,
      feature: "contract-54",
      title: "Contract #54.9: POST /api/video-xray returns 400 on invalid URL and public fallback or 404 (never 500) when masked",
      checkCount: 1,
      async run() {
        const ip = { "X-Forwarded-For": "10.20.54.9" };
        const badRes = await apiRequest(ctx.baseUrl, "/api/video-xray", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.videoXray.invalid,
        });
        assertEqual(badRes.status, 400, "Invalid video-xray URL");

        const maskedRes = await apiRequest(ctx.baseUrl, "/api/video-xray", {
          method: "POST",
          headers: ip,
          body: API_FIXTURES.youtubeApiPayloads.videoXray.valid,
        });
        assert(
          [200, 404, 503].includes(maskedRes.status),
          `Expected non-500 status for /api/video-xray, got ${maskedRes.status}`,
        );
        if (maskedRes.status === 200) {
          assertEqual(maskedRes.json?.source, "public-fallback", "Public fallback source");
        }
      },
    },

    // =========================================================================
    // Contract #55 — AI Dev JSON Mocks, /api/generate-image & /api/thumbnail-critique (7 checks)
    // =========================================================================
    {
      id: "t1:c55:generate-all-17-branches",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.1: All 17 /api/generate branches return HTTP 200 with Cache-Control: no-store in dev mode",
      checkCount: 1,
      async run() {
        const entries = Object.entries(API_FIXTURES.generatePayloads.valid);
        assertEqual(entries.length, 17, "Expected 17 valid /api/generate payloads");

        for (let idx = 0; idx < entries.length; idx++) {
          const [toolKey, payload] = entries[idx];
          const res = await apiRequest(ctx.baseUrl, "/api/generate", {
            method: "POST",
            headers: { "X-Forwarded-For": `10.20.1.${idx + 1}` },
            body: payload,
          });
          if (ctx.mode === "prod") {
            assertEqual(res.status, 503, `Prod mode fail-closed 503 for ${toolKey}`);
            assertIncludes(
              res.headers["cache-control"] || "",
              "no-store",
              `Cache-Control no-store for ${toolKey}`,
            );
            assert(
              typeof res.json?.error === "string" && res.json.error.length > 0,
              `Structured error for ${toolKey}`,
            );
          } else {
            assertEqual(res.status, 200, `POST /api/generate status for ${toolKey}`);
            assertIncludes(
              res.headers["cache-control"] || "",
              "no-store",
              `Cache-Control no-store for ${toolKey}`,
            );
            assert(
              res.json?.result !== undefined && res.json?.result !== null && String(res.json.result).length > 10,
              `Non-empty result for ${toolKey}`,
            );
          }
        }
      },
    },
    {
      id: "t1:c55:generate-schema-validation",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.2: All 17 dev mock responses match their runtime JSON or text/Markdown schemas",
      checkCount: 1,
      async run() {
        const entries = Object.entries(API_FIXTURES.generatePayloads.valid);
        for (let idx = 0; idx < entries.length; idx++) {
          const [toolKey, payload] = entries[idx];
          const res = await apiRequest(ctx.baseUrl, "/api/generate", {
            method: "POST",
            headers: { "X-Forwarded-For": `10.20.2.${idx + 1}` },
            body: payload,
          });
          if (ctx.mode === "prod") {
            assertEqual(res.status, 503, `Prod mode fail-closed 503 for ${toolKey}`);
            assert(
              typeof res.json?.error === "string" && res.json.error.length > 0,
              `Structured error for ${toolKey}`,
            );
            continue;
          }
          assertEqual(res.status, 200, `Schema probe status for ${toolKey}`);
          const raw = res.json?.result;

          if (toolKey === "description-generator" || toolKey === "video-summary") {
            assert(typeof raw === "string" && raw.trim().length > 30, `Expected prose/markdown for ${toolKey}`);
            continue;
          }

          const parsed = parseJsonResult(raw);
          assert(parsed !== null, `Expected valid JSON result for ${toolKey}, got: ${String(raw).slice(0, 120)}`);

          if (["title-generator", "video-ideas", "trend-helper", "thumbnail-text", "thumbnail-prompt", "ab-packaging-studio"].includes(toolKey)) {
            assert(Array.isArray(parsed) && parsed.length > 0, `Expected non-empty array for ${toolKey}`);
          } else if (toolKey === "tag-generator") {
            assert(Array.isArray(parsed.primaryTags), "tag-generator primaryTags");
          } else if (toolKey === "calendar-generator") {
            const list = Array.isArray(parsed) ? parsed : parsed.calendar;
            assert(Array.isArray(list) && list.length > 0, "calendar-generator entries");
          } else if (toolKey === "channel-name") {
            assert(Array.isArray(parsed.personalBrand) && Array.isArray(parsed.descriptive), "channel-name categories");
          } else if (toolKey === "hashtag-generator") {
            assert(Array.isArray(parsed.broad) && Array.isArray(parsed.niche) && Array.isArray(parsed.trending), "hashtag-generator buckets");
          } else if (toolKey === "intro-script") {
            assert(typeof parsed.hook === "string" && typeof parsed.transition === "string", "intro-script 4 blocks");
          } else if (toolKey === "title-ab-tester") {
            assert(parsed.winner && parsed.titleA && parsed.titleB, "title-ab-tester winner/A/B");
          } else if (toolKey === "sponsorship-estimator") {
            assert(parsed.lowEstimate !== undefined && parsed.highEstimate !== undefined, "sponsorship-estimator estimates");
          } else if (toolKey === "hook-auditor") {
            assert(typeof parsed.retentionScore === "number" && Array.isArray(parsed.rewrites), "hook-auditor fields");
          } else if (toolKey === "shorts-series-planner") {
            assert(typeof parsed.seriesTitle === "string" && Array.isArray(parsed.episodes), "shorts-series-planner fields");
          }
        }
      },
    },
    {
      id: "t1:c55:generate-validation-and-origin",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.3: /api/generate enforces input validation (400), >24KB payload cap (413), and origin check (403)",
      checkCount: 1,
      async run() {
        const ipHeader = { "X-Forwarded-For": "10.20.3.1" };
        const unknown = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ipHeader,
          body: API_FIXTURES.generatePayloads.invalid.unknownTool,
        });
        assertEqual(unknown.status, 400, "Unknown tool 400");

        const missingTopic = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ipHeader,
          body: API_FIXTURES.generatePayloads.invalid.missingTopic,
        });
        assertEqual(missingTopic.status, 400, "Missing topic 400");

        const missingAb = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ipHeader,
          body: API_FIXTURES.generatePayloads.invalid.missingAbTitles,
        });
        assertEqual(missingAb.status, 400, "Missing Title B 400");

        const oversized = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: ipHeader,
          body: {
            tool: "title-generator",
            topic: "A".repeat(API_FIXTURES.generatePayloads.invalid.oversizedBytes),
          },
        });
        assertEqual(oversized.status, 413, "Oversized body 413");

        const evilOrigin = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: { ...ipHeader, Origin: "https://evil.example", Referer: "https://evil.example/" },
          body: API_FIXTURES.generatePayloads.valid["title-generator"],
        });
        assertEqual(evilOrigin.status, 403, "Disallowed origin 403");
      },
    },
    {
      id: "t1:c55:generate-mode-policy",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.4: /api/generate honors dev mock vs prod fail-closed 503 policy",
      checkCount: 1,
      async run() {
        const res = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.4.1" },
          body: API_FIXTURES.generatePayloads.valid["video-summary"],
        });
        if (ctx.mode === "prod") {
          assertEqual(res.status, 503, "Prod mode fail-closed 503 without AI keys");
        } else {
          assertEqual(res.status, 200, "Dev mode mock 200");
        }
      },
    },
    {
      id: "t1:c55:generate-image-policy",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.5: /api/generate-image returns zero-login demo images (200) and rejects empty (400) / oversized (413) prompts",
      checkCount: 1,
      async run() {
        const okRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.5.1" },
          body: API_FIXTURES.generateImagePayloads.valid,
        });
        assertEqual(okRes.status, 200, "Anonymous demo /api/generate-image 200");
        assertEqual(okRes.json?.demo, true, "demo=true when REPLICATE_API_TOKEN masked");
        assert(Array.isArray(okRes.json?.images) && okRes.json.images.length >= 2, "2 demo image URLs");

        const emptyRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.5.1" },
          body: API_FIXTURES.generateImagePayloads.emptyPrompt,
        });
        assertEqual(emptyRes.status, 400, "Empty prompt 400");

        const oversizedRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.5.1" },
          body: API_FIXTURES.generateImagePayloads.oversizedPrompt,
        });
        assertEqual(oversizedRes.status, 413, "Oversized prompt 413");
      },
    },
    {
      id: "t1:c55:thumbnail-critique-policy",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.6: /api/thumbnail-critique returns dev critique (200) or prod 503 and validates data URL / video URL (400)",
      checkCount: 1,
      async run() {
        const okRes = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.6.1" },
          body: API_FIXTURES.thumbnailCritiquePayloads.validDataUrl,
        });
        if (ctx.mode === "prod") {
          assertEqual(okRes.status, 503, "Prod mode 503 without vision keys");
        } else {
          assertEqual(okRes.status, 200, "Dev mode critique 200");
          assert(typeof okRes.json?.critique?.overallScore === "number", "overallScore present");
          assert(typeof okRes.json?.critique?.mobileReadability === "number", "mobileReadability present");
        }

        const badData = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.6.1" },
          body: API_FIXTURES.thumbnailCritiquePayloads.invalidDataUrl,
        });
        assertEqual(badData.status, 400, "Invalid imageDataUrl 400");

        const badUrl = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.6.1" },
          body: API_FIXTURES.thumbnailCritiquePayloads.invalidVideoUrl,
        });
        assertEqual(badUrl.status, 400, "Invalid videoUrl 400");
      },
    },
    {
      id: "t1:c55:rate-limit-429",
      tier: 1,
      feature: "contract-55",
      title: "Contract #55.7: /api/generate enforces per-tool daily free IP limit (429 + Retry-After on request #3)",
      checkCount: 1,
      async run() {
        const dedicatedIp = { "X-Forwarded-For": "10.99.99.55" };
        const payload = API_FIXTURES.generatePayloads.valid["title-generator"];

        const expectedFirstTwoStatus = ctx.mode === "prod" ? 503 : 200;

        const r1 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: dedicatedIp,
          body: payload,
        });
        assertEqual(r1.status, expectedFirstTwoStatus, "Request 1 status");

        const r2 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: dedicatedIp,
          body: payload,
        });
        assertEqual(r2.status, expectedFirstTwoStatus, "Request 2 status");

        const r3 = await apiRequest(ctx.baseUrl, "/api/generate", {
          method: "POST",
          headers: dedicatedIp,
          body: payload,
        });
        assertEqual(r3.status, 429, "Request 3 enforces 429 rate limit");
        assert(Boolean(r3.headers["retry-after"]), "Retry-After header present on 429");
      },
    },
  ];
}
