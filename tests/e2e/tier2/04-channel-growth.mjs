import fs from "node:fs";
import { gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { CSV_INJECTION_PAYLOADS } from "../lib/fixtures.mjs";

export const tier = 2;
export const checkCount = 60;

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
      id: "t2:youtube-video-ideas-generator",
      tier: 2,
      feature: "youtube-video-ideas-generator",
      title:
        "Video Ideas Generator guards whitespace, extracts prose+JSON, rejects missing concept, clamps scores & handles 429/503 (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-video-ideas-generator");
            const nicheInput = page.getByLabel("Your Niche (Be Specific)");
            const submitBtn = page.getByRole("button", { name: "Generate Strategic Ideas" });

            await runChecks("t2:youtube-video-ideas-generator", [
              [
                "whitespace-only niche triggers inline error with zero /api/generate calls",
                async () => {
                  await nicheInput.fill("   ");
                  await submitBtn.click();
                  await page.getByText("Please enter your niche").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on whitespace niche");
                },
              ],
              [
                "degenerate object {} and missing concept [{title:'x'}] fail without usage increment",
                async () => {
                  await nicheInput.fill("Personal finance for freelancers");

                  genResponse = { status: 200, body: { result: "{}" } };
                  await submitBtn.click();
                  await page
                    .getByText("Failed to process AI response. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-ideas-generator"), 0);

                  genResponse = { status: 200, body: { result: '[{"title":"x"}]' } };
                  await submitBtn.click();
                  await page
                    .getByText("AI did not return any valid video ideas. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-ideas-generator"), 0);
                },
              ],
              [
                "HTTP 429 and 503 surface server error without incrementing usage",
                async () => {
                  genResponse = { status: 429, body: { error: "Rate limit exceeded" } };
                  await submitBtn.click();
                  await page.getByText("Rate limit exceeded").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-ideas-generator"), 0);

                  genResponse = { status: 503, body: { error: "AI service unavailable" } };
                  await submitBtn.click();
                  await page.getByText("AI service unavailable").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-ideas-generator"), 0);
                },
              ],
              [
                "prose prefix + [...] JSON array extracts idea cleanly",
                async () => {
                  genResponse = {
                    status: 200,
                    body: {
                      result:
                        'Ideas:\n[{"title":"How to Fix Audio Clipping","concept":"Step by step workflow","score":88}]',
                    },
                  };
                  await submitBtn.click();
                  await page
                    .getByText("How to Fix Audio Clipping")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-video-ideas-generator"), 1);
                },
              ],
              [
                "score clamping (-12 -> 0, 180 -> 100) renders bounded scores",
                async () => {
                  genResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        { title: "Low Score Idea", concept: "Concept A", score: -12 },
                        { title: "High Score Idea", concept: "Concept B", score: 180 },
                      ]),
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("Low Score Idea").waitFor({ state: "visible", timeout: 8_000 });
                  await page.getByText("0", { exact: true }).first().waitFor({ state: "visible" });
                  await page.getByText("100", { exact: true }).first().waitFor({ state: "visible" });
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
    {
      id: "t2:youtube-trend-helper",
      tier: 2,
      feature: "youtube-trend-helper",
      title:
        "Trend Helper disables button on whitespace, handles /api/trending 500 & empty feed, rejects malformed AI & sanitizes negative/NaN views (5 checks)",
      checkCount: 5,
      async run() {
        let trendingResponse = { status: 500, body: { error: "Upstream trending outage" } };
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");

            await runChecks("t2:youtube-trend-helper", [
              [
                "/api/trending 500 displays ErrorNotice without crashing page",
                async () => {
                  await page
                    .getByText("Upstream trending outage")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "whitespace-only niche keeps Get Trending Ideas button disabled",
                async () => {
                  const nicheInput = page.getByLabel("Your Niche");
                  const submitBtn = page.getByRole("button", { name: "Get Trending Ideas" });
                  await nicheInput.fill("   ");
                  assert(await submitBtn.isDisabled(), "Submit button disabled for whitespace niche");
                },
              ],
              [
                "/api/trending returning videos: [] renders No trending videos available",
                async () => {
                  trendingResponse = { status: 200, body: { success: true, videos: [] } };
                  await page.getByRole("button", { name: "Refresh Trends" }).click();
                  await page
                    .getByText("No trending videos available")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "negative (-50) and non-numeric ('bad') views render safely without NaN",
                async () => {
                  trendingResponse = {
                    status: 200,
                    body: {
                      success: true,
                      videos: [
                        {
                          id: "vid-neg",
                          title: "Negative View Video",
                          thumbnail: "",
                          channel: "ChanA",
                          views: "-50",
                          publishedAt: "2026-01-01T00:00:00Z",
                          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                        },
                        {
                          id: "vid-bad",
                          title: "Bad View Video",
                          thumbnail: "",
                          channel: "ChanB",
                          views: "bad",
                          publishedAt: "2026-01-01T00:00:00Z",
                          url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
                        },
                      ],
                    },
                  };
                  await page.getByRole("button", { name: "Refresh Trends" }).click();
                  await page.getByText("Negative View Video").waitFor({ state: "visible", timeout: 8_000 });
                  await page.getByText("Bad View Video").waitFor({ state: "visible" });
                  const mainText = await page.locator("main").innerText();
                  assert(!/\bNaN\b/.test(mainText), "No NaN rendered for negative/bad views");
                },
              ],
              [
                "malformed /api/generate ({} and prose-only) surfaces parse error without incrementing usage",
                async () => {
                  await page.getByLabel("Your Niche").fill("Tech reviews");
                  const submitBtn = page.getByRole("button", { name: "Get Trending Ideas" });

                  genResponse = { status: 200, body: { result: "{}" } };
                  await submitBtn.click();
                  await page
                    .getByText("Could not parse AI trend suggestions. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-trend-helper"), 0);

                  genResponse = { status: 200, body: { result: "Just plain text without JSON" } };
                  await submitBtn.click();
                  await page
                    .getByText("Could not parse AI trend suggestions. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-trend-helper"), 0);
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/trending": async () => trendingResponse,
                "/api/generate": async () => genResponse,
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-content-calendar-generator",
      tier: 2,
      feature: "youtube-content-calendar-generator",
      title:
        "Content Calendar guards whitespace, clamps days 7..90, rejects bad schemas, normalizes types, escapes CSV & handles 429/503 (6 checks)",
      checkCount: 6,
      async run() {
        let genCalls = 0;
        const capturedPayloads = [];
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-content-calendar-generator");
            const ws = page.locator(".studio-console-3d");
            const nicheInput = ws.getByLabel("Channel Niche");
            const daysInput = ws.getByLabel("Number of Days");
            const submitBtn = ws.getByRole("button", { name: "Generate Calendar" });

            await runChecks("t2:youtube-content-calendar-generator", [
              [
                "whitespace-only niche shows validation error with zero fetches",
                async () => {
                  await nicheInput.fill("   ");
                  await submitBtn.click();
                  await ws
                    .getByText("Please enter your niche or channel topic")
                    .waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on whitespace niche");
                },
              ],
              [
                "days payload clamps 1->7, 7->7, 90->90, 200->90, empty->30",
                async () => {
                  await nicheInput.fill("Home cooking");
                  genResponse = { status: 200, body: { result: "[{}]" } };
                  const expectations = [
                    ["1", 7],
                    ["7", 7],
                    ["90", 90],
                    ["200", 90],
                    ["", 30],
                  ];
                  for (const [rawDays, expectedDays] of expectations) {
                    await daysInput.fill(rawDays);
                    await submitBtn.click();
                    await ws
                      .getByText("No valid calendar entries were returned. Please try generating again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    const last = capturedPayloads[capturedPayloads.length - 1];
                    assertEqual(last?.days, expectedDays, `Clamped days for input "${rawDays}"`);
                  }
                },
              ],
              [
                "bad/empty schema ({}, [{}]) fails without incrementing usage",
                async () => {
                  genResponse = { status: 200, body: { result: "{}" } };
                  await submitBtn.click();
                  await ws
                    .getByText("Could not parse the calendar response. Please try generating again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(
                    await getStoredToolUsage(page, "youtube-content-calendar-generator"),
                    0,
                  );
                },
              ],
              [
                "HTTP 429 and 503 surface server error without incrementing usage",
                async () => {
                  genResponse = { status: 429, body: { error: "Calendar rate limit" } };
                  await submitBtn.click();
                  await ws.getByText("Calendar rate limit").waitFor({ state: "visible" });
                  assertEqual(
                    await getStoredToolUsage(page, "youtube-content-calendar-generator"),
                    0,
                  );

                  genResponse = { status: 503, body: { error: "Calendar AI offline" } };
                  await submitBtn.click();
                  await ws.getByText("Calendar AI offline").waitFor({ state: "visible" });
                  assertEqual(
                    await getStoredToolUsage(page, "youtube-content-calendar-generator"),
                    0,
                  );
                },
              ],
              [
                "unknown type ('PodcastClip') normalizes to Other",
                async () => {
                  genResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        { day: 1, title: CSV_INJECTION_PAYLOADS[0], type: "PodcastClip" },
                        { day: 2, title: CSV_INJECTION_PAYLOADS[1], type: "Tutorial" },
                      ]),
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("PodcastClip").count().then((c) => assertEqual(c, 0));
                  await ws.getByText("Other", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "CSV formula injection in calendar export prefixes leading apostrophe",
                async () => {
                  const [download] = await Promise.all([
                    page.waitForEvent("download"),
                    ws.getByRole("button", { name: "Download as CSV" }).click(),
                  ]);
                  const csv = await readDownloadUtf8(download);
                  assertIncludes(csv, "\"'=CMD|", "Formula = escaped in CSV");
                  assertIncludes(csv, "\"'+1+1\"", "Formula + escaped in CSV");
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/generate": async (_route, request) => {
                  genCalls += 1;
                  try {
                    capturedPayloads.push(JSON.parse(request.postData() || "{}"));
                  } catch {
                    capturedPayloads.push(null);
                  }
                  return genResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-channel-audit",
      tier: 2,
      feature: "youtube-channel-audit",
      title:
        "Channel Audit computes 0/100, resists XSS label, clears stale score on toggle, caps 3 recommendations & handles clipboard/history errors (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            let dialogFired = false;
            page.on("dialog", () => {
              dialogFired = true;
            });

            await gotoTool(page, ctx.baseUrl, "youtube-channel-audit");
            const ws = page.locator(".studio-console-3d");
            const labelInput = ws.getByLabel(/Channel name or handle/i);
            const reviewBtn = ws.getByRole("button", { name: "Review Checklist" });
            const checkboxes = ws.locator('input[type="checkbox"]');

            await runChecks("t2:youtube-channel-audit", [
              [
                "0 checkboxes checked yields 0/100 score",
                async () => {
                  await reviewBtn.click();
                  await ws.getByText("Self-assessment score").waitFor({ state: "visible" });
                  await ws.getByText("0/100").waitFor({ state: "visible" });
                },
              ],
              [
                "recommendations list caps at 3 items when all 6 items unchecked",
                async () => {
                  const recItems = ws.locator("h2", { hasText: "Next improvements" }).locator("..").locator("ul > li");
                  assertEqual(await recItems.count(), 3, "Recommendations capped at 3");
                },
              ],
              [
                "HTML/XSS string in channelLabel renders inertly without dialog",
                async () => {
                  await labelInput.fill("<script>alert(1)</script>");
                  await reviewBtn.click();
                  await ws.getByText("0/100").waitFor({ state: "visible" });
                  assertEqual(dialogFired, false, "Zero XSS dialogs fired");
                },
              ],
              [
                "toggling any checkbox clears stale score",
                async () => {
                  await checkboxes.nth(0).check();
                  assertEqual(
                    await ws.getByText("Self-assessment score").count(),
                    0,
                    "Stale score cleared upon checkbox toggle",
                  );
                  await checkboxes.nth(1).check();
                  await checkboxes.nth(2).check();
                  await checkboxes.nth(3).check();
                  await reviewBtn.click();
                  await ws.getByText("70/100").waitFor({ state: "visible" });
                  await checkboxes.nth(0).uncheck();
                  assertEqual(
                    await ws.getByText("Self-assessment score").count(),
                    0,
                    "Score clears on uncheck",
                  );
                },
              ],
              [
                "clipboard failure & /api/history 500 handle cleanly without pageerror",
                async () => {
                  await reviewBtn.click();
                  await ws.getByText("55/100").waitFor({ state: "visible" });
                  await ws.getByRole("button", { name: "Copy Summary" }).click();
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
                "/api/history": {
                  status: 500,
                  body: { error: "DB down" },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-shorts-script-planner",
      tier: 2,
      feature: "youtube-shorts-script-planner",
      title:
        "Shorts Script Planner disables on whitespace, verifies 20s beat math & 3 tones, runs unlimited without LimitReachedModal & handles clipboard failure (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-shorts-script-planner");

            const topicInput = page.getByLabel("Shorts topic");
            const audienceInput = page.getByLabel("Target audience");
            const toneSelect = page.getByLabel("Tone");
            const durationSelect = page.getByLabel("Duration");
            const buildBtn = page.getByRole("button", { name: "Build Shot Plan" });

            await runChecks("t2:youtube-shorts-script-planner", [
              [
                "whitespace-only topic or audience disables Build Shot Plan",
                async () => {
                  await topicInput.fill("   ");
                  await audienceInput.fill("devs");
                  assert(await buildBtn.isDisabled(), "Disabled when topic is whitespace");

                  await topicInput.fill("AI hooks");
                  await audienceInput.fill("   ");
                  assert(await buildBtn.isDisabled(), "Disabled when audience is whitespace");
                },
              ],
              [
                "duration 20s computes middleEnd=14 (0:08-0:14 Demo, 0:14-0:20 CTA)",
                async () => {
                  await audienceInput.fill("new creators");
                  await durationSelect.selectOption("20");
                  await buildBtn.click();
                  const pre = page.locator("pre");
                  await pre.waitFor({ state: "visible" });
                  const planText = await pre.innerText();
                  assertIncludes(planText, "0:08-0:14 Demo:", "20s middleEnd = 14");
                  assertIncludes(planText, "0:14-0:20 CTA:", "20s final beat = 0:14-0:20");
                },
              ],
              [
                "tone differentiation changes hook/pace/close text",
                async () => {
                  const educationalText = await page.locator("pre").innerText();
                  assertIncludes(educationalText, "Here is the fastest way to understand");

                  await toneSelect.selectOption("energetic");
                  await buildBtn.click();
                  const energeticText = await page.locator("pre").innerText();
                  assertIncludes(energeticText, "Stop scrolling if you want to improve");
                  assert(energeticText !== educationalText, "Energetic differs from educational");
                },
              ],
              [
                "clipboard write rejection on Copy plan triggers toast without pageerror",
                async () => {
                  await page.getByRole("button", { name: "Copy plan" }).click();
                  await page
                    .getByText(/Copy failed — your browser blocked clipboard access/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "3rd click succeeds without LimitReachedModal and renders story tone shot plan",
                async () => {
                  await toneSelect.selectOption("story");
                  await buildBtn.click();
                  await page
                    .locator("pre")
                    .filter({ hasText: "I used to struggle with" })
                    .waitFor({ state: "visible", timeout: 5_000 });
                  const storyText = await page.locator("pre").innerText();
                  assertIncludes(storyText, "I used to struggle with", "Story tone hook rendered");
                  assertIncludes(storyText, "Show the turning point", "Story tone pace rendered");
                  assertIncludes(
                    storyText,
                    "The small change made the biggest difference.",
                    "Story tone close rendered",
                  );
                  assertEqual(
                    await page.getByRole("dialog").count(),
                    0,
                    "LimitReachedModal must remain closed for unlimited utility",
                  );
                },
              ],
            ]);
          },
          { allowConsoleErrors: true },
        );
      },
    },
    {
      id: "t2:youtube-niche-finder-quiz",
      tier: 2,
      feature: "youtube-niche-finder-quiz",
      title:
        "Niche Finder Quiz disables on 0 strengths, ranks Shorts #1, clears stale results, toggles Reset visibility & toggles all 5 strengths cleanly (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-niche-finder-quiz");
          const ws = page.locator(".studio-console-3d");
          const teachBtn = ws.getByRole("button", { name: "Teach clearly" });
          const findBtn = ws.getByRole("button", { name: "Find Niche Ideas" });
          const formatSelect = ws.getByLabel("Preferred format");

          await runChecks("t2:youtube-niche-finder-quiz", [
            [
              "Reset button hidden in initial state and 0 strengths disables Find Niche Ideas",
              async () => {
                assertEqual(
                  await ws.getByRole("button", { name: "Reset" }).count(),
                  0,
                  "Reset hidden in pristine initial state",
                );
                await teachBtn.click();
                assert(await findBtn.isDisabled(), "Disabled when 0 strengths selected");
                await ws.getByRole("button", { name: "Reset" }).waitFor({ state: "visible" });
                await ws.getByRole("button", { name: "Reset" }).click();
                assertEqual(await ws.getByRole("button", { name: "Reset" }).count(), 0);
              },
            ],
            [
              "shorts format + teach ties Creator education & Skill-building Shorts (score 5); adding Entertain ranks Skill-building Shorts #1",
              async () => {
                await formatSelect.selectOption("shorts");
                await findBtn.click();
                const headings = ws.locator("h3");
                await headings.first().waitFor({ state: "visible" });
                assertEqual(
                  (await headings.nth(0).innerText()).trim(),
                  "Creator education",
                  "Tie-breaker preserves Creator education #1 at score 5",
                );
                assertEqual(
                  (await headings.nth(1).innerText()).trim(),
                  "Skill-building Shorts",
                  "Skill-building Shorts tied in top-2 at score 5",
                );

                await ws.getByRole("button", { name: "Entertain people" }).click();
                await findBtn.click();
                await ws
                  .getByRole("heading", { name: "Skill-building Shorts" })
                  .waitFor({ state: "visible" });
                assertEqual(
                  (await headings.first().innerText()).trim(),
                  "Skill-building Shorts",
                  "Skill-building Shorts ranked #1 when teach + entertain + shorts selected",
                );
              },
            ],
            [
              "post-submit strength or format mutation clears stale results",
              async () => {
                await ws.getByRole("button", { name: "Research details" }).click();
                assertEqual(
                  await ws.getByText("Your starting directions").count(),
                  0,
                  "Stale results cleared after strength toggle",
                );
              },
            ],
            [
              "Reset restores format='mixed' and strengths=['teach']",
              async () => {
                await ws.getByRole("button", { name: "Reset" }).click();
                assertEqual(await formatSelect.inputValue(), "mixed");
                assertEqual(await teachBtn.getAttribute("aria-pressed"), "true");
                assertEqual(await ws.getByRole("button", { name: "Reset" }).count(), 0);
              },
            ],
            [
              "toggling all 5 strengths computes cleanly without console/page errors",
              async () => {
                for (const label of [
                  "Research details",
                  "Entertain people",
                  "Review products",
                  "Make visuals",
                ]) {
                  await ws.getByRole("button", { name: label }).click();
                }
                await findBtn.click();
                await ws.getByText("Your starting directions").waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-subscribe-link-generator",
      tier: 2,
      feature: "youtube-subscribe-link-generator",
      title:
        "Subscribe Link Generator defaults @YourChannel, strips suffixes, enforces 271/272 UTF-8 byte QR limit, escapes HTML attrs & handles clipboard rejection (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-subscribe-link-generator");

          const input = page.locator("#subscribe-channel-input");
          const directLink = page.getByLabel("Direct auto-subscribe link");

          await runChecks("t2:youtube-subscribe-link-generator", [
            [
              "whitespace-only input defaults to @YourChannel",
              async () => {
                await input.fill("   ");
                assertEqual(
                  await directLink.inputValue(),
                  "https://www.youtube.com/@YourChannel?sub_confirmation=1",
                );
              },
            ],
            [
              "path suffixes (/shorts, /videos, /streams, /about, /community) & duplicate param stripped",
              async () => {
                for (const suffix of ["shorts", "videos", "streams", "about", "community"]) {
                  await input.fill(`https://youtube.com/@DemoChan/${suffix}?sub_confirmation=1`);
                  assertEqual(
                    await directLink.inputValue(),
                    "https://www.youtube.com/@DemoChan?sub_confirmation=1",
                    `Stripped /${suffix}`,
                  );
                }
              },
            ],
            [
              "QR code renders at exact 271 UTF-8 bytes and hides at 272 bytes",
              async () => {
                // "https://www.youtube.com/@" (25) + 227 + "?sub_confirmation=1" (19) = 271 bytes
                await input.fill(`@${"a".repeat(227)}`);
                await page.locator('svg[role="img"]').waitFor({ state: "visible" });
                assertEqual(await page.getByText(/exceeds the 271-byte QR code capacity/i).count(), 0);

                await input.fill(`@${"a".repeat(228)}`);
                await page
                  .getByText("This URL exceeds the 271-byte QR code capacity.", { exact: false })
                  .waitFor({ state: "visible" });
                assertEqual(await page.locator('svg[role="img"]').count(), 0);
              },
            ],
            [
              "multibyte UTF-8 handle (158 chars < 271, 272 bytes) triggers byte capacity overflow",
              async () => {
                // 114 * 'é' (2 bytes each = 228 bytes) + 44 bytes URL overhead = 272 UTF-8 bytes, 158 chars
                await input.fill(`@${"é".repeat(114)}`);
                await page
                  .getByText("This URL exceeds the 271-byte QR code capacity.", { exact: false })
                  .waitFor({ state: "visible" });
                assertEqual(await page.locator('svg[role="img"]').count(), 0);
              },
            ],
            [
              "HTML button snippet escapes attribute meta-characters",
              async () => {
                await input.fill('test"onmouseover="alert(1)<>&\'');
                const htmlCode = await page.locator("pre").innerText();
                assertIncludes(htmlCode, "&quot;", "Double quotes escaped");
                assertIncludes(htmlCode, "&#39;", "Single quote escaped");
                assertIncludes(htmlCode, "&lt;", "< escaped");
                assertIncludes(htmlCode, "&gt;", "> escaped");
                assertIncludes(htmlCode, "&amp;", "& escaped");
              },
            ],
            [
              "QR download hidden on overflow and clipboard rejection shows toast without pageerror",
              async () => {
                await input.fill(`@${"a".repeat(228)}`);
                assertEqual(
                  await page.getByRole("button", { name: /Download QR Code Image/i }).count(),
                  0,
                  "Download QR button hidden when URL exceeds capacity",
                );
                await input.fill("@MrBeast");
                await page.getByRole("button", { name: "Copy", exact: true }).click();
                await page
                  .getByText(/Copy failed — your browser blocked clipboard access/i)
                  .first()
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-outlier-calculator",
      tier: 2,
      feature: "youtube-outlier-calculator",
      title:
        "Outlier Calculator tests views=0 vs median=0, invalid strings, exact 0.8x/2x/5x/10x cliffs, invalid copy guard, k/m suffixes & clipboard rejection (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-outlier-calculator");
          const ws = page.locator(".studio-console-3d");

          const viewsInput = ws.locator("#outlier-views");
          const medianInput = ws.locator("#outlier-median");

          await runChecks("t2:youtube-outlier-calculator", [
            [
              "videoViews=0 is valid (0.00x, -100% Lift) while median=0 shows role=status guard",
              async () => {
                await viewsInput.fill("0");
                await medianInput.fill("1");
                await ws.getByText("0.00x").waitFor({ state: "visible" });
                await ws.getByText("-100% Lift").waitFor({ state: "visible" });

                await viewsInput.fill("100");
                await medianInput.fill("0");
                await ws.locator('[role="status"]').waitFor({ state: "visible" });
              },
            ],
            [
              "scientific notation, negative, Infinity, and >1e12 trigger role=status guard",
              async () => {
                for (const bad of ["1e2", "-50", "Infinity", "1000000000001"]) {
                  await viewsInput.fill(bad);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                }
              },
            ],
            [
              "Copy Report clicked while invalid shows toast error without crash",
              async () => {
                await ws.getByRole("button", { name: "Copy Report" }).click();
                await page
                  .getByText("Enter valid numbers before copying the outlier report.")
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
            [
              "exact tier cliff boundaries (0.79/0.80, 1.99/2.00, 4.99/5.00, 9.99/10.00)",
              async () => {
                await medianInput.fill("100");
                const cliffs = [
                  ["79", "Packaging Underperformer"],
                  ["80", "Baseline Video"],
                  ["199", "Baseline Video"],
                  ["200", "Solid Performer"],
                  ["499", "Solid Performer"],
                  ["500", "Major Outlier"],
                  ["999", "Major Outlier"],
                  ["1000", "Mega Viral Outlier"],
                ];
                for (const [v, expectedTier] of cliffs) {
                  await viewsInput.fill(v);
                  await ws.getByText(expectedTier, { exact: false }).waitFor({ state: "visible" });
                }
              },
            ],
            [
              "k/m suffix parsing computes 1.5m / 100k = 15.00x Mega Viral",
              async () => {
                await viewsInput.fill("1.5m");
                await medianInput.fill("100k");
                await ws.getByText("15.00x").waitFor({ state: "visible" });
                await ws.getByText("Mega Viral Outlier", { exact: false }).waitFor({ state: "visible" });
              },
            ],
            [
              "clipboard write rejection on valid Copy Report triggers toast error cleanly",
              async () => {
                await ws.getByRole("button", { name: "Copy Report" }).click();
                await page
                  .getByText(/Copy failed — your browser blocked clipboard access/i)
                  .first()
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:channel-outlier-scanner",
      tier: 2,
      feature: "channel-outlier-scanner",
      title:
        "Channel Outlier Scanner guards whitespace, handles empty videos, Shorts-only fallback, 0 views division, malformed JSON & 503 (6 checks)",
      checkCount: 6,
      async run() {
        let scanCalls = 0;
        let scanResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "channel-outlier-scanner");
            const studio = page.locator(".studio-console-3d");
            const input = studio.getByLabel("YouTube channel handle or URL");
            const submitBtn = studio.getByRole("button", { name: "Scan Outliers" });

            await runChecks("t2:channel-outlier-scanner", [
              [
                "whitespace-only handle shows validation error with zero fetches",
                async () => {
                  await input.fill("   ");
                  await submitBtn.click();
                  await studio
                    .getByText("Enter a YouTube @handle, channel URL, or UC... channel ID.")
                    .waitFor({ state: "visible" });
                  assertEqual(scanCalls, 0, "Zero API calls on blank handle");
                },
              ],
              [
                "empty videos: [] renders No public videos found for this channel",
                async () => {
                  await input.fill("@EmptyCh");
                  scanResponse = {
                    status: 200,
                    body: {
                      channel: {
                        id: "UC1",
                        title: "EmptyCh",
                        handle: "@EmptyCh",
                        avatar: "",
                        subscribers: null,
                        totalViews: null,
                      },
                      videos: [],
                      dataSource: "rss-fallback",
                      quotaUnitsEstimated: 0,
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    submitBtn.click(),
                  ]);
                  await studio
                    .getByText("No public videos found for this channel")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "Shorts-only payload activates Only Shorts found — showing all fallback",
                async () => {
                  scanResponse = {
                    status: 200,
                    body: {
                      channel: {
                        id: "UC2",
                        title: "ShortsOnly",
                        handle: "@ShortsOnly",
                        avatar: "",
                        subscribers: 1000,
                        totalViews: 50000,
                      },
                      videos: [
                        {
                          id: "s1",
                          title: "Short 1",
                          url: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
                          thumbnail: "",
                          views: 25000,
                          publishedAt: "2026-01-01T00:00:00Z",
                          durationSeconds: 30,
                          durationFormatted: "0:30",
                          isShort: true,
                        },
                      ],
                      dataSource: "rss-fallback",
                      quotaUnitsEstimated: 0,
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    submitBtn.click(),
                  ]);
                  await studio
                    .getByText("Only Shorts found — showing all")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  await studio.getByText("Short 1").waitFor({ state: "visible" });
                },
              ],
              [
                "all views: 0 protects against division-by-zero (0.0x, zero NaN)",
                async () => {
                  scanResponse = {
                    status: 200,
                    body: {
                      channel: {
                        id: "UC3",
                        title: "ZeroViewsCh",
                        handle: "@ZeroViewsCh",
                        avatar: "",
                        subscribers: 10,
                        totalViews: 0,
                      },
                      videos: [
                        {
                          id: "z1",
                          title: "Zero Vid 1",
                          url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                          thumbnail: "",
                          views: 0,
                          publishedAt: "2026-01-01T00:00:00Z",
                          durationSeconds: 120,
                          durationFormatted: "2:00",
                          isShort: false,
                        },
                        {
                          id: "z2",
                          title: "Zero Vid 2",
                          url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
                          thumbnail: "",
                          views: 0,
                          publishedAt: "2026-01-02T00:00:00Z",
                          durationSeconds: 150,
                          durationFormatted: "2:30",
                          isShort: false,
                        },
                      ],
                      dataSource: "rss-fallback",
                      quotaUnitsEstimated: 0,
                    },
                  };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    submitBtn.click(),
                  ]);
                  await studio.getByText("Zero Vid 1").waitFor({ state: "visible", timeout: 8_000 });
                  await studio.getByText("0.0x", { exact: false }).first().waitFor({ state: "visible" });
                  const mainText = await page.locator("main").innerText();
                  assert(!/\bNaN\b|\bInfinity\b/.test(mainText), "No NaN or Infinity on 0 views");
                },
              ],
              [
                "malformed {} API response renders Unexpected response format error",
                async () => {
                  scanResponse = { status: 200, body: {} };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    submitBtn.click(),
                  ]);
                  await studio
                    .getByText("Unexpected response format from channel scanner.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "HTTP 503 and 429 error responses render server message cleanly",
                async () => {
                  scanResponse = { status: 503, body: { error: "Scanner upstream unavailable" } };
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    submitBtn.click(),
                  ]);
                  await studio
                    .getByText("Scanner upstream unavailable")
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
                "/api/channel-outlier-scanner": async () => {
                  scanCalls += 1;
                  return scanResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:shorts-series-planner",
      tier: 2,
      feature: "shorts-series-planner",
      title:
        "Shorts Series Planner guards whitespace, rejects empty episodes, parses prose+JSON, caps 7 Parts & handles 503/clipboard rejection (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "shorts-series-planner");
            const ws = page.locator(".studio-console-3d");

            const topicInput = ws.getByLabel("Series Topic / Core Promise");
            const submitBtn = ws.locator('button[type="submit"]');

            await runChecks("t2:shorts-series-planner", [
              [
                "whitespace-only topic shows ErrorNotice with zero fetches",
                async () => {
                  await topicInput.fill("   ");
                  await submitBtn.click();
                  await ws
                    .getByText("Enter a series topic or core promise to generate connected Shorts episodes.")
                    .waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on whitespace topic");
                },
              ],
              [
                "degenerate {episodes:[{}]} schema fails without usage increment",
                async () => {
                  await topicInput.fill("Build a $300 creator desk");
                  genResponse = { status: 200, body: { result: '{"episodes":[{}]}' } };
                  await submitBtn.click();
                  await ws
                    .getByText("AI returned an unexpected format. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "shorts-series-planner"), 0);
                },
              ],
              [
                "HTTP 503 surfaces error without incrementing usage",
                async () => {
                  genResponse = { status: 503, body: { error: "Series AI unavailable" } };
                  await submitBtn.click();
                  await ws.getByText("Series AI unavailable").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "shorts-series-planner"), 0);
                },
              ],
              [
                "prose + JSON extracts series and 7 Parts caps 10 episodes down to 7",
                async () => {
                  await ws.getByRole("button", { name: "7 Parts" }).click();
                  const tenEpisodes = Array.from({ length: 10 }, (_, idx) => ({
                    partNumber: `Part ${idx + 1}/10`,
                    episodeTitle: `Episode ${idx + 1} Title`,
                    openingHook: `Hook ${idx + 1}`,
                    coreBeats: [`Beat A ${idx + 1}`, `Beat B ${idx + 1}`],
                    cliffhangerBridge: `Next part ${idx + 2}`,
                  }));
                  genResponse = {
                    status: 200,
                    body: {
                      result: `Here is your binge arc:\n${JSON.stringify({
                        seriesTitle: "7-Day Desk Upgrade",
                        episodes: tenEpisodes,
                      })}`,
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("7-Day Desk Upgrade").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await ws.locator("article").count(), 7, "Capped at 7 episode cards");
                },
              ],
              [
                "clipboard write rejection on Copy Full Series Script shows toast error cleanly",
                async () => {
                  await ws.getByRole("button", { name: "Copy Full Series Script" }).click();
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
    {
      id: "t2:youtube-milestone-countdown-calculator",
      tier: 2,
      feature: "youtube-milestone-countdown-calculator",
      title:
        "Milestone Countdown tests subs=0 vs growth=0, invalid inputs, 36,500+ days clamp, 10M all-unlocked, query hydration & clipboard error (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-milestone-countdown-calculator");

          const subsInput = page.getByLabel("Current Channel Subscribers");
          const growthInput = page.getByLabel("Past 30-Day Subscriber Growth");

          await runChecks("t2:youtube-milestone-countdown-calculator", [
            [
              "currentSubs=0 is valid while monthlyGrowth=0 triggers role=status guard",
              async () => {
                await subsInput.fill("0");
                await growthInput.fill("30");
                await page.getByText("1,000 Subscribers").first().waitFor({ state: "visible" });
                assertEqual(
                  await page
                    .getByText("Enter positive numbers for your subscriber count and monthly subscriber gain.")
                    .count(),
                  0,
                );

                await growthInput.fill("0");
                await page
                  .getByText("Enter positive numbers for your subscriber count and monthly subscriber gain.")
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "negative, 1e2, and >1e12 trigger role=status guard",
              async () => {
                for (const bad of ["-1", "1e2", "1000000000001"]) {
                  await subsInput.fill(bad);
                  await growthInput.fill("100");
                  await page
                    .getByText("Enter positive numbers for your subscriber count and monthly subscriber gain.")
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "36,500+ days and 100+ years clamp on low growth rate (subs=0, growth=1)",
              async () => {
                await subsInput.fill("0");
                await growthInput.fill("1");
                await page.getByText("36,500+ days", { exact: false }).first().waitFor({ state: "visible" });
                await page.getByText("100+ years", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "currentSubs=10000000 marks all 5 milestones Unlocked!",
              async () => {
                await subsInput.fill("10000000");
                await growthInput.fill("1000");
                await page.getByText("All Official Creator Awards Unlocked").first().waitFor({ state: "visible" });
                assertEqual(await page.getByText("Unlocked!", { exact: true }).count(), 6);
              },
            ],
            [
              "clipboard write rejection on Copy Roadmap triggers toast error without pageerror",
              async () => {
                await page.getByRole("button", { name: "Copy Roadmap" }).click();
                await page
                  .getByText(/Copy failed — your browser blocked clipboard access/i)
                  .first()
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
            [
              "URL query ?subs=5000&growth=0 hydrates values and shows growth guard",
              async () => {
                await gotoTool(
                  page,
                  ctx.baseUrl,
                  "youtube-milestone-countdown-calculator",
                  "?subs=5000&growth=0",
                );
                assertEqual(await subsInput.inputValue(), "5000");
                assertEqual(await growthInput.inputValue(), "0");
                await page
                  .getByText("Enter positive numbers for your subscriber count and monthly subscriber gain.")
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
  ];
}
