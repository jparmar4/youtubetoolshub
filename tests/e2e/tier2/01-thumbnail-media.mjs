import { createTinyPngBuffer, gotoTool, withPage } from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 2;
export const checkCount = 50;

const USAGE_STORAGE_KEY = "yt_tools_usage_v2";

async function runChecks(testId, steps) {
  for (let i = 0; i < steps.length; i++) {
    const [name, fn] = steps[i];
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`[${testId}][check ${i + 1}/${steps.length}: ${name}] ${msg}`, {
        cause: err,
      });
    }
  }
}

async function getStoredToolUsage(page, slug) {
  return page.evaluate(
    ({ key, toolSlug }) => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return 0;
        const parsed = JSON.parse(raw);
        return Number(parsed?.usage?.[toolSlug] ?? 0);
      } catch {
        return 0;
      }
    },
    { key: USAGE_STORAGE_KEY, toolSlug: slug },
  );
}

async function installClipboardRejectMock(page) {
  await page.addInitScript(() => {
    const rejectWrite = () =>
      Promise.reject(new DOMException("Blocked by test", "NotAllowedError"));
    if (navigator.clipboard) {
      try {
        Object.defineProperty(navigator.clipboard, "writeText", {
          configurable: true,
          value: rejectWrite,
        });
      } catch {
        navigator.clipboard.writeText = rejectWrite;
      }
    } else {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: rejectWrite },
      });
    }
  });
}

