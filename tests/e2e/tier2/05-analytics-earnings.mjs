import { gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";

export const tier = 2;
export const checkCount = 82;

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

export function getTests(ctx) {
  return [
    {
      id: "t2:youtube-earnings-calculator",
      tier: 2,
      feature: "youtube-earnings-calculator",
      title:
        "Earnings Calculator validates views<=0, RPM=0 vs negative, query sync, JPY 0-decimal formatting, clipboard failure & popup-blocked print (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await page.addInitScript(() => {
            window.open = () => null;
          });

          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          const ws = page.locator(".studio-console-3d");
          const viewsInput = ws.getByLabel("Monthly Views");
          const rpmInput = ws.getByLabel("Est. RPM ($ USD Base)");
          const calcBtn = ws.getByRole("button", { name: "Calculate Revenue" });

          await runChecks("t2:youtube-earnings-calculator", [
            [
              "monthly views <= 0 and invalid strings show error and hide result cards",
              async () => {
                for (const bad of ["", "0", "-1", "1e2", "1000000000001"]) {
                  await viewsInput.fill(bad);
                  await calcBtn.click();
                  await ws
                    .getByText("Enter monthly views greater than zero (e.g. 100000 or 100k)")
                    .waitFor({ state: "visible" });
                  assertEqual(await ws.getByText("Monthly AdSense").count(), 0);
                }
              },
            ],
            [
              "RPM=0 is valid ($0) and keeps 0 on niche multiplier, while RPM=-0.01/1e2/empty errors",
              async () => {
                await viewsInput.fill("100000");
                await rpmInput.fill("0");
                await calcBtn.click();
                await ws.getByText("Monthly AdSense").waitFor({ state: "visible" });
                await ws.getByRole("button", { name: "Finance & Investing (2.2x)" }).click();
                assertEqual(await rpmInput.inputValue(), "0", "0 baseRpm remains 0 after multiplier");

                for (const badRpm of ["-0.01", "1e2", ""]) {
                  await rpmInput.fill(badRpm);
                  await calcBtn.click();
                  await ws
                    .getByText("Enter a valid RPM (e.g. 2.5 or 0.05 for Shorts)")
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "JPY currency selection renders yen without decimals",
              async () => {
                await rpmInput.fill("5");
                await calcBtn.click();
                await ws.getByLabel("All supported currencies").selectOption("JPY");
                await ws.getByText(/¥[\d,]+/).first().waitFor({ state: "visible" });
                const cardText = await ws.getByText("Monthly AdSense").locator("..").innerText();
                assert(!/¥[\d,]+\.\d+/.test(cardText), "JPY formats with 0 decimals");
                await ws.getByLabel("All supported currencies").selectOption("USD");
              },
            ],
            [
              "clipboard write rejection shows inline role=alert notice",
              async () => {
                await ws.getByRole("button", { name: "Copy Summary" }).click();
                await ws
                  .locator('[role="alert"]')
                  .filter({ hasText: "Could not copy summary. Please copy the revenue figures manually." })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "popup-blocked window.open returning null on Print Media Kit throws zero pageerrors",
              async () => {
                await ws.getByRole("button", { name: "Print Media Kit" }).click();
                await ws.getByText("Monthly AdSense").waitFor({ state: "visible" });
              },
            ],
            [
              "URL query ?views=0&rpm=0 ignores views=0 while honoring rpm=0, and ?views=200k&rpm=0 syncs 200000",
              async () => {
                await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator", "?views=0&rpm=0");
                assertEqual(await viewsInput.inputValue(), "100000", "views=0 ignored");
                assertEqual(await rpmInput.inputValue(), "0", "rpm=0 honored");

                await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator", "?views=200k&rpm=0");
                assertEqual(await viewsInput.inputValue(), "200000", "views=200k hydrated");
                assertEqual(await rpmInput.inputValue(), "0", "rpm=0 hydrated");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-engagement-rate-calculator",
      tier: 2,
      feature: "youtube-engagement-rate-calculator",
      title:
        "Engagement Rate Calculator validates views<=0, 0/blank optional metrics, negative/invalid interactions, rating cliffs & /api/history 500 resilience (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-engagement-rate-calculator");

            const viewsInput = page.getByLabel("Total Views");
            const likesInput = page.getByLabel("Total Likes");
            const commentsInput = page.getByLabel("Total Comments");
            const sharesInput = page.getByLabel("Total Shares");
            const calcBtn = page.getByRole("button", { name: "Calculate Engagement" });

            await runChecks("t2:youtube-engagement-rate-calculator", [
              [
                "views <= 0 and invalid strings show error",
                async () => {
                  for (const bad of ["", "0", "-5", "1e2", "1000000000001"]) {
                    await viewsInput.fill(bad);
                    await calcBtn.click();
                    await page
                      .getByText("Enter a valid view count greater than zero")
                      .waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "blank/0 optional likes, comments, shares render 0.00% Needs Improvement",
                async () => {
                  await viewsInput.fill("1000");
                  await likesInput.fill("");
                  await commentsInput.fill("0");
                  await sharesInput.fill("");
                  await calcBtn.click();
                  await page.getByText("0.00%").waitFor({ state: "visible" });
                  await page.getByText("Needs Improvement", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "negative, 1e2, and >1e12 in likes/comments/shares trigger non-negative error",
                async () => {
                  await likesInput.fill("-1");
                  await calcBtn.click();
                  await page
                    .getByText("Enter valid non-negative numbers for likes, comments, and shares")
                    .waitFor({ state: "visible" });

                  await likesInput.fill("10");
                  await commentsInput.fill("1e2");
                  await calcBtn.click();
                  await page
                    .getByText("Enter valid non-negative numbers for likes, comments, and shares")
                    .waitFor({ state: "visible" });

                  await commentsInput.fill("0");
                  await sharesInput.fill("1000000000001");
                  await calcBtn.click();
                  await page
                    .getByText("Enter valid non-negative numbers for likes, comments, and shares")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "rating threshold cliffs (1.99%, 2.00%, 4.99%, 5.00%, 9.99%, 10.00%)",
                async () => {
                  await viewsInput.fill("10000");
                  await commentsInput.fill("0");
                  await sharesInput.fill("0");

                  const cliffs = [
                    ["199", "1.99%", "Needs Improvement"],
                    ["200", "2.00%", "Average"],
                    ["499", "4.99%", "Average"],
                    ["500", "5.00%", "Good"],
                    ["999", "9.99%", "Good"],
                    ["1000", "10.00%", "Excellent"],
                  ];
                  for (const [likes, pct, label] of cliffs) {
                    await likesInput.fill(likes);
                    await calcBtn.click();
                    await page.getByText(pct, { exact: true }).waitFor({ state: "visible" });
                    await page.getByText(label, { exact: true }).waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "/api/history 500 failure does not block engagement calculation or throw pageerror",
                async () => {
                  await viewsInput.fill("5000");
                  await likesInput.fill("300");
                  await calcBtn.click();
                  await page.getByText("6.00%").waitFor({ state: "visible" });
                  await page.getByText("Good", { exact: true }).waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/history": { status: 500, body: { error: "History unavailable" } },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-title-ab-tester",
      tier: 2,
      feature: "youtube-title-ab-tester",
      title:
        "Title A/B Tester guards empty titles, rejects invalid winner, parses prose+JSON, clamps scores/confidence, handles 429/503 & resists XSS (6 checks)",
      checkCount: 6,
      async run() {
        let genCalls = 0;
        let genResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            let dialogFired = false;
            page.on("dialog", () => {
              dialogFired = true;
            });

            await gotoTool(page, ctx.baseUrl, "youtube-title-ab-tester");
            const titleAInput = page.getByLabel("Title Option A");
            const titleBInput = page.getByLabel("Title Option B");
            const submitBtn = page.getByRole("button", { name: "Run 1,000-Impression Simulation" });

            await runChecks("t2:youtube-title-ab-tester", [
              [
                "either title whitespace-only shows error with zero /api/generate calls",
                async () => {
                  await titleAInput.fill("Title A Only");
                  await titleBInput.fill("   ");
                  await submitBtn.click();
                  await page
                    .getByText("Enter both Title Option A and Title Option B to run the comparison.")
                    .waitFor({ state: "visible" });
                  assertEqual(genCalls, 0);
                },
              ],
              [
                "invalid winner ('invalid') errors without incrementing usage",
                async () => {
                  await titleBInput.fill("Title B");
                  genResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        winner: "invalid",
                        confidence: 80,
                        titleA: { score: 80 },
                        titleB: { score: 70 },
                      }),
                    },
                  };
                  await submitBtn.click();
                  await page
                    .getByText("AI returned an unexpected comparison format. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-ab-tester"), 0);
                },
              ],
              [
                "HTTP 429 and 503 propagate error without incrementing usage",
                async () => {
                  genResponse = { status: 429, body: { error: "AB rate limited" } };
                  await submitBtn.click();
                  await page.getByText("AB rate limited").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-ab-tester"), 0);

                  genResponse = { status: 503, body: { error: "AB AI offline" } };
                  await submitBtn.click();
                  await page.getByText("AB AI offline").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-ab-tester"), 0);
                },
              ],
              [
                "prose-wrapped JSON with escaped quotes recovers and declares Title B Winner",
                async () => {
                  genResponse = {
                    status: 200,
                    body: {
                      result:
                        'Analysis:\n{"winner":"B","confidence":85,"analysis":"Has \\"hook\\"","titleA":{"score":70},"titleB":{"score":88}}',
                    },
                  };
                  await submitBtn.click();
                  await page
                    .getByText("Title B is the Likely Winner")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-title-ab-tester"), 1);
                },
              ],
              [
                "clamps score 0..100, confidence 50..99, defaults impulse_rating & renders XSS title safely",
                async () => {
                  await titleAInput.fill("<img src=x onerror=alert(1)>");
                  genResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        winner: "A",
                        confidence: 10,
                        analysis: "Clamped test",
                        titleA: { score: -20, impulse_rating: "Extreme" },
                        titleB: { score: 250, impulse_rating: "Invalid" },
                      }),
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("AI CONFIDENCE: 50%").waitFor({ state: "visible", timeout: 8_000 });
                  await page.locator("h4", { hasText: "<img src=x onerror=alert(1)>" }).waitFor({
                    state: "visible",
                  });
                  assertEqual(dialogFired, false, "Zero XSS dialogs fired");
                  const mainText = await page.locator("main").innerText();
                  assertIncludes(mainText, "Impulse: Medium");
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

        // 6th check: confidence upper clamp 99 & score 100 in fresh page
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-ab-tester");
            await page.getByLabel("Title Option A").fill("A");
            await page.getByLabel("Title Option B").fill("B");
            await page.getByRole("button", { name: "Run 1,000-Impression Simulation" }).click();
            await page.getByText("AI CONFIDENCE: 99%").waitFor({ state: "visible", timeout: 8_000 });
            const scores = await page.locator("p.text-2xl.font-bold.text-blue-600").allInnerTexts();
            assertEqual(scores[0]?.trim(), "0");
            assertEqual(scores[1]?.trim(), "100");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify({
                      winner: "B",
                      confidence: 150,
                      titleA: { score: -1 },
                      titleB: { score: 999 },
                    }),
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-subscriber-count-checker",
      tier: 2,
      feature: "youtube-subscriber-count-checker",
      title:
        "Subscriber Count Checker guards whitespace, shows Hidden subs, prevents 0-video division NaN, blocks untrusted avatar host, rejects {} & handles 503 (6 checks)",
      checkCount: 6,
      async run() {
        let apiCalls = 0;
        let apiResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-subscriber-count-checker");
            const input = page.getByLabel("Channel URL, handle, or video URL");
            const submitBtn = page.getByRole("button", { name: "Check Count" });

            await runChecks("t2:youtube-subscriber-count-checker:main", [
              [
                "whitespace-only query shows error with zero /api/channel-id calls",
                async () => {
                  await input.fill("   ");
                  await submitBtn.click();
                  await page
                    .getByText("Enter a YouTube channel URL, handle, or video URL")
                    .waitFor({ state: "visible" });
                  assertEqual(apiCalls, 0);
                },
              ],
              [
                "empty {} API payload errors without incrementing usage",
                async () => {
                  await input.fill("@EmptyPayload");
                  apiResponse = { status: 200, body: {} };
                  await submitBtn.click();
                  await page
                    .getByText("Channel statistics were unavailable in the response. Please try another channel.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-subscriber-count-checker"), 0);
                },
              ],
              [
                "HTTP 503 displays server error without incrementing usage",
                async () => {
                  apiResponse = { status: 503, body: { error: "YouTube quota exhausted" } };
                  await submitBtn.click();
                  await page.getByText("YouTube quota exhausted").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-subscriber-count-checker"), 0);
                },
              ],
              [
                "hiddenSubscriberCount: true displays Hidden and computes Avg. Views 5K",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      id: "UC123",
                      title: "HiddenCreator",
                      statistics: {
                        hiddenSubscriberCount: true,
                        subscriberCount: "0",
                        videoCount: "10",
                        viewCount: "50000",
                      },
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("Hidden", { exact: true }).waitFor({ state: "visible", timeout: 8_000 });
                  await page.getByText("5K", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "zero videos (videoCount: '0') and bad subscriberCount render Unavailable without NaN/Infinity",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      id: "UC1",
                      title: "NewCh",
                      statistics: {
                        subscriberCount: "bad",
                        videoCount: "0",
                        viewCount: null,
                      },
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("NewCh").waitFor({ state: "visible", timeout: 8_000 });
                  assert((await page.getByText("Unavailable", { exact: true }).count()) >= 2);
                  const mainText = await page.locator("main").innerText();
                  assert(!/\bNaN\b|\bInfinity\b/.test(mainText));
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            allowServer5xx: true,
            handlers: {
              api: {
                "/api/channel-id": async () => {
                  apiCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );

        // 6th check: untrusted avatar host falls back to monogram in fresh context
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-subscriber-count-checker");
            await page.getByLabel("Channel URL, handle, or video URL").fill("@EvilAvatar");
            await page.getByRole("button", { name: "Check Count" }).click();
            await page.getByText("UntrustedAvatarCh").waitFor({ state: "visible", timeout: 8_000 });
            assertEqual(
              await page.locator('img[alt*="YouTube channel avatar"]').count(),
              0,
              "Untrusted avatar host blocked from <img>",
            );
          },
          {
            handlers: {
              api: {
                "/api/channel-id": {
                  status: 200,
                  body: {
                    id: "UC999",
                    title: "UntrustedAvatarCh",
                    thumbnails: { high: { url: "https://evil.com/avatar.png" } },
                    statistics: { subscriberCount: "100", videoCount: "5", viewCount: "500" },
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-sponsorship-calculator",
      tier: 2,
      feature: "youtube-sponsorship-calculator",
      title:
        "Sponsorship Calculator tests views<=0, $120/$450 floor clamps, 0-100% engagement, dual clipboard rejection, XSS media kit & query sync (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          let dialogFired = false;
          page.on("dialog", () => {
            dialogFired = true;
          });

          await gotoTool(page, ctx.baseUrl, "youtube-sponsorship-calculator");
          const ws = page.locator(".studio-console-3d");
          const viewsInput = ws.getByLabel("Average Views per Video (Median of last 10)");
          const engagementInput = ws.locator('input[placeholder="5.8"]');

          await runChecks("t2:youtube-sponsorship-calculator", [
            [
              "views <= 0 and invalid strings hide results and show role=status guard",
              async () => {
                for (const bad of ["", "0", "-5", "1e2", "1000000000001"]) {
                  await viewsInput.fill(bad);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                  assertEqual(await ws.getByText("Estimated Brand Deal Quote").count(), 0);
                }
              },
            ],
            [
              "minimum base floor clamps at $120 (integration) and $450 (dedicated)",
              async () => {
                await viewsInput.fill("100");
                await ws.getByRole("button", { name: /60-90s Mid-Roll Integration/i }).click();
                const baselineBlock = ws.getByText("Baseline Value").locator("..");
                assertIncludes(await baselineBlock.innerText(), "$120");

                await ws.getByRole("button", { name: /Full Dedicated Video/i }).click();
                assertIncludes(await baselineBlock.innerText(), "$450");
              },
            ],
            [
              "engagement rate 0 and 100 are valid while -1, 100.1, 1e2 show default 5.8% notice",
              async () => {
                await engagementInput.fill("0");
                assertEqual(await ws.getByText(/using 5\.8% default/i).count(), 0);
                await ws.locator("#media-kit-card").getByText("0%", { exact: true }).waitFor({ state: "visible" });

                await engagementInput.fill("100");
                assertEqual(await ws.getByText(/using 5\.8% default/i).count(), 0);
                await ws.locator("#media-kit-card").getByText("100%", { exact: true }).waitFor({ state: "visible" });

                for (const badEng of ["-1", "100.1", "1e2"]) {
                  await engagementInput.fill(badEng);
                  await ws.getByText(/Enter 0–100% \(using 5\.8% default until valid\)/i).waitFor({
                    state: "visible",
                  });
                }
              },
            ],
            [
              "clipboard write rejection on BOTH Copy Pitch Template and Copy Active Script shows alerts",
              async () => {
                await ws.getByRole("button", { name: "Copy Pitch Template" }).click();
                await ws
                  .locator('[role="alert"]')
                  .filter({ hasText: "Could not copy. Select and copy the pitch below manually." })
                  .waitFor({ state: "visible" });

                await ws.getByRole("button", { name: "Copy Active Script" }).click();
                await ws
                  .locator('[role="alert"]')
                  .filter({
                    hasText: "Could not copy script. Select and copy the email template below manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "XSS strings in Channel Handle and Contact Email render as inert text",
              async () => {
                await ws.locator('input[placeholder="@YourChannel"]').fill("<script>alert(1)</script>");
                await ws.locator('input[placeholder="sponsor@channel.com"]').fill("<img src=x onerror=alert(2)>");
                const kitText = await ws.locator("#media-kit-card").innerText();
                assertIncludes(kitText, "<script>alert(1)</script>");
                assertEqual(dialogFired, false, "Zero XSS dialogs fired");
              },
            ],
            [
              "URL ?views=0 keeps 25000 default while ?views=50k syncs 50000",
              async () => {
                await gotoTool(page, ctx.baseUrl, "youtube-sponsorship-calculator", "?views=0");
                assertEqual(await viewsInput.inputValue(), "25000");

                await gotoTool(page, ctx.baseUrl, "youtube-sponsorship-calculator", "?views=50k");
                assertEqual(await viewsInput.inputValue(), "50000");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-channel-valuation-calculator",
      tier: 2,
      feature: "youtube-channel-valuation-calculator",
      title:
        "Channel Valuation tests 0/0/0 vs 1000/0/0, invalid streams, 16.0x floor, 45.0x ceiling, 85%/86% AdSense cliff & ?monthlyNet sync (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-channel-valuation-calculator");

          const adsInput = page.getByLabel("Monthly AdSense Net ($)");
          const sponsorInput = page.getByLabel("Monthly Sponsorship Net ($)");
          const affInput = page.getByLabel("Monthly Affiliates/Merch Net ($)");
          const growthSelect = page
            .locator("label", { hasText: "Year-Over-Year Channel Trajectory" })
            .locator("..")
            .locator("select");
          const modelSelect = page
            .locator("label", { hasText: "Channel Model & Operational Transferability" })
            .locator("..")
            .locator("select");

          await runChecks("t2:youtube-channel-valuation-calculator", [
            [
              "0/0/0 shows role=status guard while 1000/0/0 computes valid valuation",
              async () => {
                await adsInput.fill("0");
                await sponsorInput.fill("0");
                await affInput.fill("0");
                await page.locator('[role="status"]').waitFor({ state: "visible" });

                await adsInput.fill("1000");
                await page.getByText("Estimated Channel Enterprise Value").waitFor({ state: "visible" });
              },
            ],
            [
              "invalid numeric inputs (1e2, -10, Infinity, >1e12) invalidate total",
              async () => {
                await adsInput.fill("2500");
                for (const bad of ["1e2", "-10", "Infinity", "1000000000001"]) {
                  await sponsorInput.fill(bad);
                  await page.locator('[role="status"]').waitFor({ state: "visible" });
                }
              },
            ],
            [
              "multiple floor clamps to 16.0x Monthly",
              async () => {
                await adsInput.fill("9000");
                await sponsorInput.fill("0");
                await affInput.fill("0");
                await growthSelect.selectOption("declining");
                await modelSelect.selectOption("personal");
                await page.getByText("16.0x Monthly").waitFor({ state: "visible" });
              },
            ],
            [
              "multiple ceiling clamps to 45.0x Monthly",
              async () => {
                await adsInput.fill("2500");
                await sponsorInput.fill("1800");
                await affInput.fill("700");
                await growthSelect.selectOption("hyper");
                await modelSelect.selectOption("faceless");
                await page.getByText("45.0x Monthly").waitFor({ state: "visible" });
              },
            ],
            [
              "AdSense concentration cliff 85% (28.0x) vs 86% (25.8x)",
              async () => {
                await growthSelect.selectOption("flat");
                await modelSelect.selectOption("hybrid");
                await adsInput.fill("850");
                await sponsorInput.fill("150");
                await affInput.fill("0");
                await page.getByText("28.0x Monthly").waitFor({ state: "visible" });

                await adsInput.fill("860");
                await sponsorInput.fill("140");
                await page.getByText("25.8x Monthly").waitFor({ state: "visible" });
              },
            ],
            [
              "URL ?monthlyNet=-50 ignored (keeps 2500) while ?monthlyNet=10k applies 10000",
              async () => {
                await gotoTool(
                  page,
                  ctx.baseUrl,
                  "youtube-channel-valuation-calculator",
                  "?monthlyNet=-50",
                );
                assertEqual(await adsInput.inputValue(), "2500");

                await gotoTool(
                  page,
                  ctx.baseUrl,
                  "youtube-channel-valuation-calculator",
                  "?monthlyNet=10k",
                );
                assertEqual(await adsInput.inputValue(), "10000");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-tax-deduction-calculator",
      tier: 2,
      feature: "youtube-tax-deduction-calculator",
      title:
        "Tax Deduction Calculator validates gross<=0, tax rate 0/100/100.1/-1/1e2, caps expenses at gross, validates expense errors & switches jurisdictions (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-tax-deduction-calculator");
          const ws = page.locator(".studio-console-3d");

          const grossInput = ws.getByLabel(/Gross Annual Creator Revenue/i);
          const rateInput = ws.getByLabel("Assumed marginal tax rate (%)");
          const camerasInput = ws.getByLabel("Cameras & Audio Gear");
          const contractorsInput = ws.getByLabel("Contractors & Editors");

          await runChecks("t2:youtube-tax-deduction-calculator", [
            [
              "gross income <= 0 and invalid strings show role=status guard",
              async () => {
                for (const bad of ["", "0", "-1", "1e2", "1000000000001"]) {
                  await grossInput.fill(bad);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                }
                await grossInput.fill("45000");
              },
            ],
            [
              "assumed tax rate 0 & 100 valid while 100.1, -1, 1e2 trigger role=status guard",
              async () => {
                await rateInput.fill("0");
                assertEqual(await ws.locator('[role="status"]').count(), 0);
                await rateInput.fill("100");
                assertEqual(await ws.locator('[role="status"]').count(), 0);

                for (const badRate of ["100.1", "-1", "1e2"]) {
                  await rateInput.fill(badRate);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                }
                await rateInput.fill("30");
              },
            ],
            [
              "expenses exceeding gross revenue floor net at $0, cap savings at gross*rate & cap ratio at 100%",
              async () => {
                await grossInput.fill("10000");
                await camerasInput.fill("25000");
                const savingsCard = ws.getByText("Illustrative Tax Reduction").locator("..");
                assertIncludes(await savingsCard.innerText(), "$3,000");
                const netCard = ws.getByText("Revenue Less Expenses (Floor 0)").locator("..");
                assertIncludes(await netCard.innerText(), "$0");
                await ws.getByText("100% of gross revenue represented by expenses").waitFor({
                  state: "visible",
                });
              },
            ],
            [
              "negative (-100) and 1e2 in Contractors & Editors trigger role=status guard",
              async () => {
                for (const badExp of ["-100", "1e2"]) {
                  await contractorsInput.fill(badExp);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                }
                await contractorsInput.fill("4800");
              },
            ],
            [
              "jurisdiction switch US -> UK -> SG updates symbols (£ / S$) and filing form",
              async () => {
                await ws.getByRole("button", { name: "UK (£)" }).click();
                await ws.getByText("Self-Assessment SA100").waitFor({ state: "visible" });
                await ws.getByLabel(/Gross Annual Creator Revenue \(£\)/i).waitFor({ state: "visible" });

                await ws.getByRole("button", { name: "SG (S$)" }).click();
                await ws.getByText("Form B (4-Line Trade Statement)").waitFor({ state: "visible" });
                await ws.getByLabel(/Gross Annual Creator Revenue \(S\$\)/i).waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-llc-vs-s-corp-tax-savings-calculator",
      tier: 2,
      feature: "youtube-llc-vs-s-corp-tax-savings-calculator",
      title:
        "LLC vs S-Corp validates profit/salary/overhead, allows 0 overhead, clamps 30%-85% salary, handles unreachable break-even, SS cap & clipboard error (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-llc-vs-s-corp-tax-savings-calculator");

          const profitInput = page.locator('input[placeholder="e.g. 120000"]');
          const salaryInput = page.locator('input[placeholder="e.g. 50"]');
          const overheadInput = page.locator('input[placeholder="e.g. 1800"]');
          const stateSelect = page
            .locator("label", { hasText: "State of Residence" })
            .locator("..")
            .locator("select");

          await runChecks("t2:youtube-llc-vs-s-corp-tax-savings-calculator", [
            [
              "profit<=0, salary<=0, overhead<0, 1e2, and >1e12 trigger role=status guard",
              async () => {
                for (const [p, s, o] of [
                  ["0", "50", "1800"],
                  ["120000", "0", "1800"],
                  ["120000", "50", "-1"],
                  ["1e2", "50", "1800"],
                  ["1000000000001", "50", "1800"],
                ]) {
                  await profitInput.fill(p);
                  await salaryInput.fill(s);
                  await overheadInput.fill(o);
                  await page
                    .getByText(/Enter valid positive numbers for Annual Creator Net Profit/i)
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "overhead=0 is valid boundary without warning",
              async () => {
                await profitInput.fill("120000");
                await salaryInput.fill("50");
                await overheadInput.fill("0");
                await stateSelect.selectOption("WY");
                await page.getByText("Annual Creator Take-Home Decision").waitFor({ state: "visible" });
                assertEqual(
                  await page
                    .getByText(/Enter valid positive numbers for Annual Creator Net Profit/i)
                    .count(),
                  0,
                );
              },
            ],
            [
              "W-2 salary ratio clamps 29%->30% and 86%->85% with notice, 30% & 85% clean",
              async () => {
                await salaryInput.fill("29");
                await page
                  .getByText("Reasonable salary ratio is clamped between 30% and 85% for S-Corp modeling.")
                  .waitFor({ state: "visible" });

                await salaryInput.fill("30");
                assertEqual(
                  await page.getByText(/Reasonable salary ratio is clamped/i).count(),
                  0,
                );

                await salaryInput.fill("85");
                assertEqual(
                  await page.getByText(/Reasonable salary ratio is clamped/i).count(),
                  0,
                );

                await salaryInput.fill("86");
                await page
                  .getByText("Reasonable salary ratio is clamped between 30% and 85% for S-Corp modeling.")
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "unprofitable S-Corp ($20k CA) and unreachable >$10M break-even render cleanly",
              async () => {
                await stateSelect.selectOption("CA");
                await profitInput.fill("20000");
                await salaryInput.fill("50");
                await overheadInput.fill("1800");
                await page.getByText(/Stay Default LLC \(Save \$/i).waitFor({ state: "visible" });

                await salaryInput.fill("85");
                await overheadInput.fill("500000");
                await page
                  .getByText(/S-Corp rarely breaks even at this salary ratio and overhead\./i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Social Security wage cap ($184,500 vs $500,000) computes without NaN",
              async () => {
                await overheadInput.fill("1800");
                await salaryInput.fill("85");
                for (const p of ["184500", "500000"]) {
                  await profitInput.fill(p);
                  await page.getByText("Annual Creator Take-Home Decision").waitFor({ state: "visible" });
                  const mainText = await page.locator("main").innerText();
                  assert(!/\bNaN\b/.test(mainText));
                }
              },
            ],
            [
              "clipboard write rejection on Copy CPA Summary shows role=alert error",
              async () => {
                await page.getByRole("button", { name: "Copy CPA Summary" }).click();
                await page
                  .locator('[role="alert"]')
                  .filter({
                    hasText:
                      "Could not copy CPA summary. Please copy the breakdown numbers manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
      tier: 2,
      feature: "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
      title:
        "Membership Fee Calculator validates members/tierPrice/merch, handles micro-tier Stripe reversal, $1.11 tie flip & 100k members formatting (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(
            page,
            ctx.baseUrl,
            "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
          );
          const ws = page.locator(".studio-console-3d");

          const membersInput = ws.locator('input[placeholder="e.g. 500"]');
          const priceInput = ws.locator('input[placeholder="e.g. 10.00"]');
          const merchInput = ws.locator('input[placeholder="e.g. 1500"]');

          await runChecks("t2:patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator", [
            [
              "members<=0 or tierPrice<=0 or invalid strings show role=status guard",
              async () => {
                for (const [m, p] of [
                  ["0", "10"],
                  ["500", "0"],
                  ["-1", "10"],
                  ["1e2", "10"],
                  ["500", "1000000000001"],
                ]) {
                  await membersInput.fill(m);
                  await priceInput.fill(p);
                  await ws.locator('[role="status"]').waitFor({ state: "visible" });
                }
              },
            ],
            [
              "merch=0 is valid boundary while merch=-1 triggers role=status guard",
              async () => {
                await membersInput.fill("500");
                await priceInput.fill("10");
                await merchInput.fill("0");
                assertEqual(await ws.locator('[role="status"]').count(), 0);

                await merchInput.fill("-1");
                await ws.locator('[role="status"]').waitFor({ state: "visible" });
                await merchInput.fill("0");
              },
            ],
            [
              "micro-tier ($0.25) triggers Stripe >100% clamp note and YouTube Memberships winner flip",
              async () => {
                await membersInput.fill("100");
                await priceInput.fill("0.25");
                await ws.getByText(/Saved with YouTube Memberships/i).waitFor({ state: "visible" });
                await ws
                  .getByText(/On micro-tiers where per-member Stripe fees \(\$0\.30 \+ 2\.9%\) exceed gross revenue/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "tie boundary (~$1.107/mo) flips cleanly without -$0 or NaN",
              async () => {
                await membersInput.fill("100");
                await priceInput.fill("1.107");
                await ws.getByText("$0/year Difference", { exact: true }).waitFor({ state: "visible" });

                await priceInput.fill("1.11");
                await ws.getByText(/Extra with Fourthwall/i).waitFor({ state: "visible" });
                const mainText = await ws.innerText();
                assert(!/-\$0|\bNaN\b/.test(mainText));
              },
            ],
            [
              "high-volume 100000 members formats large numbers cleanly",
              async () => {
                await membersInput.fill("100000");
                await priceInput.fill("10");
                await ws.getByText(/\$[\d,]+/i).first().waitFor({ state: "visible" });
                const mainText = await ws.innerText();
                assert(!/\bNaN\b|\bInfinity\b/.test(mainText));
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-shorts-music-royalty-split-calculator",
      tier: 2,
      feature: "youtube-shorts-music-royalty-split-calculator",
      title:
        "Shorts Music Split validates views/RPM, 0%/100% splits, negative track %, >100% proportional normalization & sub-cent RPM (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-shorts-music-royalty-split-calculator");

          const viewsInput = page.locator('input[placeholder="e.g. 10000000 or 10M"]');
          const rpmInput = page.locator('input[placeholder="e.g. 0.08"]');
          const zeroInput = page.locator('input[placeholder="30"]');
          const oneInput = page.locator('input[placeholder="50"]');

          await runChecks("t2:youtube-shorts-music-royalty-split-calculator", [
            [
              "views<=0 or baseRpm<=0 or invalid strings show role=status guard",
              async () => {
                for (const [v, r] of [
                  ["0", "0.08"],
                  ["10000000", "0"],
                  ["10000000", "-0.01"],
                  ["1e2", "0.08"],
                  ["1000000000001", "0.08"],
                ]) {
                  await viewsInput.fill(v);
                  await rpmInput.fill(r);
                  await page.locator('[role="status"]').waitFor({ state: "visible" });
                }
                await viewsInput.fill("10000000");
                await rpmInput.fill("0.08");
              },
            ],
            [
              "0%/0% gives 100% 2+ Tracks (67% lost) and 100%/0% gives 0% lost",
              async () => {
                await zeroInput.fill("0");
                await oneInput.fill("0");
                await page.getByText("100%", { exact: true }).waitFor({ state: "visible" });
                await page.getByText("67%").first().waitFor({ state: "visible" });

                await zeroInput.fill("100");
                await oneInput.fill("0");
                await page.getByText("-$0/month").waitFor({ state: "visible" });
              },
            ],
            [
              "negative track percentage (-5) triggers role=status guard",
              async () => {
                await zeroInput.fill("-5");
                await page.locator('[role="status"]').waitFor({ state: "visible" });
                await zeroInput.fill("30");
              },
            ],
            [
              "over-100% cliff (50+50 clean vs 60+60 normalized 50% / 50% / 0%)",
              async () => {
                await zeroInput.fill("50");
                await oneInput.fill("50");
                assertEqual(await page.getByText(/exceed 100%/i).count(), 0);

                await zeroInput.fill("60");
                await oneInput.fill("60");
                await page
                  .getByText(/0-Track \+ 1-Track percentages exceed 100%.*\(50% \/ 50% \/ 0%\)/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "sub-cent RPM (0.001) renders 3-decimal effective RPM ($0.001) without NaN",
              async () => {
                await zeroInput.fill("100");
                await oneInput.fill("0");
                await viewsInput.fill("10000");
                await rpmInput.fill("0.001");
                await page.getByText("$0.001").waitFor({ state: "visible" });
                const mainText = await page.locator("main").innerText();
                assert(!/\bNaN\b/.test(mainText));
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-ads-cost-calculator",
      tier: 2,
      feature: "youtube-ads-cost-calculator",
      title:
        "Ads Cost Calculator validates Budget/Views modes, enforces $10/100 floors, formats JPY 0-decimals & handles clipboard rejection (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-ads-cost-calculator");
          const ws = page.locator(".studio-console-3d");

          await runChecks("t2:youtube-ads-cost-calculator", [
            [
              "budget<=0 and invalid strings in Budget mode show role=status guard",
              async () => {
                const budgetInput = ws.locator('input[placeholder="1000 or 1k"]');
                for (const bad of ["", "0", "-100", "1e2", "1000000000001"]) {
                  await budgetInput.fill(bad);
                  await ws
                    .getByText(/Enter a valid positive ad budget/i)
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "views<=0 and invalid strings in Target Views mode show role=status guard",
              async () => {
                await ws.getByRole("button", { name: "Calculate Budget for Target Views" }).click();
                const viewsInput = ws.locator('input[placeholder="35000 or 35k"]');
                for (const bad of ["0", "1e2"]) {
                  await viewsInput.fill(bad);
                  await ws
                    .getByText(/Enter a valid positive target view count/i)
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "minimum floor clamps ($10 budget floor & 100 views floor)",
              async () => {
                await ws.locator('input[placeholder="35000 or 35k"]').fill("5");
                const viewsCard = ws.getByText("Projected Views").locator("..");
                assertEqual((await viewsCard.innerText()).includes("100"), true, "Views floor 100");

                await ws.getByRole("button", { name: "Calculate Views from Budget" }).click();
                await ws.locator('input[placeholder="1000 or 1k"]').fill("1");
                const budgetCard = ws.getByText(/Estimated Budget/i).locator("..");
                assertIncludes(await budgetCard.innerText(), "$10");
              },
            ],
            [
              "JPY currency formats CPV without decimals vs USD 3-decimal CPV",
              async () => {
                await ws.locator('input[placeholder="1000 or 1k"]').fill("1000");
                const cpvRow = ws.getByText("Average Cost Per View (CPV):").locator("..");
                assert(/\$\d+\.\d{3}/.test(await cpvRow.innerText()), "USD CPV has 3 decimals");

                await ws.getByLabel("Campaign display currency").selectOption("JPY");
                const jpyText = await cpvRow.innerText();
                assertIncludes(jpyText, "¥");
                assert(!/¥\d+\.\d+/.test(jpyText), "JPY CPV has 0 decimals");
                await ws.getByLabel("Campaign display currency").selectOption("USD");
              },
            ],
            [
              "clipboard write rejection on Copy Campaign Forecast Report shows role=alert",
              async () => {
                await ws.getByRole("button", { name: "Copy Campaign Forecast Report" }).click();
                await ws
                  .locator('[role="alert"]')
                  .filter({
                    hasText: "Could not copy forecast report. Select and copy the metrics manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-adsense-fee-calculator",
      tier: 2,
      feature: "youtube-adsense-fee-calculator",
      title:
        "AdSense Fee Calculator validates earnings<=0, US % 0..100, $20/$21 wire fee cliff, W-8BEN tax cliff, 'other' link & clipboard failure (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-adsense-fee-calculator");

          const earningsInput = page.locator('input[placeholder="3000 or 3k"]');
          const countrySelect = page
            .locator("label", { hasText: "Your Payout Receiving Country" })
            .locator("..")
            .locator("select");
          const usInput = page.locator('input[placeholder="45"]');

          await runChecks("t2:youtube-adsense-fee-calculator", [
            [
              "monthly earnings <= 0 and invalid strings show role=status guard",
              async () => {
                for (const bad of ["", "0", "-50", "1e2", "1000000000001"]) {
                  await earningsInput.fill(bad);
                  await page
                    .getByText(/Enter a valid monthly AdSense payout greater than \$0/i)
                    .waitFor({ state: "visible" });
                }
                await earningsInput.fill("3000");
              },
            ],
            [
              "US view % 0 and 100 valid while -1/101/1e2 show guard",
              async () => {
                await countrySelect.selectOption("singapore");
                await usInput.fill("0");
                assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0);

                await usInput.fill("100");
                await page.getByText("US W-8BEN Tax Withholding:").waitFor({ state: "visible" });

                for (const badUs of ["-1", "101", "1e2"]) {
                  await usInput.fill(badUs);
                  await page
                    .getByText(/Enter a US view percentage between 0 and 100/i)
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "Wire Fee Exceeds Payout exact cliff ($20 vs $21 for uk)",
              async () => {
                await countrySelect.selectOption("uk");
                await earningsInput.fill("20");
                await page.getByText(/Wire Fee Exceeds Payout:/i).waitFor({ state: "visible" });
                await page.getByText("~$0", { exact: true }).waitFor({ state: "visible" });

                await earningsInput.fill("21");
                assertEqual(await page.getByText(/Wire Fee Exceeds Payout:/i).count(), 0);
              },
            ],
            [
              "30% W-8BEN pushes post-tax payout below $22 wire fee ($25 for singapore @ 100% US)",
              async () => {
                await countrySelect.selectOption("singapore");
                await usInput.fill("100");
                await earningsInput.fill("25");
                await page.getByText(/Wire Fee Exceeds Payout:/i).waitFor({ state: "visible" });
              },
            ],
            [
              "'other' country profile cross-link resolves to /tools/youtube-earnings-calculator",
              async () => {
                await countrySelect.selectOption("other");
                const link = page.getByRole("link", { name: /Model Other Global Countries/i });
                assertEqual(
                  await link.getAttribute("href"),
                  "/tools/youtube-earnings-calculator",
                );
              },
            ],
            [
              "clipboard write rejection on Copy Payout Fee Audit Report shows role=alert",
              async () => {
                await earningsInput.fill("3000");
                await page.getByRole("button", { name: "Copy Payout Fee Audit Report" }).click();
                await page
                  .locator('[role="alert"]')
                  .filter({
                    hasText: "Could not copy report. Please copy the payout numbers manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-watch-hours-calculator",
      tier: 2,
      feature: "youtube-watch-hours-calculator",
      title:
        "Watch Hours Calculator tests 0 vs negative/invalid, retention 100/100.1, 100+ years cliff, over-target completion & clipboard/print resilience (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await page.addInitScript(() => {
            window.open = () => null;
          });

          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");

          const hoursInput = page.getByLabel("Current Public Watch Hours");
          const subsInput = page.getByLabel("Current Subscribers");
          const lengthInput = page.getByLabel("Average Video Length (Minutes)");
          const retentionInput = page.getByLabel("Average Retention / View Duration (%)");
          const uploadsInput = page.getByLabel("Weekly Upload Frequency");

          await runChecks("t2:youtube-watch-hours-calculator", [
            [
              "hours=0 & subs=0 valid (0%) while negative/zero duration/1e2/>1e12 show guard",
              async () => {
                await hoursInput.fill("0");
                await subsInput.fill("0");
                await page.getByText("0% Overall Eligibility Complete").waitFor({ state: "visible" });

                for (const [field, val] of [
                  [hoursInput, "-1"],
                  [lengthInput, "0"],
                  [retentionInput, "0"],
                  [uploadsInput, "0"],
                  [hoursInput, "1e2"],
                  [hoursInput, "1000000000001"],
                ]) {
                  await field.fill(val);
                  await page
                    .getByText(
                      "Enter valid non-negative numbers for your watch hours, subscribers, and video duration.",
                    )
                    .waitFor({ state: "visible" });
                  // Restore valid value
                  await hoursInput.fill("0");
                  await lengthInput.fill("10");
                  await retentionInput.fill("40");
                  await uploadsInput.fill("2");
                }
              },
            ],
            [
              "retention 100% valid while 100.1% triggers role=status guard",
              async () => {
                await retentionInput.fill("100");
                assertEqual(await page.locator('[role="status"]').count(), 0);
                await retentionInput.fill("100.1");
                await page.locator('[role="status"]').waitFor({ state: "visible" });
                await retentionInput.fill("40");
              },
            ],
            [
              "100+ years clamp cliff (uploads=0.02 -> 8000 wks > 5200 vs 0.04 -> 4000 wks)",
              async () => {
                await hoursInput.fill("0");
                await uploadsInput.fill("0.02");
                await page.getByText("100+ years", { exact: true }).first().waitFor({ state: "visible" });

                await uploadsInput.fill("0.04");
                assertEqual(await page.getByText("100+ years", { exact: true }).count(), 0);
              },
            ],
            [
              "over-target completion (hours=5000, subs=1500) clamps to 0 hrs, 0 subs & 100%",
              async () => {
                await hoursInput.fill("5000");
                await subsInput.fill("1500");
                await page.getByText("100% Overall Eligibility Complete").waitFor({ state: "visible" });
                await page.getByText("0 hrs", { exact: true }).waitFor({ state: "visible" });
                await page.getByText("0 more", { exact: true }).waitFor({ state: "visible" });
                await page.getByText("Subscriber requirement already met!").waitFor({ state: "visible" });
              },
            ],
            [
              "clipboard failure & popup-blocked Print Blueprint handle cleanly without pageerror",
              async () => {
                await page.getByRole("button", { name: "Copy Plan" }).click();
                await page
                  .locator('[role="alert"]')
                  .filter({
                    hasText:
                      "Could not copy monetization plan. Please copy the roadmap metrics manually.",
                  })
                  .waitFor({ state: "visible" });
                await page.getByRole("button", { name: "Print Blueprint" }).click();
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-shorts-vs-long-form-calculator",
      tier: 2,
      feature: "youtube-shorts-vs-long-form-calculator",
      title:
        "Shorts vs Long-Form tests 0/0 invalid, single-side 0 ratios, invalid strings, duration/count min guards & clipboard failure (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-shorts-vs-long-form-calculator");

          const longInput = page.locator('input[placeholder="e.g. 50000 or 50k"]');
          const shortsInput = page.locator('input[placeholder="e.g. 80000 or 80k"]');
          const durationInput = page.locator('input[type="number"][min="2"]');
          const shortsCountInput = page.locator('input[type="number"][min="1"]');

          await runChecks("t2:youtube-shorts-vs-long-form-calculator", [
            [
              "both longViews=0 and shortsViews=0 show role=status guard",
              async () => {
                await longInput.fill("0");
                await shortsInput.fill("0");
                await page
                  .getByText(/Enter valid non-negative numbers.*with at least one positive view count/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "single-side zero shows Long-Form Only (shorts=0) and 0.0x Ratio (long=0)",
              async () => {
                await longInput.fill("50000");
                await shortsInput.fill("0");
                await page.getByText("Long-Form Only", { exact: true }).waitFor({ state: "visible" });

                await longInput.fill("0");
                await shortsInput.fill("50000");
                await page.getByText("0.0x Ratio", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "invalid inputs (-10, 1e2, >1e12) trigger role=status guard",
              async () => {
                await shortsInput.fill("80000");
                for (const bad of ["-10", "1e2", "1000000000001"]) {
                  await longInput.fill(bad);
                  await page.locator('[role="status"]').waitFor({ state: "visible" });
                }
                await longInput.fill("50000");
              },
            ],
            [
              "duration=0 and shortsCount=0 reset to safe positive values (10 / 1)",
              async () => {
                await durationInput.fill("0");
                assertEqual(await durationInput.inputValue(), "10", "Duration resets to 10");
                await shortsCountInput.fill("0");
                assertEqual(await shortsCountInput.inputValue(), "1", "Shorts count resets to 1");
                const mainText = await page.locator("main").innerText();
                assert(!/\bNaN\b|\bInfinity\b/.test(mainText));
              },
            ],
            [
              "clipboard write rejection on Copy Strategy Report shows role=alert",
              async () => {
                await page.getByRole("button", { name: "Copy Strategy Report" }).click();
                await page
                  .locator('[role="alert"]')
                  .filter({
                    hasText:
                      "Could not copy summary. Select and copy the metrics above manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:creator-partnership-boost-calculator",
      tier: 2,
      feature: "creator-partnership-boost-calculator",
      title:
        "Creator Partnership Boost validates avgViews<=0, $150/$450 floors, None vs 90-day boost clauses, ?views sync & clipboard failure (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "creator-partnership-boost-calculator");

          const viewsInput = page.getByLabel("Average Views per Video (Last 10 Uploads)");
          const nicheSelect = page.locator("#partnership-niche-select");
          const slider = page.locator("#tier1-share-slider");

          await runChecks("t2:creator-partnership-boost-calculator", [
            [
              "avgViews <= 0 and invalid strings hide cards and show role=status guard",
              async () => {
                for (const bad of ["", "0", "-1", "1e2", "1000000000001"]) {
                  await viewsInput.fill(bad);
                  await page
                    .getByText(
                      "Enter a valid average view count greater than 0 to compute sponsorship and boost fees.",
                    )
                    .waitFor({ state: "visible" });
                  assertEqual(await page.getByText("Base Organic Integration Rate").count(), 0);
                }
              },
            ],
            [
              "minimum base floors $150 (integration) and $450 (dedicated)",
              async () => {
                await nicheSelect.selectOption("gaming");
                await viewsInput.fill("100");
                await slider.fill("10");
                const baseCard = page.getByText("Base Organic Integration Rate").locator("..");
                assertIncludes(await baseCard.innerText(), "$150");

                await page.getByRole("button", { name: /Full Dedicated Video/i }).click();
                assertIncludes(await baseCard.innerText(), "$450");
              },
            ],
            [
              "Boost None (0%) vs 90 Days (+75%) updates fee and email usage clause",
              async () => {
                await page.getByRole("button", { name: /None \(0%\)/i }).click();
                await page.getByText("+$0", { exact: true }).waitFor({ state: "visible" });
                const pre = page.locator("pre");
                assertIncludes(
                  await pre.innerText(),
                  "Usage Rights Clause: This fee covers organic channel upload",
                );

                await page.getByRole("button", { name: /90 Days \(\+75%\)/i }).click();
                assertIncludes(await pre.innerText(), "90-day flight");
              },
            ],
            [
              "clipboard write rejection on Copy Email & Usage Clause shows role=alert",
              async () => {
                await page.getByRole("button", { name: "Copy Email & Usage Clause" }).click();
                await page
                  .locator('[role="alert"]')
                  .filter({
                    hasText:
                      "Could not copy email clause. Select and copy the template below manually.",
                  })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "URL ?views=0/-10 keep 50000 default while ?views=250k syncs 250000",
              async () => {
                for (const badQuery of ["?views=0", "?views=-10"]) {
                  await gotoTool(
                    page,
                    ctx.baseUrl,
                    "creator-partnership-boost-calculator",
                    badQuery,
                  );
                  assertEqual(await viewsInput.inputValue(), "50000");
                }
                await gotoTool(
                  page,
                  ctx.baseUrl,
                  "creator-partnership-boost-calculator",
                  "?views=250k",
                );
                assertEqual(await viewsInput.inputValue(), "250000");
              },
            ],
          ]);
        });
      },
    },
  ];
}
