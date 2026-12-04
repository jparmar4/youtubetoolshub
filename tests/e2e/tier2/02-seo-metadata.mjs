import fs from "node:fs";
import { gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { CSV_INJECTION_PAYLOADS, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 2;
export const checkCount = 45;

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

async function readDownloadUtf8(download) {
  const filePath = await download.path();
  assert(filePath, "Expected Playwright download path to exist");
  return fs.readFileSync(filePath, "utf8");
}

export function getTests(ctx) {
  return [
    {
      id: "t2:youtube-title-generator",
      tier: 2,
      feature: "youtube-title-generator",
      title: "Title Generator guards whitespace, rejects bad schemas, clamps scores, tests 60/61-char cliff, CSV injection & clipboard (6 checks)",
      checkCount: 6,
      async run() {
        let genCalls = 0;
        let genResult = "[]";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            const ws = page.locator(".studio-console-3d");

            const topicInput = ws.getByLabel("Video Topic (Be Specific)");
            const submitBtn = ws.getByRole("button", { name: "Generate Professional Titles" });

            await runChecks("t2:youtube-title-generator", [
              [
                "whitespace-only topic triggers validation without API call",
                async () => {
                  await topicInput.fill("  \t ");
                  await submitBtn.click();
                  await ws.getByText("Please enter a video topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on whitespace topic");
                },
              ],
              [
                "wrong-schema ({}) and empty object array ([{}]) fail without incrementing usage",
                async () => {
                  await topicInput.fill("4K editing workflow");
                  genResult = "{}";
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Invalid data format received.").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-generator"), 0);

                  genResult = "[{}]";
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws
                    .getByText("No valid titles were returned. Please try again.")
                    .waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-generator"), 0);
                },
              ],
              [
                "score boundary clamping (-5->0, 150->100, 'bad'->85) renders without NaN",
                async () => {
                  const title60 = "A".repeat(60);
                  const title61 = "B".repeat(61);
                  genResult = JSON.stringify([
                    { title: title60, score: -5, method: "EdgeLow", why: "Low clamp" },
                    { title: title61, score: 150, method: "EdgeHigh", why: "High clamp" },
                    { title: CSV_INJECTION_PAYLOADS[0], score: "bad", method: "BadScore", why: "Fallback 85" },
                    { title: CSV_INJECTION_PAYLOADS[1], score: 91, method: "PlusPayload", why: "CSV check" },
                  ]);
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Generated Titles (4)").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("0", { exact: true }).first().waitFor({ state: "visible" });
                  await ws.getByText("100", { exact: true }).first().waitFor({ state: "visible" });
                  await ws.getByText("85", { exact: true }).first().waitFor({ state: "visible" });
                  const bodyText = await page.locator("main").innerText();
                  assert(!/\bNaN\b/.test(bodyText), "No NaN score rendered");
                },
              ],
              [
                "mobile truncation boundary 60 chars (Mobile Safe) vs 61 chars (Truncates on Mobile)",
                async () => {
                  await ws.getByText("60 chars ✓ Mobile Safe").waitFor({ state: "visible" });
                  await ws.getByText("61 chars ⚠ Truncates on Mobile").waitFor({ state: "visible" });
                },
              ],
              [
                "CSV export neutralizes formula injection payloads with leading single quote",
                async () => {
                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    ws.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  const csvText = await readDownloadUtf8(csvDl);
                  assertIncludes(csvText, "'=CMD|' /C calc'!A0", "Escapes leading = payload");
                  assertIncludes(csvText, "'+1+1", "Escapes leading + payload");
                },
              ],
              [
                "clipboard rejection on Copy All triggers toast error without pageerror",
                async () => {
                  await ws.getByRole("button", { name: "Copy All" }).click();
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
                  genCalls += 1;
                  return { status: 200, body: { result: genResult } };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-description-generator",
      tier: 2,
      feature: "youtube-description-generator",
      title: "Description Generator guards whitespace, rejects poisoned literals, preserves [0:00] prose, formats JSON & handles 503/clipboard (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-description-generator");
            const ws = page.locator(".studio-console-3d");

            const topicInput = ws.getByLabel("Video Topic / Summary");
            const submitBtn = ws.getByRole("button", { name: "Generate Description" });

            await runChecks("t2:youtube-description-generator", [
              [
                "whitespace-only topic triggers validation with zero fetches",
                async () => {
                  await topicInput.fill("   ");
                  await submitBtn.click();
                  await ws.getByText("Please enter a video topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank topic");
                },
              ],
              [
                "poisoned AI literals (null, undefined, NaN, Infinity, [object Object], 1e2, {}, []) fail cleanly",
                async () => {
                  await topicInput.fill("DaVinci Resolve color workflow");
                  for (const bad of [
                    "null",
                    "undefined",
                    "NaN",
                    "Infinity",
                    "[object Object]",
                    "1e2",
                    "{}",
                    "[]",
                  ]) {
                    apiResponse = { status: 200, body: { result: bad } };
                    await Promise.all([
                      page.waitForResponse((r) => r.url().includes("/api/generate")),
                      submitBtn.click(),
                    ]);
                    await ws
                      .getByText("AI returned an empty description. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(
                      await getStoredToolUsage(page, "youtube-description-generator"),
                      0,
                      `Usage stays 0 for ${bad}`,
                    );
                  }
                },
              ],
              [
                "HTTP 503 propagates error without incrementing usage",
                async () => {
                  apiResponse = { status: 503, body: { error: "Description AI unavailable" } };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Description AI unavailable").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-description-generator"), 0);
                },
              ],
              [
                "plain text starting with [0:00] timestamp renders as prose rather than failing JSON parse",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: { result: "[0:00] Intro\n[1:20] Setup\n[3:45] Export Settings" },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("[0:00] Intro").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("[1:20] Setup").waitFor({ state: "visible" });
                },
              ],
              [
                "structured JSON formats sections and rejected clipboard handles error without pageerror",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        hook: "Master DaVinci Resolve in 10 minutes.",
                        video_summary: "Step-by-step color workflow.",
                        timestamps: [{ time: "0:00", title: "Color Space Setup" }],
                        key_points: ["Use node trees"],
                        hashtags: ["#DaVinciResolve", "#ColorGrading"],
                      }),
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("TIMESTAMPS:").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("KEY TAKEAWAYS:").waitFor({ state: "visible" });
                  await ws.getByText("#DaVinciResolve #ColorGrading").waitFor({ state: "visible" });

                  await ws.getByRole("button", { name: /^Copy$/i }).click();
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
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-tag-generator",
      tier: 2,
      feature: "youtube-tag-generator",
      title: "Tag Generator guards whitespace, rejects empty schemas, checks 500/501-char cliff, CSV injection, legacy shortTags & 429 (6 checks)",
      checkCount: 6,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-tag-generator");
            const ws = page.locator(".studio-console-3d");
            const topicInput = ws.getByLabel("Video Topic or Title");
            const submitBtn = ws.getByRole("button", { name: "Generate Tags" });

            await runChecks("t2:youtube-tag-generator", [
              [
                "whitespace-only topic triggers validation with zero fetches",
                async () => {
                  await topicInput.fill("  ");
                  await submitBtn.click();
                  await ws.getByText("Please enter a video topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank topic");
                },
              ],
              [
                "wrong-schema array ([]) and empty object ({}) reject without incrementing usage",
                async () => {
                  await topicInput.fill("Sony ZV-E10 settings");
                  for (const bad of ["[]", "{}"]) {
                    apiResponse = { status: 200, body: { result: bad } };
                    await Promise.all([
                      page.waitForResponse((r) => r.url().includes("/api/generate")),
                      submitBtn.click(),
                    ]);
                    await ws
                      .getByText("AI returned an invalid or empty tag set. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "youtube-tag-generator"), 0);
                  }
                },
              ],
              [
                "HTTP 429 rate limit surfaces error without incrementing usage",
                async () => {
                  apiResponse = { status: 429, body: { error: "Rate limit exceeded" } };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Rate limit exceeded").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-tag-generator"), 0);
                },
              ],
              [
                "500-char boundary (green) vs 501-char overflow (amber) badge styles",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: { result: JSON.stringify({ primaryTags: ["a".repeat(500)] }) },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  const badge500 = ws.getByText("500 / 500 characters");
                  await badge500.waitFor({ state: "visible", timeout: 8_000 });
                  assertIncludes((await badge500.getAttribute("class")) || "", "bg-green-100", "500 chars is green");

                  // 498 + ", " (2) + "b" (1) = 501 chars
                  apiResponse = {
                    status: 200,
                    body: { result: JSON.stringify({ primaryTags: ["a".repeat(498), "b"] }) },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  const badge501 = ws.getByText("501 / 500 characters");
                  await badge501.waitFor({ state: "visible", timeout: 8_000 });
                  assertIncludes((await badge501.getAttribute("class")) || "", "bg-amber-100", "501 chars is amber");
                },
              ],
              [
                "CSV export neutralizes formula injection tags (=, @, +, -)",
                async () => {
                  // Reset daily free:2 usage cap consumed by check 4 so checks 5 & 6 can submit cleanly
                  await page.evaluate((key) => window.localStorage.removeItem(key), USAGE_STORAGE_KEY);
                  await gotoTool(page, ctx.baseUrl, "youtube-tag-generator");
                  await topicInput.fill("Sony ZV-E10 settings");

                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        primaryTags: ["=SUM(A1:A2)", "@EVIL", "+1+1", "-1+1"],
                      }),
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Generated 4 tags").waitFor({ state: "visible", timeout: 8_000 });
                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    ws.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  const csvText = await readDownloadUtf8(csvDl);
                  assertIncludes(csvText, "'=SUM(A1:A2)", "Neutralizes = tag");
                  assertIncludes(csvText, "'@EVIL", "Neutralizes @ tag");
                  assertIncludes(csvText, "'+1+1", "Neutralizes + tag");
                  assertIncludes(csvText, "'-1+1", "Neutralizes - tag");
                },
              ],
              [
                "prose-wrapped JSON filters blank/non-string tags and supports legacy shortTags fallback",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result:
                        'Here are tags:\n{"primaryTags":["","  ",123,"clean tag"],"shortTags":["legacy tag"]}',
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Generated 2 tags").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("clean tag", { exact: true }).waitFor({ state: "visible" });
                  await ws.getByText("legacy tag", { exact: true }).waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              api: {
                "/api/generate": async () => {
                  genCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-tag-extractor",
      tier: 2,
      feature: "youtube-tag-extractor",
      title: "Tag Extractor guards bad URLs, sanitizes .env/key errors, handles 0 tags, isDemo/fallback, bad dates & CSV injection (6 checks)",
      checkCount: 6,
      async run() {
        let extractCalls = 0;
        let apiResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            const ws = page.locator(".studio-console-3d");
            const urlInput = ws.getByLabel("YouTube Video URL");
            const submitBtn = ws.getByRole("button", { name: "Extract Tags" });

            await runChecks("t2:youtube-tag-extractor", [
              [
                "empty and invalid URLs trigger validation with zero /api/extract-tags calls",
                async () => {
                  for (const bad of ["  ", "not-a-youtube-url"]) {
                    await urlInput.fill(bad);
                    await submitBtn.click();
                    await ws
                      .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                      .waitFor({ state: "visible" });
                  }
                  assertEqual(extractCalls, 0, "Zero API calls for invalid URLs");
                },
              ],
              [
                "500 error containing .env.local and YOUTUBE_API_KEY is sanitized in UI",
                async () => {
                  await urlInput.fill(YOUTUBE_URLS.validVideos.standard);
                  apiResponse = {
                    status: 500,
                    body: { error: "Missing YOUTUBE_API_KEY in .env.local" },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    submitBtn.click(),
                  ]);
                  await ws
                    .getByText("Live tag lookup is temporarily unavailable. Please try again later.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  const bodyText = await page.locator("main").innerText();
                  assert(!bodyText.includes(".env.local"), "Must not expose .env.local");
                  assert(!bodyText.includes("YOUTUBE_API_KEY"), "Must not expose key name");
                },
              ],
              [
                "success:true with tags:[] renders No Tags Found panel",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      success: true,
                      tags: [],
                      videoInfo: {
                        videoTitle: "Untagged Video",
                        channelTitle: "Quiet Creator",
                        publishedAt: "2026-01-15T10:00:00Z",
                      },
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    submitBtn.click(),
                  ]);
                  await ws.getByRole("heading", { name: "No Tags Found" }).waitFor({
                    state: "visible",
                    timeout: 8_000,
                  });
                },
              ],
              [
                "isDemo:true and fallback:true render respective degraded banners",
                async () => {
                  apiResponse = {
                    status: 503,
                    body: { success: false, isDemo: true },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    submitBtn.click(),
                  ]);
                  await ws
                    .getByRole("heading", { name: "Live Tag Lookup Temporarily Unavailable" })
                    .waitFor({ state: "visible", timeout: 8_000 });

                  apiResponse = {
                    status: 200,
                    body: {
                      success: true,
                      fallback: true,
                      tags: [],
                      videoInfo: {
                        videoTitle: "Public Preview",
                        channelTitle: "Creator",
                        publishedAt: "",
                      },
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    submitBtn.click(),
                  ]);
                  await ws
                    .getByRole("heading", { name: "Video Details Loaded (Tag Lookup Unavailable)" })
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "invalid publishedAt date renders card without 'Invalid Date'",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      success: true,
                      tags: ['=HYPERLINK("http://evil","click")', "seo tag"],
                      videoInfo: {
                        videoTitle: "Date Resilience Video",
                        channelTitle: "Test Channel",
                        publishedAt: "not-a-date",
                      },
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    submitBtn.click(),
                  ]);
                  await ws.getByText("Date Resilience Video").waitFor({ state: "visible", timeout: 8_000 });
                  const bodyText = await page.locator("main").innerText();
                  assert(!bodyText.includes("Invalid Date"), "Must not render Invalid Date");
                },
              ],
              [
                "CSV export neutralizes formula injection in extracted tags",
                async () => {
                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    ws.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  const csvText = await readDownloadUtf8(csvDl);
                  assertIncludes(csvText, "'=HYPERLINK", "Escapes formula hyperlink in CSV");
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/extract-tags": async () => {
                  extractCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-timestamp-generator",
      tier: 2,
      feature: "youtube-timestamp-generator",
      title: "Timestamp Generator checks whitespace, interval blur clamping, 2/3-chapter & 9s/10s gap boundaries, sorting & clipboard (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-timestamp-generator");

            const chaptersBox = page.getByLabel("Chapter titles");
            const intervalBox = page.getByLabel("Default interval (minutes)");
            const generateBtn = page.getByRole("button", { name: "Generate Timestamps" });

            await runChecks("t2:youtube-timestamp-generator", [
              [
                "whitespace-only chapters shows empty chapters validation error",
                async () => {
                  await chaptersBox.fill("   \n  ");
                  await generateBtn.click();
                  await page
                    .getByText("Enter at least one chapter title before generating timestamps.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "interval blurs clamp 0/-5 -> 1, 999 -> 120, and empty -> 2",
                async () => {
                  await intervalBox.fill("0");
                  await intervalBox.blur();
                  assertEqual(await intervalBox.inputValue(), "1", "0 clamps to 1");

                  await intervalBox.fill("-5");
                  await intervalBox.blur();
                  assertEqual(await intervalBox.inputValue(), "1", "-5 clamps to 1");

                  await intervalBox.fill("999");
                  await intervalBox.blur();
                  assertEqual(await intervalBox.inputValue(), "120", "999 clamps to 120");

                  await intervalBox.fill("");
                  await intervalBox.blur();
                  assertEqual(await intervalBox.inputValue(), "2", "Empty resets to 2");
                },
              ],
              [
                "chapter count minimum boundary: 2 chapters warns, 3 chapters clears warning",
                async () => {
                  await chaptersBox.fill("0:00 Intro\n0:20 Main");
                  await generateBtn.click();
                  await page
                    .getByText("YouTube requires at least 3 chapters in ascending order for clickable chapters.")
                    .waitFor({ state: "visible" });

                  await chaptersBox.fill("0:00 Intro\n0:20 Main\n0:40 Outro");
                  await generateBtn.click();
                  assertEqual(
                    await page.getByText(/at least 3 chapters/i).count(),
                    0,
                    "3 chapters clears minimum-chapter warning",
                  );
                },
              ],
              [
                "10-second gap boundary: 9s gap warns while 10s gap clears warning",
                async () => {
                  await chaptersBox.fill("0:00 Intro\n0:09 Short\n0:20 End");
                  await generateBtn.click();
                  await page
                    .getByText("Adjacent chapters must be at least 10 seconds apart for YouTube to display them.")
                    .waitFor({ state: "visible" });

                  await chaptersBox.fill("0:00 Intro\n0:10 OkGap\n0:20 End");
                  await generateBtn.click();
                  assertEqual(
                    await page.getByText(/at least 10 seconds apart/i).count(),
                    0,
                    "10s gap clears gap warning",
                  );
                },
              ],
              [
                "out-of-order timestamps auto-sort and invalid seconds (01:60) fall back cleanly without NaN",
                async () => {
                  await chaptersBox.fill("02:00 Second\n00:00 First\n01:60 BadSec");
                  await generateBtn.click();
                  await page
                    .getByText(/automatically sorted chronologically/i)
                    .waitFor({ state: "visible" });
                  const preText = await page.locator("pre").first().innerText();
                  assert(!preText.includes("NaN"), "Must not output NaN timestamp");
                  assertIncludes(preText, "00:00 First\n02:00 Second", "Chronological order restored");
                  assertIncludes(preText, "04:00 01:60 BadSec", "Invalid seconds treated as plain chapter title");
                },
              ],
              [
                "clipboard write rejection on Copy timestamps shows toast error without pageerror",
                async () => {
                  await page.getByRole("button", { name: "Copy timestamps" }).click();
                  await page
                    .getByText(/Copy failed — your browser blocked clipboard access/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
            ]);
          },
          { allowConsoleErrors: true },
        );
      },
    },
    {
      id: "t2:youtube-transcript-downloader",
      tier: 2,
      feature: "youtube-transcript-downloader",
      title: "Transcript Downloader guards bad URLs, rejects empty lines, renders chapters badge, clamps SRT, escapes CSV & handles 503/clipboard (6 checks)",
      checkCount: 6,
      async run() {
        let txResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader");
            const ws = page.locator(".studio-console-3d");

            const urlInput = ws.locator('input[placeholder*="dQw4w9WgXcQ"]');
            const submitBtn = ws.getByRole("button", { name: "Extract Transcript" });

            await runChecks("t2:youtube-transcript-downloader", [
              [
                "empty and invalid URL display exact validation errors",
                async () => {
                  await urlInput.fill("");
                  await submitBtn.click();
                  await ws
                    .getByText("Please paste a YouTube video URL or ID.")
                    .waitFor({ state: "visible" });

                  await urlInput.fill("invalid!");
                  await submitBtn.click();
                  await ws.getByText(/Invalid YouTube URL/i).waitFor({ state: "visible" });
                },
              ],
              [
                "empty or malformed lines ([] / [{}]) display Could not extract transcript",
                async () => {
                  await urlInput.fill(YOUTUBE_URLS.validVideos.standard);
                  for (const badLines of [[], [{}]]) {
                    txResponse = {
                      status: 200,
                      body: { success: true, videoId: "dQw4w9WgXcQ", lines: badLines },
                    };
                    await submitBtn.click();
                    await ws
                      .getByText("Could not extract transcript for this video URL.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                  }
                },
              ],
              [
                "HTTP 503 displays extraction error cleanly",
                async () => {
                  txResponse = {
                    status: 503,
                    body: { error: "Transcript service temporarily unavailable" },
                  };
                  await submitBtn.click();
                  await ws
                    .getByText("Transcript service temporarily unavailable")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "source:description-chapters renders Description Chapters Only amber badge & notice",
                async () => {
                  txResponse = {
                    status: 200,
                    body: {
                      success: true,
                      videoId: "dQw4w9WgXcQ",
                      title: "Chapters Fallback Video",
                      channel: "Creator Lab",
                      duration: "02:00",
                      durationSeconds: 120,
                      source: "description-chapters",
                      notice: "Captions disabled — showing description chapters.",
                      lines: [
                        { start: "0:00", seconds: -1, text: "=CMD|'/C calc'!A0" },
                        { start: "0:30", seconds: 30, text: "Chapter two explanation" },
                      ],
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Description Chapters Only").waitFor({ state: "visible", timeout: 8_000 });
                  await ws
                    .getByText("Captions disabled — showing description chapters.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "negative seconds clamp to 00:00:00,000 in SRT and CSV neutralizes formula injection",
                async () => {
                  await ws.getByRole("button", { name: "SRT Format" }).click();
                  const srtPre = await ws.locator("pre").first().innerText();
                  assert(!srtPre.includes("-00:"), "SRT must never contain negative timestamps");
                  assertIncludes(srtPre, "00:00:00,000 -->", "Negative seconds clamped to 00:00:00,000");

                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    ws.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  const csvText = await readDownloadUtf8(csvDl);
                  assertIncludes(csvText, "'=CMD|'/C calc'!A0", "Escapes formula injection in CSV");
                },
              ],
              [
                "clipboard rejection on Copy Chapters shows toast error without pageerror",
                async () => {
                  await ws.getByRole("button", { name: "Copy Chapters" }).click();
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
                "/api/transcript": async () => txResponse,
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-video-summary-generator",
      tier: 2,
      feature: "youtube-video-summary-generator",
      title: "Video Summary Generator validates blank inputs, bypasses /api/transcript with custom text, short-circuits 404, rejects empty AI & clipboard (5 checks)",
      checkCount: 5,
      async run() {
        let txCalls = 0;
        let genCalls = 0;
        let txResponse = { status: 404, body: { error: "Transcript not found" } };
        let genResponse = { status: 200, body: { result: "" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-video-summary-generator");

            const urlInput = page.locator('input[placeholder="https://www.youtube.com/watch?v=..."]');
            const submitBtn = page.getByRole("button", { name: "Generate AI Video Summary" });

            await runChecks("t2:youtube-video-summary-generator", [
              [
                "invalid URL AND empty custom transcript fails client-side with zero fetches",
                async () => {
                  await urlInput.fill("not-a-valid-url");
                  await submitBtn.click();
                  await page
                    .getByText("Enter a valid YouTube URL (or paste custom transcript text below) to generate a summary.")
                    .waitFor({ state: "visible" });
                  assertEqual(txCalls, 0, "Zero /api/transcript calls");
                  assertEqual(genCalls, 0, "Zero /api/generate calls");
                },
              ],
              [
                "/api/transcript 404 short-circuits /api/generate",
                async () => {
                  await urlInput.fill(YOUTUBE_URLS.validVideos.standard);
                  txResponse = { status: 404, body: { error: "Captions disabled for video" } };
                  await submitBtn.click();
                  await page
                    .getByText("Captions disabled for video")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(txCalls, 1, "/api/transcript called once");
                  assertEqual(genCalls, 0, "/api/generate skipped on transcript failure");
                },
              ],
              [
                "custom transcript bypasses /api/transcript even when URL is invalid, and empty AI result errors without usage increment",
                async () => {
                  await urlInput.fill("not-a-url");
                  await page
                    .getByRole("button", { name: /Optional: Paste custom transcript or notes/i })
                    .click();
                  await page
                    .getByLabel("Custom Transcript / Notes (Optional)")
                    .fill("0:00 Always test your hook first so viewers stay past thirty seconds.");

                  const txBefore = txCalls;
                  genResponse = { status: 200, body: { result: "" } };
                  await submitBtn.click();
                  await page
                    .getByText("AI returned an empty summary. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(txCalls, txBefore, "/api/transcript bypassed when custom transcript provided");
                  assertEqual(await getStoredToolUsage(page, "youtube-video-summary-generator"), 0);
                },
              ],
              [
                "non-string AI result object rejects cleanly without incrementing usage",
                async () => {
                  genResponse = { status: 200, body: { result: { unexpected: true } } };
                  await submitBtn.click();
                  await page
                    .getByText("AI returned an empty summary. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-summary-generator"), 0);
                },
              ],
              [
                "valid summary + clipboard rejection on Copy Summary handles error without pageerror",
                async () => {
                  genResponse = {
                    status: 200,
                    body: { result: "# Summary\n- Core thesis confirmed." },
                  };
                  await submitBtn.click();
                  await page.getByText("# Summary").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-summary-generator"), 1);

                  await page.getByRole("button", { name: "Copy Summary" }).click();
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
                "/api/transcript": async () => {
                  txCalls += 1;
                  return txResponse;
                },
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
    {
      id: "t2:hook-auditor",
      tier: 2,
      feature: "hook-auditor",
      title: "Hook Auditor requires both fields, rejects bad schemas, clamps score & risk, runs local cliché detector & handles 429/clipboard (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "hook-auditor");

            const titleInput = page.getByLabel("Video Title (The Promise Viewers Clicked)");
            const scriptInput = page.locator("#hook-auditor-script");
            const submitBtn = page.getByRole("button", { name: "Audit Hook & Generate Rewrites" });

            await runChecks("t2:hook-auditor", [
              [
                "missing either title or script fails validation with zero fetches",
                async () => {
                  await titleInput.fill("Only title filled");
                  await scriptInput.fill("");
                  await submitBtn.click();
                  await page
                    .getByText("Enter both your Video Title and your opening Intro Script (50–150 words).")
                    .waitFor({ state: "visible" });

                  await titleInput.fill("");
                  await scriptInput.fill("Only script filled here.");
                  await submitBtn.click();
                  await page
                    .getByText("Enter both your Video Title and your opening Intro Script (50–150 words).")
                    .waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls when either field missing");
                },
              ],
              [
                "bad AI schema ({} / []) errors without incrementing usage",
                async () => {
                  await titleInput.fill("How to Double Retention");
                  await scriptInput.fill(
                    "Hey guys, welcome back to the channel, without further ado let's jump in to our workflow.",
                  );
                  for (const bad of ["{}", "[]"]) {
                    apiResponse = { status: 200, body: { result: bad } };
                    await submitBtn.click();
                    await page
                      .getByText("AI returned an unexpected format. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "hook-auditor"), 0);
                  }
                },
              ],
              [
                "HTTP 429 propagates error without incrementing usage",
                async () => {
                  apiResponse = { status: 429, body: { error: "Too many hook audits" } };
                  await submitBtn.click();
                  await page.getByText("Too many hook audits").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "hook-auditor"), 0);
                },
              ],
              [
                "clamps retentionScore (-10->0, 120->100), defaults unknown dropOffRisk to Medium, and runs local cliché detector",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        retentionScore: 120,
                        dropOffRisk: "unknown",
                        promiseConfirmed: true,
                        fluffPhrases: [],
                        rewrites: [
                          { style: "Direct Proof", hook: "Cut your greeting today.", whyItWorks: "Fast" },
                        ],
                      }),
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("100/100").waitFor({ state: "visible", timeout: 8_000 });
                  await page.getByText("Medium", { exact: true }).waitFor({ state: "visible" });

                  const marks = await page.locator("mark").allInnerTexts();
                  assert(marks.length >= 2, `Expected >=2 local cliché marks, got ${marks.length}`);
                  assert(
                    marks.some((m) => /hey guys/i.test(m)) &&
                      marks.some((m) => /without further ado/i.test(m)),
                    "Local cliché detector flagged both filler phrases independently of AI",
                  );

                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        retentionScore: -10,
                        dropOffRisk: "high",
                        promiseConfirmed: false,
                        fluffPhrases: [],
                        rewrites: [
                          { style: "Direct Proof", hook: "Start with the result.", whyItWorks: "Clear" },
                        ],
                      }),
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("0/100").waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "clipboard rejection on Copy Hook triggers toast error without pageerror",
                async () => {
                  await page.getByRole("button", { name: /Copy Hook/i }).first().click();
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
                  genCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
  ];
}
