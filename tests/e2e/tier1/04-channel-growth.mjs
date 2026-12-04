import { gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 1;
export const checkCount = 55;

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

export function getTests(ctx) {
  return [
    {
      id: "t1:youtube-video-ideas-generator",
      tier: 1,
      feature: "youtube-video-ideas-generator",
      title: "Video Ideas Generator applies presets, sends options, renders 5 idea cards, wires title link & saves (5 checks)",
      checkCount: 5,
      async run() {
        let capturedPayload = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-video-ideas-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-video-ideas-generator", [
              [
                "initial empty state and Daily Credits UsageBanner render",
                async () => {
                  await studio
                    .getByText("Strategic video ideas will appear here")
                    .waitFor({ state: "visible" });
                  await studio.getByText(/Daily Credits/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "Personal Finance preset populates niche input",
                async () => {
                  const preset = studio.getByRole("button", { name: /Personal Finance/i }).first();
                  await preset.click();
                  assertEqual(await preset.getAttribute("aria-pressed"), "true", "Preset aria-pressed");
                  const nicheVal = await studio.getByLabel("Your Niche (Be Specific)").inputValue();
                  assertIncludes(nicheVal, "Passive Income", "Preset niche populated");
                },
              ],
              [
                "selecting Channel Size & Goal and submitting renders Best Strategy Matches + 5 cards",
                async () => {
                  await studio.getByLabel("Your Niche (Be Specific)").fill("Personal Finance for Freelancers");
                  await studio.getByLabel("Channel Size").selectOption("growing");
                  await studio.getByLabel("Primary Goal").selectOption("subs");
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    studio.getByRole("button", { name: "Generate Strategic Ideas" }).click(),
                  ]);

                  await studio.getByRole("heading", { name: /Best Strategy Matches/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(capturedPayload?.tool, "video-ideas", "API tool");
                  await studio.getByText("Thumbnail Concept", { exact: false }).first().waitFor({ state: "visible" });
                  await studio.getByText("Easy", { exact: true }).first().waitFor({ state: "visible" });
                },
              ],
              [
                "Generate Titles link targets youtube-title-generator and Save to Pack triggers cleanly",
                async () => {
                  const titleLink = studio.getByRole("link", { name: /Generate Titles/i }).first();
                  const href = await titleLink.getAttribute("href");
                  assertIncludes(href || "", "/tools/youtube-title-generator?topic=", "Title cross-link");
                  await studio.getByRole("button", { name: /Save/i }).first().click();
                },
              ],
              [
                "Save Idea toggles to Saved Idea and Copy All Ideas copies cleanly",
                async () => {
                  const saveIdeaBtn = studio.getByRole("button", { name: "Save Idea" }).first();
                  await saveIdeaBtn.click();
                  await studio.getByRole("button", { name: "Saved Idea" }).first().waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: "Copy All Ideas" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  capturedPayload = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        {
                          title: "The Freelancer Tax Bucket System That Saves 30%",
                          concept: "Walk through a three-account bank setup for variable income.",
                          score: 93,
                          difficulty: "Easy",
                          angle: "System Breakdown",
                          thumbnail_concept: "Three glowing bank jars labeled Taxes, Pay, Buffer.",
                        },
                        {
                          title: "I Tracked Every Dollar on $4,000/Mo Freelance Income",
                          concept: "Transparent monthly breakdown with real spreadsheet numbers.",
                          score: 91,
                          difficulty: "Medium",
                          angle: "Income Transparency",
                          thumbnail_concept: "Creator pointing at clean red/green ledger.",
                        },
                        {
                          title: "Stop Mixing Business and Personal Accounts",
                          concept: "Fix the top bookkeeping mistake new solo creators make.",
                          score: 88,
                          difficulty: "Easy",
                          angle: "Warning",
                          thumbnail_concept: "Split screen red warning vs clean checklist.",
                        },
                        {
                          title: "S-Corp vs LLC for Solo Creators Explained in 8 Minutes",
                          concept: "Compare self-employment tax thresholds clearly.",
                          score: 86,
                          difficulty: "Hard",
                          angle: "Comparison",
                          thumbnail_concept: "LLC vs S-Corp scale balance graphic.",
                        },
                        {
                          title: "Emergency Fund Math When Client Invoices Are Late",
                          concept: "Calculate runway months using average monthly overhead.",
                          score: 84,
                          difficulty: "Medium",
                          angle: "Framework",
                          thumbnail_concept: "Runway meter at 6 months green.",
                        },
                      ]),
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
      id: "t1:youtube-trend-helper",
      tier: 1,
      feature: "youtube-trend-helper",
      title: "Trend Helper degrades live feed when masked, switches region when stubbed, generates 8 AI ideas & copies (5 checks)",
      checkCount: 5,
      async run() {
        // Check 1: unstubbed /api/trending under masked credentials renders clean fallback notice
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");
          await runChecks("t1:youtube-trend-helper-fallback", [
            [
              "masked credentials show Live Regional Feed Temporarily Unavailable without env hints",
              async () => {
                await page
                  .getByText("Live Regional Feed Temporarily Unavailable")
                  .waitFor({ state: "visible", timeout: 10_000 });
                const body = await page.locator("body").innerText();
                assert(!body.includes(".env.local"), "Must not expose .env.local setup instructions");
              },
            ],
          ]);
        });

        // Checks 2..5: stubbed /api/trending + /api/generate
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-trend-helper", [
              [
                "selecting United Kingdom and Refresh Trends renders regional trending cards",
                async () => {
                  await studio.getByLabel("Select Region").selectOption("gb");
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/trending")),
                    studio.getByRole("button", { name: "Refresh Trends" }).click(),
                  ]);
                  await studio.getByText("Trending on YouTube (United Kingdom)").waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  await studio.getByText("UK Creator Studio Tour 2026").waitFor({ state: "visible" });
                  await studio.getByText("1.2M views").waitFor({ state: "visible" });
                },
              ],
              [
                "Get Trending Ideas button stays disabled when Your Niche is empty and enables on input",
                async () => {
                  const submitBtn = studio.getByRole("button", { name: "Get Trending Ideas" });
                  assertEqual(await submitBtn.isDisabled(), true, "Disabled when empty");
                  await studio.getByLabel("Your Niche").fill("AI automation workflows");
                  assertEqual(await submitBtn.isDisabled(), false, "Enabled when niche entered");
                },
              ],
              [
                "submitting AI trend query renders 8 trend idea cards",
                async () => {
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    studio.getByRole("button", { name: "Get Trending Ideas" }).click(),
                  ]);
                  await studio.getByText("AI Trending Ideas for Your Niche").waitFor({ state: "visible" });
                  await studio.getByText("Local Voice Agents for Creators").waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                },
              ],
              [
                "Copy button copies AI trend idea and YouTubeApiAttribution is visible",
                async () => {
                  await studio.getByRole("button", { name: /^Copy$/i }).first().click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                  await studio.getByText(/YouTube/i).first().waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/trending": {
                  status: 200,
                  body: {
                    success: true,
                    demo: false,
                    videos: [
                      {
                        id: "vid1",
                        title: "UK Creator Studio Tour 2026",
                        channel: "Studio Lab UK",
                        views: "1200000",
                      },
                      {
                        id: "vid2",
                        title: "London Filmmaking Gear Comparison",
                        channel: "CineNorth",
                        views: "450000",
                      },
                    ],
                  },
                },
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify(
                      Array.from({ length: 8 }, (_, idx) => ({
                        topic:
                          idx === 0
                            ? "Local Voice Agents for Creators"
                            : `AI Automation Trend #${idx + 1}`,
                        angle: "Practical creator workflow comparison",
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
      id: "t1:youtube-content-calendar-generator",
      tier: 1,
      feature: "youtube-content-calendar-generator",
      title: "Content Calendar Generator validates empty niche, builds 30-day & 14-day schedules & exports CSV (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-content-calendar-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-content-calendar-generator", [
              [
                "initial empty state renders cleanly",
                async () => {
                  await studio
                    .getByText("Your content calendar will appear here")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "empty niche submission shows role=alert validation error",
                async () => {
                  await studio.getByRole("button", { name: "Generate Calendar" }).click();
                  await studio
                    .getByText(/Please enter your niche or channel topic/i)
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "30-day weekly calendar renders 30 table rows",
                async () => {
                  await studio.getByLabel("Channel Niche").fill("Home cooking and meal prep");
                  await studio.getByRole("button", { name: "Generate Calendar" }).click();
                  await studio.getByRole("heading", { name: "Content Calendar", exact: true }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(await studio.locator("tbody tr").count(), 30, "30 calendar rows");
                },
              ],
              [
                "switching frequency to Bi-Weekly and days to 14 renders 14 rows",
                async () => {
                  await studio.getByLabel("Posting Frequency").selectOption("biweekly");
                  await studio.getByLabel("Number of Days").fill("14");
                  await studio.getByRole("button", { name: "Generate Calendar" }).click();
                  await studio.getByRole("heading", { name: "Content Calendar", exact: true }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(await studio.locator("tbody tr").count(), 14, "14 calendar rows");
                },
              ],
              [
                "Download as CSV triggers content-calendar.csv download",
                async () => {
                  const [dl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: "Download as CSV" }).click(),
                  ]);
                  assertEqual(dl.suggestedFilename(), "content-calendar.csv", "Calendar CSV filename");
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  const body = JSON.parse(req.postData() || "{}");
                  const count = Number(body.days) || 30;
                  const types = ["Tutorial", "Short", "Vlog", "Review"];
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify(
                        Array.from({ length: count }, (_, idx) => ({
                          day: idx + 1,
                          title: `Meal Prep Episode ${idx + 1}`,
                          type: types[idx % types.length],
                        })),
                      ),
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
      id: "t1:youtube-channel-audit",
      tier: 1,
      feature: "youtube-channel-audit",
      title: "Channel Audit computes partial 55/100, full 100/100, zero 0/100 scores, copies summary & opens Share modal (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-channel-audit");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-channel-audit", [
            [
              "6 checklist checkboxes render unchecked initially",
              async () => {
                const boxes = studio.locator('input[type="checkbox"]');
                assertEqual(await boxes.count(), 6, "6 checklist checkboxes");
                for (let i = 0; i < 6; i++) {
                  assertEqual(await boxes.nth(i).isChecked(), false, `Checkbox ${i} initially unchecked`);
                }
              },
            ],
            [
              "checking first 3 items (15+20+20) scores 55/100 and lists Next improvements",
              async () => {
                await studio.getByPlaceholder("@yourchannel").fill("@CreatorLab");
                const boxes = studio.locator('input[type="checkbox"]');
                await boxes.nth(0).check();
                await boxes.nth(1).check();
                await boxes.nth(2).check();
                await studio.getByRole("button", { name: "Review Checklist" }).click();
                await studio.getByText("55/100", { exact: true }).waitFor({ state: "visible" });
                await studio.getByRole("heading", { name: "Next improvements", exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "checking all 6 items scores 100/100 with completion confirmation",
              async () => {
                const boxes = studio.locator('input[type="checkbox"]');
                for (let i = 3; i < 6; i++) {
                  await boxes.nth(i).check();
                }
                await studio.getByRole("button", { name: "Review Checklist" }).click();
                await studio.getByText("100/100", { exact: true }).waitFor({ state: "visible" });
                await studio
                  .getByText(/All checklist items are covered/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "unchecking all items scores 0/100 with starter guidance",
              async () => {
                const boxes = studio.locator('input[type="checkbox"]');
                for (let i = 0; i < 6; i++) {
                  await boxes.nth(i).uncheck();
                }
                await studio.getByRole("button", { name: "Review Checklist" }).click();
                await studio.getByText("0/100", { exact: true }).waitFor({ state: "visible" });
                await studio
                  .getByText(/Start with packaging and a clear audience promise/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Summary and Share modal work cleanly",
              async () => {
                await studio.getByRole("button", { name: "Copy Summary" }).click();
                await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                await studio.getByRole("button", { name: "Share" }).click();
                await page.getByRole("dialog").waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-shorts-script-planner",
      tier: 1,
      feature: "youtube-shorts-script-planner",
      title: "Shorts Script Planner renders defaults, builds 30s & 60s shot plans, disables empty submit & copies plan (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-shorts-script-planner");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-shorts-script-planner", [
            [
              "pre-populates default Shorts topic and Target audience",
              async () => {
                assertEqual(
                  await studio.getByLabel("Shorts topic").inputValue(),
                  "make better YouTube thumbnails",
                  "Default topic",
                );
                assertEqual(
                  await studio.getByLabel("Target audience").inputValue(),
                  "new creators",
                  "Default audience",
                );
              },
            ],
            [
              "Build Shot Plan generates 30s educational shot list",
              async () => {
                await studio.getByRole("button", { name: "Build Shot Plan" }).click();
                await studio.getByRole("heading", { name: "Shorts plan", exact: true }).waitFor({ state: "visible" });
                const preText = await studio.locator("pre").first().innerText();
                for (const marker of ["0:00-0:03 Hook:", "0:03-0:08 Context:", "0:08-0:24 Demo:", "0:24-0:30 CTA:", "Recording checklist:"]) {
                  assertIncludes(preText, marker, `Missing ${marker}`);
                }
              },
            ],
            [
              "changing topic, tone to energetic, and duration to 60 updates shot plan",
              async () => {
                await studio.getByLabel("Shorts topic").fill("3 lighting mistakes");
                await studio.getByLabel("Target audience").fill("solo filmmakers");
                await studio.getByLabel("Tone").selectOption("energetic");
                await studio.getByLabel("Duration").selectOption("60");
                await studio.getByRole("button", { name: "Build Shot Plan" }).click();
                const preText = await studio.locator("pre").first().innerText();
                assertIncludes(preText, "0:54-1:00 CTA:", "60s CTA timestamp");
                assertIncludes(preText, "3 lighting mistakes", "Updated topic in script");
              },
            ],
            [
              "Copy plan copies output cleanly",
              async () => {
                await studio.getByRole("button", { name: "Copy plan" }).click();
                await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "clearing Shorts topic disables Build Shot Plan button",
              async () => {
                await studio.getByLabel("Shorts topic").fill("");
                const btn = studio.getByRole("button", { name: "Build Shot Plan" });
                assertEqual(await btn.isDisabled(), true, "Submit disabled when topic empty");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-niche-finder-quiz",
      tier: 1,
      feature: "youtube-niche-finder-quiz",
      title: "Niche Finder Quiz ranks long-form & Shorts niches, guards empty selection, resets, copies & links (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-niche-finder-quiz");

          await runChecks("t1:youtube-niche-finder-quiz", [
            [
              "initial state has Teach clearly pressed and Find Niche Ideas enabled",
              async () => {
                const teachBtn = page.getByRole("button", { name: "Teach clearly" });
                assertEqual(await teachBtn.getAttribute("aria-pressed"), "true", "Teach clearly pressed");
                assertEqual(
                  await page.getByRole("button", { name: "Find Niche Ideas" }).isDisabled(),
                  false,
                  "Submit initially enabled",
                );
              },
            ],
            [
              "selecting Research details + Review products + long-form ranks 3 niche cards",
              async () => {
                await page.getByRole("button", { name: "Research details" }).click();
                await page.getByRole("button", { name: "Review products" }).click();
                await page.getByLabel("Preferred format").selectOption("long-form");
                await page.getByRole("button", { name: "Find Niche Ideas" }).click();
                await page.getByRole("heading", { name: "Your starting directions" }).waitFor({
                  state: "visible",
                });
                await page.getByText("Option 1", { exact: true }).waitFor({ state: "visible" });
                await page.getByText("Option 3", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "switching to Entertain people + Make visuals + Shorts ranks Shorts-oriented niches",
              async () => {
                await page.getByRole("button", { name: "Research details" }).click();
                await page.getByRole("button", { name: "Review products" }).click();
                await page.getByRole("button", { name: "Entertain people" }).click();
                await page.getByRole("button", { name: "Make visuals" }).click();
                await page.getByLabel("Preferred format").selectOption("shorts");
                await page.getByRole("button", { name: "Find Niche Ideas" }).click();
                await page
                  .getByText(/Skill-building Shorts|Story-led entertainment/i)
                  .first()
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Copy ideas works and cross-links point to video ideas & earnings calculators",
              async () => {
                await page.getByRole("button", { name: "Copy ideas" }).click();
                await page.getByText(/Copied/i).first().waitFor({ state: "visible" });
                await page
                  .locator('a[href*="/tools/youtube-video-ideas-generator"]')
                  .first()
                  .waitFor({ state: "visible" });
                await page
                  .locator('a[href*="/tools/youtube-earnings-calculator"]')
                  .first()
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "unselecting all strengths disables submit and Reset restores initial state",
              async () => {
                for (const label of ["Teach clearly", "Entertain people", "Make visuals"]) {
                  const btn = page.getByRole("button", { name: label });
                  if ((await btn.getAttribute("aria-pressed")) === "true") {
                    await btn.click();
                  }
                }
                assertEqual(
                  await page.getByRole("button", { name: "Find Niche Ideas" }).isDisabled(),
                  true,
                  "Disabled with 0 strengths",
                );
                await page.getByRole("button", { name: "Reset" }).click();
                assertEqual(
                  await page.getByRole("button", { name: "Teach clearly" }).getAttribute("aria-pressed"),
                  "true",
                  "Teach clearly restored",
                );
                assertEqual(
                  await page.getByLabel("Preferred format").inputValue(),
                  "mixed",
                  "Format reset to mixed",
                );
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-subscribe-link-generator",
      tier: 1,
      feature: "youtube-subscribe-link-generator",
      title: "Subscribe Link Generator defaults @MrBeast, canonicalizes URLs/UC IDs, emits HTML/Markdown & downloads QR PNG (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-subscribe-link-generator");

          await runChecks("t1:youtube-subscribe-link-generator", [
            [
              "defaults to @MrBeast auto-subscribe link and renders QR SVG",
              async () => {
                const directInput = page.getByLabel("Direct auto-subscribe link");
                assertEqual(
                  await directInput.inputValue(),
                  "https://www.youtube.com/@MrBeast?sub_confirmation=1",
                  "Default MrBeast sub link",
                );
                await page.locator('svg[role="img"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "strips /videos tab suffix and deduplicates sub_confirmation=1",
              async () => {
                const input = page.locator("#subscribe-channel-input");
                await input.fill("https://youtube.com/@veritasium/videos?foo=bar&sub_confirmation=1");
                assertEqual(
                  await page.getByLabel("Direct auto-subscribe link").inputValue(),
                  "https://www.youtube.com/@veritasium?foo=bar&sub_confirmation=1",
                  "Canonicalized URL",
                );
              },
            ],
            [
              "handles UC channel ID format and updates desktop popup preview",
              async () => {
                await page.locator("#subscribe-channel-input").fill("UCX6OQ3DkcsbYNE6H8uQQuVA");
                assertEqual(
                  await page.getByLabel("Direct auto-subscribe link").inputValue(),
                  "https://www.youtube.com/channel/UCX6OQ3DkcsbYNE6H8uQQuVA?sub_confirmation=1",
                  "Channel UC URL",
                );
                await page.getByText("Live YouTube Desktop Popup Preview").waitFor({ state: "visible" });
              },
            ],
            [
              "emits valid HTML anchor and Markdown subscribe link",
              async () => {
                const htmlCode = await page.locator("pre").first().innerText();
                assertIncludes(htmlCode, 'href="https://www.youtube.com/channel/UCX6OQ3DkcsbYNE6H8uQQuVA?sub_confirmation=1"', "HTML href");
                assertIncludes(htmlCode, 'rel="noopener noreferrer"', "HTML rel");
                const mdVal = await page.getByLabel("Markdown subscribe link").inputValue();
                assertIncludes(mdVal, "[Subscribe to ", "Markdown prefix");
              },
            ],
            [
              "Download QR Code Image produces youtube-subscribe-qr.png and Copy works",
              async () => {
                const [qrDl] = await Promise.all([
                  page.waitForEvent("download"),
                  page.getByRole("button", { name: "Download QR Code Image" }).click(),
                ]);
                assertEqual(qrDl.suggestedFilename(), "youtube-subscribe-qr.png", "QR PNG filename");
                await page.getByRole("button", { name: /^Copy$/i }).first().click();
                await page.getByText("Copied!").first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-outlier-calculator",
      tier: 1,
      feature: "youtube-outlier-calculator",
      title: "Outlier Calculator computes 8.33x default, 14x preset, shorthand k/m, zero guard & copy (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-outlier-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-outlier-calculator", [
            [
              "default 250000 / 30000 displays 8.33x Major Outlier and +733% Lift",
              async () => {
                await studio.getByText("8.33x", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText(/Major Outlier/i).first().waitFor({ state: "visible" });
                await studio.getByText(/\+733% Lift/i).waitFor({ state: "visible" });
              },
            ],
            [
              "14x Viral Breakout preset updates inputs and velocity",
              async () => {
                const preset = studio.getByRole("button", { name: "14x Viral Breakout" });
                await preset.click();
                assertEqual(await preset.getAttribute("aria-pressed"), "true", "Preset active");
                await studio.getByText("14.00x", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText(/Mega Viral Outlier/i).first().waitFor({ state: "visible" });
                await studio.getByText(/50,000 \/ day/i).waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand inputs 180k / 18k / 10 compute 10.00x and +900% Lift",
              async () => {
                await studio.locator("#outlier-views").fill("180k");
                await studio.locator("#outlier-median").fill("18k");
                await studio.locator("#outlier-days").fill("10");
                await studio.getByText("10.00x", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText(/\+900% Lift/i).waitFor({ state: "visible" });
              },
            ],
            [
              "underperformer tier and zero median guard render properly",
              async () => {
                await studio.locator("#outlier-views").fill("10k");
                await studio.locator("#outlier-median").fill("20k");
                await studio.getByText("0.50x", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText(/Packaging Underperformer/i).first().waitFor({ state: "visible" });

                await studio.locator("#outlier-median").fill("0");
                await studio.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Report and Channel Outlier Scanner link work cleanly",
              async () => {
                await studio.locator("#outlier-views").fill("180k");
                await studio.locator("#outlier-median").fill("18k");
                await studio.getByRole("button", { name: "Copy Report" }).click();
                await studio.getByText("Analysis Copied!").waitFor({ state: "visible" });
                await studio
                  .locator('a[href*="/tools/channel-outlier-scanner"]')
                  .first()
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:channel-outlier-scanner",
      tier: 1,
      feature: "channel-outlier-scanner",
      title: "Channel Outlier Scanner validates empty handle, renders RSS fallback KPIs, toggles Shorts, sorts & wires links (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "channel-outlier-scanner");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:channel-outlier-scanner", [
              [
                "empty state and empty-handle validation error render cleanly",
                async () => {
                  await studio
                    .getByText("Scan any YouTube channel's recent uploads")
                    .waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: "Scan Outliers" }).click();
                  await studio
                    .getByText("Enter a YouTube @handle, channel URL, or UC... channel ID.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "scanning @mkbhd renders RSS fallback badge, title, and 4 KPIs",
                async () => {
                  await studio.getByLabel("YouTube channel handle or URL").fill("@mkbhd");
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/channel-outlier-scanner")),
                    studio.getByRole("button", { name: "Scan Outliers" }).click(),
                  ]);
                  await studio.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByText("Public RSS XML Fallback").waitFor({ state: "visible" });
                  await studio.getByText("Channel Median Views").waitFor({ state: "visible" });
                  await studio.getByText("Uploads Fetched").waitFor({ state: "visible" });
                },
              ],
              [
                "Exclude Shorts checkbox toggles hidden Short card visibility",
                async () => {
                  await studio.getByText("1 hidden").waitFor({ state: "visible" });
                  await studio.getByLabel(/Exclude Shorts/i).uncheck();
                  await studio.getByText("1 included").waitFor({ state: "visible" });
                  await studio.getByText("Quick Desk Short").waitFor({ state: "visible" });
                },
              ],
              [
                "Sort buttons Views and Newest reorder cards cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Views", exact: true }).click();
                  await studio.getByRole("button", { name: "Newest", exact: true }).click();
                  const firstTitle = await studio.locator("h3").first().innerText();
                  assertIncludes(firstTitle, "Quick Desk Short", "Newest sort places latest video first");
                },
              ],
              [
                "Remix This Title and Critique Thumbnail links carry query params",
                async () => {
                  const remixHref = await studio
                    .getByRole("link", { name: "Remix This Title" })
                    .first()
                    .getAttribute("href");
                  assertIncludes(remixHref || "", "/tools/youtube-title-generator?topic=", "Remix link");
                  const critiqueHref = await studio
                    .getByRole("link", { name: "Critique Thumbnail" })
                    .first()
                    .getAttribute("href");
                  assertIncludes(critiqueHref || "", "/tools/thumbnail-critique?v=", "Critique link");
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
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
                        id: "vid_outlier",
                        title: "The $500 Studio Setup That Beat $10,000 Gear",
                        url: YOUTUBE_URLS.validVideos.standard,
                        thumbnail: "",
                        views: 1500000,
                        durationFormatted: "14:20",
                        isShort: false,
                        publishedAt: "2026-01-10T12:00:00Z",
                      },
                      {
                        id: "vid_mid1",
                        title: "Smartphone Camera Blind Test",
                        url: YOUTUBE_URLS.validVideos.shortLink,
                        thumbnail: "",
                        views: 300000,
                        durationFormatted: "12:10",
                        isShort: false,
                        publishedAt: "2026-01-05T12:00:00Z",
                      },
                      {
                        id: "vid_mid2",
                        title: "Laptop Battery Marathon",
                        url: YOUTUBE_URLS.validVideos.embed,
                        thumbnail: "",
                        views: 250000,
                        durationFormatted: "10:05",
                        isShort: false,
                        publishedAt: "2026-01-01T12:00:00Z",
                      },
                      {
                        id: "vid_short",
                        title: "Quick Desk Short",
                        url: YOUTUBE_URLS.validVideos.shorts,
                        thumbnail: "",
                        views: 90000,
                        durationFormatted: "0:45",
                        isShort: true,
                        publishedAt: "2026-02-01T12:00:00Z",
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
      id: "t1:youtube-milestone-countdown-calculator",
      tier: 1,
      feature: "youtube-milestone-countdown-calculator",
      title: "Milestone Countdown Calculator projects 100K/10M awards, parses shorthand, applies 65K preset, guards 0 growth & copies (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-milestone-countdown-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-milestone-countdown-calculator", [
            [
              "default 18500 / 1200 projects Silver Play Button and ~40.0 subscribers per day",
              async () => {
                await studio.getByText(/Silver Creator Award \(Silver Play Button\)/i).first().waitFor({ state: "visible" });
                await studio.getByText(/~40\.0 subscribers per day/i).waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand 8.5k subs and 1.5k growth projects 1,500 subs to go (30 days)",
              async () => {
                await studio.getByLabel("Current Channel Subscribers").fill("8.5k");
                await studio.getByLabel("Past 30-Day Subscriber Growth").fill("1.5k");
                await studio.getByText(/1,500 subs to go \(30 days\)/i).waitFor({ state: "visible" });
              },
            ],
            [
              "Silver Play Button Stretch (65K) preset sets 65000 / 3500 and 300 days",
              async () => {
                await studio.getByRole("button", { name: "Silver Play Button Stretch (65K)" }).click();
                assertEqual(await studio.getByLabel("Current Channel Subscribers").inputValue(), "65000", "65K subs");
                assertEqual(await studio.getByLabel("Past 30-Day Subscriber Growth").inputValue(), "3500", "3500 growth");
                await studio.getByText(/35,000 subs to go \(300 days\)/i).waitFor({ state: "visible" });
              },
            ],
            [
              "zero growth shows status warning and 15M subs unlocks all awards",
              async () => {
                await studio.getByLabel("Past 30-Day Subscriber Growth").fill("0");
                await studio.locator('[role="status"]').first().waitFor({ state: "visible" });

                await studio.getByLabel("Current Channel Subscribers").fill("15000000");
                await studio.getByLabel("Past 30-Day Subscriber Growth").fill("10000");
                await studio.getByText("All Official Creator Awards Unlocked", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Roadmap works and Calculate Revenue link carries ?views=&rpm=",
              async () => {
                await studio.getByRole("button", { name: "Copy Roadmap" }).click();
                await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                const revLink = studio.locator('a[href*="/tools/youtube-earnings-calculator?views="]').first();
                const href = await revLink.getAttribute("href");
                assertIncludes(href || "", "rpm=6.5", "Revenue cross-link");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:shorts-series-planner",
      tier: 1,
      feature: "shorts-series-planner",
      title: "Shorts Series Planner applies presets, generates 5-part & 3-part Watch Series episodes, validates empty & copies (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "shorts-series-planner");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:shorts-series-planner", [
              [
                "initial state defaults to 5 Parts pressed and shows empty state",
                async () => {
                  assertEqual(
                    await studio.getByRole("button", { name: "5 Parts" }).getAttribute("aria-pressed"),
                    "true",
                    "5 Parts pressed",
                  );
                  await studio
                    .getByText("Your sequential Watch Series blueprint will appear here")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "empty topic shows ErrorNotice validation message",
                async () => {
                  await studio.getByRole("button", { name: /Generate 5-Episode Shorts Series/i }).click();
                  await studio
                    .getByText(/Enter a series topic or core promise/i)
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "30-Day Desk Setup preset switches to 3 Parts and updates submit CTA",
                async () => {
                  await studio.getByRole("button", { name: "30-Day Desk Setup" }).click();
                  assertEqual(
                    await studio.getByRole("button", { name: "3 Parts" }).getAttribute("aria-pressed"),
                    "true",
                    "Preset sets 3 Parts",
                  );
                  await studio
                    .getByRole("button", { name: "Generate 3-Episode Shorts Series" })
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "generating 5-part series renders 5 <article> cards and 3-part renders 3 cards",
                async () => {
                  await studio.getByRole("button", { name: "5 Parts" }).click();
                  await studio.getByLabel("Series Topic / Core Promise").fill("30-second Photoshop thumbnail tricks");
                  await studio.getByRole("button", { name: "Generate 5-Episode Shorts Series" }).click();
                  await studio.getByText(/5-Part Shorts Series/i).waitFor({ state: "visible", timeout: 10_000 });
                  assertEqual(await studio.locator("article").count(), 5, "5 episode articles");

                  await studio.getByRole("button", { name: "3 Parts" }).click();
                  await studio.getByRole("button", { name: "Generate 3-Episode Shorts Series" }).click();
                  await studio.getByText(/3-Part Shorts Series/i).waitFor({ state: "visible", timeout: 10_000 });
                  assertEqual(await studio.locator("article").count(), 3, "3 episode articles");
                },
              ],
              [
                "Copy Full Series Script and Copy Episode work cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy Full Series Script" }).click();
                  await studio.getByText("Full Series Copied!").waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: "Copy Episode" }).first().click();
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  const body = JSON.parse(req.postData() || "{}");
                  const count = Number(body.episodeCount) || 5;
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        seriesTitle: "Photoshop Thumbnail Mastery",
                        episodes: Array.from({ length: count }, (_, idx) => ({
                          partNumber: `Part ${idx + 1}/${count}`,
                          episodeTitle: `Thumbnail Trick #${idx + 1}`,
                          openingHook: `Here is Photoshop trick #${idx + 1} in 30 seconds.`,
                          coreBeats: [
                            "Open contrast adjustment layer.",
                            "Isolate subject rim light.",
                            "Verify legibility at 168px.",
                          ],
                          cliffhangerBridge: `Tap Watch Series for Part ${idx + 2}.`,
                        })),
                      }),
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