async function dispatchOversizedFile(page, selector, { name, type, size }) {
  await page.locator(selector).evaluate(
    (input, opts) => {
      const file = new File([new Uint8Array(1024)], opts.name, { type: opts.type });
      Object.defineProperty(file, "size", { value: opts.size });
      const dt = new DataTransfer();
      dt.items.add(file);
      Object.defineProperty(input, "files", {
        configurable: true,
        writable: true,
        value: dt.files,
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
      delete input.files;
    },
    { name, type, size },
  );
}

export function getTests(ctx) {
  const pngBuffer = createTinyPngBuffer({ width: 128, height: 72, twoTone: true, minBytes: 1500 });

  return [
    {
      id: "t2:youtube-thumbnail-downloader",
      tier: 2,
      feature: "youtube-thumbnail-downloader",
      title: "Thumbnail Downloader validates 10/11-char IDs, rejects evil URLs, handles maxres 404 & download proxy 500 (5 checks)",
      checkCount: 5,
      async run() {
        const evilRequests = [];
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
            const ws = page.locator(".studio-console-3d");

            await runChecks("t2:youtube-thumbnail-downloader", [
              [
                "whitespace-only submit shows invalid YouTube URL error",
                async () => {
                  await ws.getByLabel("YouTube Video or Shorts URL").fill("   ");
                  await ws.getByRole("button", { name: "Fetch Thumbnails" }).click();
                  await ws
                    .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "10-char ID fails while 11-char ID loads all 4 quality cards",
                async () => {
                  await ws.getByLabel("YouTube Video or Shorts URL").fill("dQw4w9WgXc");
                  await ws.getByRole("button", { name: "Fetch Thumbnails" }).click();
                  await ws
                    .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                    .waitFor({ state: "visible", timeout: 5_000 });

                  await ws
                    .getByLabel("YouTube Video or Shorts URL")
                    .fill(YOUTUBE_URLS.validVideos.standardId);
                  await ws.getByRole("button", { name: "Fetch Thumbnails" }).click();
                  for (const dim of ["1280x720", "640x480", "480x360", "320x180"]) {
                    await ws.getByText(dim, { exact: false }).first().waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "javascript: and non-YouTube URLs without ?v= fail without making evil requests",
                async () => {
                  for (const badInput of ["javascript:alert(1)", "https://evil.com/thumbnail.jpg"]) {
                    await ws.getByLabel("YouTube Video or Shorts URL").fill(badInput);
                    await ws.getByRole("button", { name: "Fetch Thumbnails" }).click();
                    await ws
                      .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                      .waitFor({ state: "visible", timeout: 5_000 });
                  }
                  assertEqual(evilRequests.length, 0, "Zero requests sent to evil.com");
                },
              ],
            ]);
          },
          {
            handlers: {
              extraRoutes: [
                {
                  pattern: "evil.com",
                  handler: async (route) => {
                    evilRequests.push(route.request().url());
                    await route.abort();
                  },
                },
              ],
            },
          },
        );

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
            const ws = page.locator(".studio-console-3d");

            await runChecks("t2:youtube-thumbnail-downloader:fallback-and-proxy", [
              [
                "maxresdefault 404 disables Maximum Resolution card and swaps to placeholder SVG",
                async () => {
                  await ws
                    .getByLabel("YouTube Video or Shorts URL")
                    .fill(YOUTUBE_URLS.validVideos.standardId);
                  await ws.getByRole("button", { name: "Fetch Thumbnails" }).click();

                  const unavailableBtn = ws.getByRole("button", { name: "Unavailable" });
                  await unavailableBtn.waitFor({ state: "visible", timeout: 8_000 });
                  assert(await unavailableBtn.isDisabled(), "Unavailable button must be disabled");

                  const maxresImg = ws.locator(
                    'img[alt="YouTube video thumbnail in Maximum Resolution quality (1280x720)"]',
                  );
                  const src = await maxresImg.getAttribute("src");
                  assertIncludes(src || "", "/placeholder-thumbnail.svg", "Fallback placeholder applied");

                  const enabledDownloads = ws.locator('a[href^="/api/download-image?url="]');
                  assert((await enabledDownloads.count()) >= 3, "Other thumbnail qualities remain enabled");
                },
              ],
              [
                "download proxy 500 response does not crash UI or throw pageerror",
                async () => {
                  const firstHref = await ws
                    .locator('a[href^="/api/download-image?url="]')
                    .first()
                    .getAttribute("href");
                  assert(firstHref, "Download href present");
                  const status = await page.evaluate(async (href) => {
                    const res = await fetch(href);
                    return res.status;
                  }, firstHref);
                  assertEqual(status, 500, "Stubbed download proxy returned 500");
                  await ws.getByRole("heading", { name: "Available Thumbnails" }).waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              extraRoutes: [
                {
                  pattern: /maxresdefault\.jpg/,
                  handler: async (route) => {
                    await route.fulfill({ status: 404, body: "Not Found" });
                  },
                },
              ],
              api: {
                "/api/download-image": {
                  status: 500,
                  body: { error: "Proxy upstream failed" },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-thumbnail-generator",
      tier: 2,
      feature: "youtube-thumbnail-generator",
      title: "Thumbnail Generator guards whitespace, extracts prose+JSON, rejects empty/malformed JSON & handles 429/503 (5 checks)",
      checkCount: 5,
      async run() {
        let generateCalls = 0;
        let apiResponse = { status: 200, body: { result: "[]" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-generator");

            await runChecks("t2:youtube-thumbnail-generator", [
              [
                "whitespace-only topic triggers inline error with zero /api/generate calls",
                async () => {
                  await page.getByLabel("Video Topic").fill("   \t ");
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page.getByText("Please enter a video topic").waitFor({ state: "visible" });
                  assertEqual(generateCalls, 0, "Zero API calls on whitespace topic");
                },
              ],
              [
                "empty/degenerate schema ({}, [{}]) errors without incrementing usage",
                async () => {
                  await page.getByLabel("Video Topic").fill("Camera lighting basics");
                  for (const badResult of ["{}", "[{}]", '[{"text":""}]']) {
                    apiResponse = { status: 200, body: { result: badResult } };
                    await page.getByRole("button", { name: "Generate Concepts" }).click();
                    await page
                      .getByText("No thumbnail ideas returned. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(
                      await getStoredToolUsage(page, "youtube-thumbnail-generator"),
                      0,
                      `Usage unchanged for ${badResult}`,
                    );
                  }
                },
              ],
              [
                "malformed JSON string surfaces parse error without incrementing usage",
                async () => {
                  apiResponse = { status: 200, body: { result: "{bad json" } };
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page
                    .getByText("Could not parse thumbnail ideas. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-thumbnail-generator"), 0);
                },
              ],
              [
                "HTTP 429 and 503 propagate server error without incrementing usage",
                async () => {
                  apiResponse = { status: 429, body: { error: "Too many AI requests" } };
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page.getByText("Too many AI requests").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-thumbnail-generator"), 0);

                  apiResponse = { status: 503, body: { error: "AI service unavailable" } };
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page.getByText("AI service unavailable").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-thumbnail-generator"), 0);
                },
              ],
              [
                "prose-wrapped JSON array extracts concepts cleanly and increments usage",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result:
                        'Here are ideas:\n[{"text":"STOP SCROLLING","color_suggestion":"Bright Red","trigger":"Urgency"}]',
                    },
                  };
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page.getByText("STOP SCROLLING").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-thumbnail-generator"), 1);
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/generate": async () => {
                  generateCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-ai-thumbnail-generator",
      tier: 2,
      feature: "youtube-ai-thumbnail-generator",
      title: "AI Thumbnail Generator guards whitespace, handles 413/empty/download-500, enforces cap & live API bounds (6 checks)",
      checkCount: 6,
      async run() {
        let genImageCalls = 0;
        let genImageResponse = { status: 200, body: { success: true, images: [] } };
        let downloadStatus = 200;

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");

            await runChecks("t2:youtube-ai-thumbnail-generator:ui", [
              [
                "whitespace-only prompt blocks submit with zero fetches",
                async () => {
                  await page.getByLabel("Describe Your Thumbnail").fill("   ");
                  await page.getByRole("button", { name: "Generate Thumbnails" }).click();
                  await page
                    .getByText("Please enter a description for your thumbnail")
                    .waitFor({ state: "visible" });
                  assertEqual(genImageCalls, 0, "Zero /api/generate-image calls");
                },
              ],
              [
                "server 413 oversized prompt displays error without incrementing usage",
                async () => {
                  genImageResponse = { status: 413, body: { error: "Prompt is too long" } };
                  await page.getByLabel("Describe Your Thumbnail").fill("A".repeat(2001));
                  await page.getByRole("button", { name: "Generate Thumbnails" }).click();
                  await page.getByText("Prompt is too long").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-ai-thumbnail-generator"), 0);
                },
              ],
              [
                "empty images / success:false payload errors without incrementing usage",
                async () => {
                  genImageResponse = { status: 200, body: { success: false, images: [] } };
                  await page.getByLabel("Describe Your Thumbnail").fill("Clean desk setup");
                  await page.getByRole("button", { name: "Generate Thumbnails" }).click();
                  await page
                    .getByText(/Failed to generate thumbnails/i)
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-ai-thumbnail-generator"), 0);
                },
              ],
              [
                "valid generation consumes cap (1) and second click opens LimitReachedModal",
                async () => {
                  genImageResponse = {
                    status: 200,
                    body: {
                      success: true,
                      demo: true,
                      images: [
                        "https://placehold.co/1280x720/111827/ffffff.png?text=Opt1",
                        "https://placehold.co/1280x720/1f2937/ffffff.png?text=Opt2",
                      ],
                    },
                  };
                  await page.getByRole("button", { name: "Generate Thumbnails" }).click();
                  await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
                    state: "visible",
                    timeout: 8_000,
                  });
                  assertEqual(await getStoredToolUsage(page, "youtube-ai-thumbnail-generator"), 1);

                  const callsBeforeSecond = genImageCalls;
                  await page.getByRole("button", { name: "Generate 2 More Options" }).click();
                  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 5_000 });
                  assertEqual(genImageCalls, callsBeforeSecond, "LimitReachedModal blocks 2nd fetch");
                  await page.keyboard.press("Escape").catch(() => {});
                  const closeBtn = page.getByRole("button", { name: /Close|Maybe Later|Cancel/i }).first();
                  if (await closeBtn.isVisible().catch(() => false)) {
                    await closeBtn.click();
                  }
                },
              ],
              [
                "/api/download-image 500 shows friendly download error without pageerror",
                async () => {
                  downloadStatus = 500;
                  await page.getByRole("button", { name: "Download Option 1" }).click();
                  await page
                    .getByText("Failed to download image. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/generate-image": async () => {
                  genImageCalls += 1;
                  return genImageResponse;
                },
                "/api/download-image": async () => {
                  if (downloadStatus >= 400) {
                    return { status: downloadStatus, body: { error: "Download failed" } };
                  }
                  return { status: 200, contentType: "image/png", body: pngBuffer };
                },
              },
            },
          },
        );

        await runChecks("t2:youtube-ai-thumbnail-generator:api", [
          [
            "live /api/generate-image rejects empty prompt (400), >2000 chars (413), and JSON null (400)",
            async () => {
              const xff = { "X-Forwarded-For": "10.22.1.3" };
              const emptyRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: xff,
                body: { prompt: "   " },
              });
              assertEqual(emptyRes.status, 400, "Whitespace prompt -> 400");

              const longRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: xff,
                body: { prompt: "A".repeat(2001) },
              });
              assertEqual(longRes.status, 413, "2001-char prompt -> 413");

              const nullRes = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: { ...xff, "Content-Type": "application/json" },
                body: "null",
              });
              assertEqual(nullRes.status, 400, "JSON null body -> 400");
            },
          ],
        ]);
      },
    },
    {
      id: "t2:youtube-ai-thumbnail-prompt",
      tier: 2,
      feature: "youtube-ai-thumbnail-prompt",
      title: "AI Thumbnail Prompt validates empty topic, rejects primitives, parses prose+JSON, resists ?topic= XSS & handles clipboard error (5 checks)",
      checkCount: 5,
      async run() {
        let apiCalls = 0;
        let apiResult = "[]";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            let dialogTriggered = false;
            page.on("dialog", () => {
              dialogTriggered = true;
            });

            await gotoTool(
              page,
              ctx.baseUrl,
              "youtube-ai-thumbnail-prompt",
              "?topic=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
            );

            await runChecks("t2:youtube-ai-thumbnail-prompt", [
              [
                "URL ?topic= XSS payload renders safely as input text and ?topic= empty preserves clean state",
                async () => {
                  const topicInput = page.locator(
                    'input[placeholder*="How I Made $10,000 in One Week with AI"]',
                  );
                  assertEqual(
                    await topicInput.inputValue(),
                    "<script>alert(1)</script>",
                    "XSS string stays inert text in input",
                  );
                  assertEqual(dialogTriggered, false, "No XSS dialog fired");

                  await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-prompt", "?topic=");
                  assertEqual(await topicInput.inputValue(), "", "Empty ?topic= keeps blank state");
                },
              ],
              [
                "whitespace-only topic triggers validation without API calls",
                async () => {
                  const topicInput = page.locator(
                    'input[placeholder*="How I Made $10,000 in One Week with AI"]',
                  );
                  await topicInput.fill("  \n ");
                  await page.getByRole("button", { name: "Generate AI Prompts" }).click();
                  await page.getByText("Please enter your video topic").waitFor({ state: "visible" });
                  assertEqual(apiCalls, 0, "Zero API calls on whitespace topic");
                },
              ],
              [
                "primitive and empty JSON strings (null/undefined/false/{}/[{}]) fail without usage increment",
                async () => {
                  const topicInput = page.locator(
                    'input[placeholder*="How I Made $10,000 in One Week with AI"]',
                  );
                  await topicInput.fill("Cabin survival documentary");
                  for (const bad of ["null", "undefined", "false", "{}", "[{}]"]) {
                    apiResult = bad;
                    await page.getByRole("button", { name: "Generate AI Prompts" }).click();
                    await page
                      .getByText("No prompts were returned. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(
                      await getStoredToolUsage(page, "youtube-ai-thumbnail-prompt"),
                      0,
                      `Usage stays 0 for ${bad}`,
                    );
                  }
                },
              ],
              [
                "prose-wrapped JSON array extracts prompt cleanly",
                async () => {
                  apiResult = 'Sure! [{"style":"Cinematic","prompt":"Neon studio lighting portrait, 8k"}]';
                  await page.getByRole("button", { name: "Generate AI Prompts" }).click();
                  await page
                    .getByText("Neon studio lighting portrait, 8k")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-ai-thumbnail-prompt"), 1);
                },
              ],
              [
                "clipboard write rejection triggers toast error without pageerror",
                async () => {
                  await page.getByRole("button", { name: /^Copy$/i }).first().click();
                  await page
                    .getByText(/Copy failed — your browser blocked clipboard access/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              api: {
                "/api/generate": async () => {
                  apiCalls += 1;
                  return { status: 200, body: { result: apiResult } };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-banner-logo-maker",
      tier: 2,
      feature: "youtube-banner-logo-maker",
      title: "Banner & Logo Maker enforces maxLength 24/42, handles empty/HTML text, minimal style & rapid redraws (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          let dialogFired = false;
          page.on("dialog", () => {
            dialogFired = true;
          });

          await gotoTool(page, ctx.baseUrl, "youtube-banner-logo-maker");
          const canvas = page.locator('canvas[aria-label="YouTube banner preview"]');
          await canvas.waitFor({ state: "visible" });

          const nameInput = page.getByLabel("Channel name");
          const taglineInput = page.getByLabel("Tagline");

          await runChecks("t2:youtube-banner-logo-maker", [
            [
              "channelName maxLength=24 and tagline maxLength=42 enforce character caps on typing",
              async () => {
                await nameInput.fill("");
                await nameInput.click();
                await nameInput.pressSequentially("ABCDEFGHIJKLMNOPQRSTUVWXYZ1234", { delay: 5 });
                assertEqual((await nameInput.inputValue()).length, 24, "Channel name capped at 24");

                await taglineInput.fill("");
                await taglineInput.click();
                await taglineInput.pressSequentially("1234567890".repeat(5), { delay: 2 });
                assertEqual((await taglineInput.inputValue()).length, 42, "Tagline capped at 42");
              },
            ],
            [
              "empty channelName and tagline draw fallback canvas without errors",
              async () => {
                await nameInput.fill("");
                await taglineInput.fill("");
                const dataUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
                assert(dataUrl.length > 1000, "Canvas renders fallback initials/text cleanly");
              },
            ],
            [
              "minimal layout style with empty tagline redraws canvas distinctly",
              async () => {
                await page.getByLabel("Layout style").selectOption("spotlight");
                const spotlightUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
                await page.getByLabel("Layout style").selectOption("minimal");
                const minimalUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
                assert(minimalUrl.length > 1000, "Minimal mode canvas non-blank");
                assert(minimalUrl !== spotlightUrl, "Minimal mode differs from spotlight");
              },
            ],
            [
              "HTML/XSS payload in channelName is capped and rendered inertly on banner & logo",
              async () => {
                await nameInput.fill("<img onerror=alert(1)>");
                const val = await nameInput.inputValue();
                assertEqual(val.length, 22, "Payload stored as plain text");
                assertEqual(dialogFired, false, "Zero XSS dialogs fired");
                const [logoDl] = await Promise.all([
                  page.waitForEvent("download"),
                  page.getByRole("button", { name: "Download Logo" }).click(),
                ]);
                assertEqual(logoDl.suggestedFilename(), "youtube-channel-logo.png");
              },
            ],
            [
              "rapid style & safe-area toggles + banner download complete cleanly",
              async () => {
                const styleSelect = page.getByLabel("Layout style");
                const guideBox = page.getByLabel("Show safe area guide");
                for (const s of ["stripes", "minimal", "spotlight", "stripes"]) {
                  await styleSelect.selectOption(s);
                  await guideBox.click();
                }
                const dims = await canvas.evaluate((el) => ({ w: el.width, h: el.height }));
                assertEqual(dims.w, 2560, "Banner canvas width stays 2560");
                assertEqual(dims.h, 1440, "Banner canvas height stays 1440");

                const [bannerDl] = await Promise.all([
                  page.waitForEvent("download"),
                  page.getByRole("button", { name: "Download Banner" }).click(),
                ]);
                assertEqual(bannerDl.suggestedFilename(), "youtube-channel-banner.png");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-thumbnail-feed-previewer",
      tier: 2,
      feature: "youtube-thumbnail-feed-previewer",
      title: "Thumbnail Feed Previewer tests 48/49-char cliff, 0B/MIME/>25MB uploads, broken URL fallback & Shorts/TV safe-zones (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-feed-previewer");
            const ws = page.locator(".studio-console-3d");

            const titleInput = ws.locator('input[placeholder="Enter your punchy video title..."]');
            const urlInput = ws.locator('input[placeholder="Or paste image URL..."]');
            const fileInput = ws.locator('input[type="file"]');

            await runChecks("t2:youtube-thumbnail-feed-previewer", [
              [
                "title length boundary 48 vs 49 chars toggles Mobile Cutoff Warning",
                async () => {
                  await titleInput.fill("A".repeat(48));
                  await ws.getByText("48 characters", { exact: true }).waitFor({ state: "visible" });
                  await ws.getByText("100% Fully Visible").waitFor({ state: "visible" });
                  assertEqual(await ws.getByText(/Mobile Cutoff Warning/i).count(), 0);

                  await ws.getByRole("button", { name: /Mobile Suggested/i }).click();
                  await ws
                    .getByText(/100% visible on smartphones without truncation/i)
                    .waitFor({ state: "visible" });

                  await titleInput.fill("A".repeat(49));
                  await ws.getByText("49 characters (Mobile Cutoff Warning)").waitFor({ state: "visible" });
                  await ws.getByText("Truncated after 2 Lines").waitFor({ state: "visible" });
                },
              ],
              [
                "0-byte PNG upload shows empty file error",
                async () => {
                  await fileInput.setInputFiles({
                    name: "empty.png",
                    mimeType: "image/png",
                    buffer: Buffer.alloc(0),
                  });
                  await ws
                    .getByText("The selected image file is empty (0 bytes).")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "non-image MIME file upload is rejected cleanly",
                async () => {
                  await fileInput.setInputFiles({
                    name: "notes.txt",
                    mimeType: "text/plain",
                    buffer: Buffer.from("not an image"),
                  });
                  await ws
                    .getByText("Please upload a valid image file (PNG, JPG, WebP, or GIF).")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                ">25MB file upload is rejected immediately without allocation crash",
                async () => {
                  await dispatchOversizedFile(page, '.studio-console-3d input[type="file"]', {
                    name: "huge.png",
                    type: "image/png",
                    size: 25 * 1024 * 1024 + 1,
                  });
                  await ws
                    .getByText("Image file exceeds 25 MB. Please choose a smaller file.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "empty and broken thumbnailUrl show Image Unavailable notice and placeholder SVG",
                async () => {
                  await urlInput.fill("");
                  await ws.getByText("Preview image could not load", { exact: true }).waitFor({ state: "visible" });
                  await ws.getByRole("button", { name: /Desktop Feed/i }).click();
                  const desktopImg = ws.locator('img[alt="Your Thumbnail Preview"]');
                  assertIncludes(
                    (await desktopImg.getAttribute("src")) || "",
                    "/placeholder-thumbnail.svg",
                    "Empty URL uses placeholder SVG",
                  );

                  await urlInput.fill("https://broken.invalid/missing.png");
                  await ws.getByText("Preview image could not load", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "Shorts 9:16 Safe-Zone and Smart TV mode with empty title render cleanly",
                async () => {
                  await titleInput.fill("");
                  await ws.getByRole("button", { name: /Shorts 9:16 Safe-Zone/i }).click();
                  await ws.getByText("Header Safe-Zone (12%)").waitFor({ state: "visible" });
                  await ws.getByText("Overlay Danger Zone (Captions & UI)").waitFor({ state: "visible" });

                  await ws.getByRole("button", { name: /Smart TV/i }).click();
                  await ws
                    .getByText("Living Room Smart TV (YouTube for Android TV / Apple TV)")
                    .waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              extraRoutes: [
                {
                  pattern: "broken.invalid",
                  handler: async (route) => {
                    await route.fulfill({ status: 404, body: "Missing" });
                  },
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-thumbnail-ab-test-calculator",
      tier: 2,
      feature: "youtube-thumbnail-ab-test-calculator",
      title: "Thumbnail A/B Test Calculator checks imp<=0, clicks>=imp, 0 CTR, tied CTRs, invalid strings & clipboard failure (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-ab-test-calculator");

          const impA = page.locator('input[placeholder="24500"]');
          const clicksA = page.locator('input[placeholder="1180"]');
          const impB = page.locator('input[placeholder="24200"]');
          const clicksB = page.locator('input[placeholder="1510"]');

          await runChecks("t2:youtube-thumbnail-ab-test-calculator", [
            [
              "impressions=0 and negative -10 show validation alert and hide verdict",
              async () => {
                await impA.fill("0");
                await page
                  .locator('[role="alert"]')
                  .filter({ hasText: /Impressions must be greater than 0/i })
                  .waitFor({ state: "visible" });
                assertEqual(await page.getByText("Relative CTR Lift").count(), 0, "Verdict hidden");

                await impA.fill("-10");
                await page
                  .locator('[role="alert"]')
                  .filter({ hasText: /Enter valid numeric impressions and clicks/i })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "clicks > impressions (101 vs 100) errors while clicks === impressions (100/100) yields 100% CTR",
              async () => {
                await impA.fill("100");
                await clicksA.fill("101");
                await page
                  .locator('[role="alert"]')
                  .filter({ hasText: /cannot exceed impressions/i })
                  .waitFor({ state: "visible" });

                await clicksA.fill("100");
                await page.getByText("100% CTR").first().waitFor({ state: "visible" });
              },
            ],
            [
              "clicks=0 for both variants yields 0% CTR, 0% confidence & Inconclusive without NaN",
              async () => {
                await impA.fill("1000");
                await clicksA.fill("0");
                await impB.fill("1000");
                await clicksB.fill("0");

                await page.getByText("0% Statistical Confidence").waitFor({ state: "visible" });
                await page.getByText("Inconclusive Difference").waitFor({ state: "visible" });
                const bodyText = await page.locator("main").innerText();
                assert(!/\bNaN\b/.test(bodyText), "No NaN rendered on zero clicks");
              },
            ],
            [
              "identical non-zero CTRs (250/5000 vs 250/5000) yield 0% confidence without NaN",
              async () => {
                await impA.fill("5000");
                await clicksA.fill("250");
                await impB.fill("5000");
                await clicksB.fill("250");

                await page.getByText("0% Statistical Confidence").waitFor({ state: "visible" });
                await page.getByText("Inconclusive Difference").waitFor({ state: "visible" });
                const bodyText = await page.locator("main").innerText();
                assert(!/\bNaN\b/.test(bodyText), "No NaN rendered on tied CTRs");
              },
            ],
            [
              "scientific notation (1e2), Infinity, and >1e12 trigger validation error",
              async () => {
                for (const invalidVal of ["1e2", "Infinity", "1000000000001"]) {
                  await impA.fill(invalidVal);
                  await page
                    .locator('[role="alert"]')
                    .filter({ hasText: /Enter valid numeric impressions and clicks/i })
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "clipboard write rejection on Copy Report shows toast error without pageerror",
              async () => {
                await impA.fill("24500");
                await clicksA.fill("1180");
                await page.getByRole("button", { name: "Copy Report" }).click();
                await page
                  .getByText("Copy failed — your browser blocked clipboard access.")
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:thumbnail-critique",
      tier: 2,
      feature: "thumbnail-critique",
      title: "Thumbnail Critique rejects 0B/MIME/>20MB uploads, tests 4/5 word cliff, incomplete AI & 413 fallback (6 checks)",
      checkCount: 6,
      async run() {
        let critiqueCalls = 0;
        let critiqueResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "thumbnail-critique");
            const ws = page.locator(".studio-console-3d");
            const fileInput = ws.locator('input[type="file"]');

            await runChecks("t2:thumbnail-critique", [
              [
                "0-byte image upload is rejected",
                async () => {
                  await fileInput.setInputFiles({
                    name: "zero.png",
                    mimeType: "image/png",
                    buffer: Buffer.alloc(0),
                  });
                  await ws
                    .getByText("The selected file is empty (0 bytes). Please upload a valid PNG, JPG, or WebP image.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "bad MIME type (.txt) upload is rejected",
                async () => {
                  await fileInput.setInputFiles({
                    name: "notes.txt",
                    mimeType: "text/plain",
                    buffer: Buffer.from("plain text"),
                  });
                  await ws
                    .getByText("Please upload a PNG, JPG, or WebP image file.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                ">20MB synthetic file is rejected client-side with zero API calls",
                async () => {
                  await dispatchOversizedFile(page, '.studio-console-3d input[type="file"]', {
                    name: "huge.png",
                    type: "image/png",
                    size: 20 * 1024 * 1024 + 1,
                  });
                  await ws
                    .getByText("Image file is over 20 MB. Choose a smaller file.")
                    .waitFor({ state: "visible" });
                  assertEqual(critiqueCalls, 0, "Zero API calls for >20MB image");
                },
              ],
              [
                "incomplete AI critique response shows error without incrementing usage",
                async () => {
                  await fileInput.setInputFiles({
                    name: "valid-thumb.png",
                    mimeType: "image/png",
                    buffer: pngBuffer,
                  });
                  await ws.getByText(/Ready: valid-thumb\.png/i).waitFor({ state: "visible" });

                  critiqueResponse = {
                    status: 200,
                    body: { critique: { overallScore: null } },
                  };
                  await ws.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
                  await ws
                    .getByText("Received an incomplete critique response. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "thumbnail-critique"), 0);
                },
              ],
              [
                "HTTP 413 with empty body shows size fallback message without incrementing usage",
                async () => {
                  critiqueResponse = { status: 413, body: {} };
                  await ws.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
                  await ws
                    .getByText("Thumbnail image is too large to analyze. Try a smaller image.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "thumbnail-critique"), 0);
                },
              ],
              [
                "overlay word count boundary 4 words (Optimal) vs 5 words (Text Overload Warning)",
                async () => {
                  critiqueResponse = {
                    status: 200,
                    body: {
                      critique: {
                        overallScore: 84,
                        mobileReadability: 88,
                        detectedTextWords: 4,
                        redundancyAlert: false,
                        redundancyExplanation: "Clean synergy.",
                        whatWorks: ["Sharp focal subject"],
                        highImpactFixes: ["Keep bold contrast"],
                      },
                    },
                  };
                  await ws.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
                  await ws.getByText("(Optimal <=4 words)").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await ws.getByText(/Text Overload Warning/i).count(), 0);

                  critiqueResponse = {
                    status: 200,
                    body: {
                      critique: {
                        overallScore: 72,
                        mobileReadability: 65,
                        detectedTextWords: 5,
                        redundancyAlert: false,
                        redundancyExplanation: "Too dense.",
                        whatWorks: ["Good colors"],
                        highImpactFixes: ["Trim words"],
                      },
                    },
                  };
                  await ws.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
                  await ws
                    .getByText("Text Overload Warning (5 words detected)")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              api: {
                "/api/thumbnail-critique": async () => {
                  critiqueCalls += 1;
                  return critiqueResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:ab-packaging-studio",
      tier: 2,
      feature: "ab-packaging-studio",
      title: "A/B Packaging Studio guards empty topic, rejects bad JSON, parses prose+JSON, checks 58/59-char cliff, 429/503 & clipboard (6 checks)",
      checkCount: 6,
      async run() {
        let genCalls = 0;
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "ab-packaging-studio");
            const ws = page.locator(".studio-console-3d");

            const topicInput = ws.getByLabel("Video Topic or Working Title");
            const submitBtn = ws.getByRole("button", { name: /Generate 3 Test & Compare Variants/i });

            await runChecks("t2:ab-packaging-studio", [
              [
                "whitespace-only topic shows validation error with zero fetches",
                async () => {
                  await topicInput.fill("   ");
                  await submitBtn.click();
                  await ws
                    .getByText("Enter a video topic or working title to generate 3 packaging variants.")
                    .waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank topic");
                },
              ],
              [
                "degenerate/empty-title JSON ({}, [{title:''}], 'not json') errors without usage increment",
                async () => {
                  await topicInput.fill("Desk setup teardown");
                  for (const bad of ["{}", '[{"title":""}]', "not json"]) {
                    genResponse = { status: 200, body: { result: bad } };
                    await submitBtn.click();
                    await ws
                      .getByText("AI returned an unexpected format. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "ab-packaging-studio"), 0);
                  }
                },
              ],
              [
                "HTTP 429 and 503 surface server error without incrementing usage",
                async () => {
                  genResponse = { status: 429, body: { error: "Too many packaging requests" } };
                  await submitBtn.click();
                  await ws.getByText("Too many packaging requests").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "ab-packaging-studio"), 0);

                  genResponse = { status: 503, body: { error: "AI backend offline" } };
                  await submitBtn.click();
                  await ws.getByText("AI backend offline").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "ab-packaging-studio"), 0);
                },
              ],
              [
                "prose-wrapped JSON array extracts variants cleanly",
                async () => {
                  const title58 = "A".repeat(58);
                  const title59 = "B".repeat(59);
                  genResponse = {
                    status: 200,
                    body: {
                      result: `Options:\n${JSON.stringify([
                        {
                          framework: "Curiosity Gap",
                          title: title58,
                          thumbnailTextOverlay: "STOP",
                          visualDirection: "Close-up",
                          aiImagePrompt: "Neon desk prompt",
                          psychologyWhy: "Creates tension",
                        },
                        {
                          framework: "Outcome & Proof",
                          title: title59,
                          thumbnailTextOverlay: "2X CTR",
                          visualDirection: "Split frame",
                          aiImagePrompt: "Studio lighting prompt",
                          psychologyWhy: "Shows proof",
                        },
                      ])}\nEnjoy!`,
                    },
                  };
                  await submitBtn.click();
                  await ws
                    .getByRole("heading", { name: "3-Column YouTube Feed Comparison Grid" })
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "mobile title-length badge switches emerald (58 chars) to amber (59 chars)",
                async () => {
                  const badge58 = ws.locator("span", { hasText: "58 chars" }).first();
                  const badge59 = ws.locator("span", { hasText: "59 chars" }).first();
                  await badge58.waitFor({ state: "visible" });
                  await badge59.waitFor({ state: "visible" });
                  assertIncludes((await badge58.getAttribute("class")) || "", "bg-emerald-50", "58 chars safe");
                  assertIncludes((await badge59.getAttribute("class")) || "", "bg-amber-50", "59 chars warning");
                },
              ],
              [
                "clipboard write rejection shows toast.error cleanly without pageerror",
                async () => {
                  await ws.getByRole("button", { name: "Copy AI Image Prompt" }).first().click();
                  await page
                    .getByText(/Copy failed — your browser blocked clipboard access/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/generate": async () => {
                  genCalls += 1;
                  return genResponse;
                },
              },
            },
          },
        );
      },
    },
  ];
}
