import { gotoTool, withPage } from "../lib/browser.mjs";
import { assertEqual, assertIncludes } from "../lib/env.mjs";

export const tier = 1;
export const checkCount = 75;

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
      id: "t1:youtube-earnings-calculator",
      tier: 1,
      feature: "youtube-earnings-calculator",
      title: "Earnings Calculator computes defaults, shorthand 200k, preset + niche multiplier, currency FX & zero guard (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");

          await runChecks("t1:youtube-earnings-calculator", [
            [
              "default 100,000 views @ $2.50 RPM displays $250 monthly and $3,000 yearly",
              async () => {
                await page.getByText("$250", { exact: false }).first().waitFor({ state: "visible" });
                await page.getByText("$3,000", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand 200k views @ 5 RPM updates to $1,000 monthly and $12,000 yearly",
              async () => {
                await page.getByLabel("Monthly Views").fill("200k");
                await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
                await page.getByRole("button", { name: "Calculate Revenue" }).click();
                await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });
                await page.getByText("$12,000", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "500K view preset + US Long-Form ($8.50) + Finance & Investing (2.2x) calculates $9,350",
              async () => {
                await page.getByRole("button", { name: "500K", exact: true }).click();
                await page.getByRole("button", { name: /US · Long-Form \(\$8\.50\)/i }).click();
                await page.getByRole("button", { name: /Finance & Investing \(2\.2x\)/i }).click();
                assertEqual(await page.getByLabel("Est. RPM ($ USD Base)").inputValue(), "18.7", "Scaled RPM");
                await page.getByText("$9,350", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "currency selector switches displayed amounts to EUR (€)",
              async () => {
                await page.getByLabel("All supported currencies").selectOption("EUR");
                await page.getByText(/€/, { exact: false }).first().waitFor({ state: "visible" });
                await page.getByRole("button", { name: /USD/i }).first().click();
              },
            ],
            [
              "0 views triggers ErrorNotice and valid Copy Summary succeeds",
              async () => {
                await page.getByLabel("Monthly Views").fill("0");
                await page.getByRole("button", { name: "Calculate Revenue" }).click();
                await page
                  .getByText(/Enter monthly views greater than zero/i)
                  .waitFor({ state: "visible" });

                await page.getByLabel("Monthly Views").fill("100000");
                await page.getByRole("button", { name: "Calculate Revenue" }).click();
                await page.getByRole("button", { name: "Copy Summary" }).click();
                await page.getByText(/Copied/i).first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-engagement-rate-calculator",
      tier: 1,
      feature: "youtube-engagement-rate-calculator",
      title: "Engagement Rate Calculator computes Good (5.35%), Excellent (11.00%), Needs Improvement (0.50%) & zero guard (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-engagement-rate-calculator");

          await runChecks("t1:youtube-engagement-rate-calculator", [
            [
              "all 4 engagement inputs render cleanly",
              async () => {
                await page.getByLabel("Total Views").waitFor({ state: "visible" });
                await page.getByLabel("Total Likes").waitFor({ state: "visible" });
                await page.getByLabel("Total Comments").waitFor({ state: "visible" });
                await page.getByLabel("Total Shares").waitFor({ state: "visible" });
              },
            ],
            [
              "50000 views / 2400 likes / 180 comments / 95 shares calculates 5.35% Good",
              async () => {
                await page.getByLabel("Total Views").fill("50000");
                await page.getByLabel("Total Likes").fill("2400");
                await page.getByLabel("Total Comments").fill("180");
                await page.getByLabel("Total Shares").fill("95");
                await page.getByRole("button", { name: "Calculate Engagement" }).click();
                await page.getByText("5.35%").waitFor({ state: "visible" });
                await page.getByText("Good", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand 10k views with 1100 interactions calculates 11.00% Excellent",
              async () => {
                await page.getByLabel("Total Views").fill("10k");
                await page.getByLabel("Total Likes").fill("900");
                await page.getByLabel("Total Comments").fill("150");
                await page.getByLabel("Total Shares").fill("50");
                await page.getByRole("button", { name: "Calculate Engagement" }).click();
                await page.getByText("11.00%").waitFor({ state: "visible" });
                await page.getByText("Excellent", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "low engagement with 0 comments/shares calculates 0.50% Needs Improvement",
              async () => {
                await page.getByLabel("Total Views").fill("10000");
                await page.getByLabel("Total Likes").fill("50");
                await page.getByLabel("Total Comments").fill("0");
                await page.getByLabel("Total Shares").fill("0");
                await page.getByRole("button", { name: "Calculate Engagement" }).click();
                await page.getByText("0.50%").waitFor({ state: "visible" });
                await page.getByText("Needs Improvement", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "0 views triggers ErrorNotice validation message",
              async () => {
                await page.getByLabel("Total Views").fill("0");
                await page.getByLabel("Total Likes").fill("100");
                await page.getByRole("button", { name: "Calculate Engagement" }).click();
                await page
                  .getByText("Enter a valid view count greater than zero")
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-title-ab-tester",
      tier: 1,
      feature: "youtube-title-ab-tester",
      title: "Title A/B Tester applies presets, runs simulation, validates missing Title B & renders workflow bridges (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-ab-tester");

            await runChecks("t1:youtube-title-ab-tester", [
              [
                "initial chrome displays UsageBanner and inputs",
                async () => {
                  await page.getByText(/Daily Credits/i).first().waitFor({ state: "visible" });
                  await page.getByLabel("Title Option A").waitFor({ state: "visible" });
                  await page.getByLabel("Title Option B").waitFor({ state: "visible" });
                },
              ],
              [
                "Tech Review preset autofills Title Option A and Title Option B",
                async () => {
                  await page.getByRole("button", { name: /Tech Review/i }).click();
                  assertEqual(
                    await page.getByLabel("Title Option A").inputValue(),
                    "MacBook Pro M4 Review",
                    "Preset Title A",
                  );
                  assertIncludes(
                    await page.getByLabel("Title Option B").inputValue(),
                    "M4 MacBook Pro",
                    "Preset Title B",
                  );
                },
              ],
              [
                "submitting renders Winner Banner, AI CONFIDENCE, and Option A/B cards",
                async () => {
                  await page.getByRole("button", { name: "Run 1,000-Impression Simulation" }).click();
                  await page.getByText(/AI CONFIDENCE:\s*84%/i).waitFor({ state: "visible", timeout: 10_000 });
                  await page.getByText(/Title B is the Likely Winner/i).waitFor({ state: "visible" });
                  await page.getByText("6.8%").first().waitFor({ state: "visible" });
                },
              ],
              [
                "workflow bridge links target ab-packaging-studio and hook-auditor",
                async () => {
                  await page
                    .locator('a[href*="/tools/ab-packaging-studio?topic="]')
                    .first()
                    .waitFor({ state: "visible" });
                  await page
                    .locator('a[href*="/tools/hook-auditor?title="]')
                    .first()
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "missing Title Option B displays validation error without network call",
                async () => {
                  await page.getByLabel("Title Option B").fill("");
                  await page.getByRole("button", { name: "Run 1,000-Impression Simulation" }).click();
                  await page
                    .getByText("Enter both Title Option A and Title Option B to run the comparison.")
                    .waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify({
                      winner: "B",
                      confidence: 84,
                      analysis: "Title B adds personal stakes and a 30-day time anchor.",
                      titleA: {
                        score: 72,
                        ctr_prediction: "4.8%",
                        impulse_rating: "Medium",
                        strengths: ["Clear product name"],
                        weaknesses: ["Generic review framing"],
                      },
                      titleB: {
                        score: 91,
                        ctr_prediction: "6.8%",
                        impulse_rating: "High",
                        strengths: ["Specific story hook", "Concrete 30-day timeframe"],
                        weaknesses: ["Slightly longer on mobile"],
                      },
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
      id: "t1:youtube-subscriber-count-checker",
      tier: 1,
      feature: "youtube-subscriber-count-checker",
      title: "Subscriber Count Checker resolves preset stats, handles null views, validates empty input & wires outlier link (5 checks)",
      checkCount: 5,
      async run() {
        let mode = "full";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-subscriber-count-checker");

            await runChecks("t1:youtube-subscriber-count-checker", [
              [
                "initial empty state displays cleanly",
                async () => {
                  await page
                    .getByText("Channel statistics will appear here")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "@mkbhd preset loads Marques Brownlee and formatted Subscribers, Videos, Total Views",
                async () => {
                  await page.getByRole("button", { name: /@mkbhd/i }).click();
                  await page.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
                  await page.getByText("19.5M").waitFor({ state: "visible" });
                  await page.getByText("1.7K").waitFor({ state: "visible" });
                  await page.getByText("4.5B").waitFor({ state: "visible" });
                },
              ],
              [
                "workflow bridge links to channel-outlier-scanner with handle query",
                async () => {
                  await page
                    .locator('a[href*="/tools/channel-outlier-scanner?handle="]')
                    .first()
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "null viewCount degrades gracefully to Unavailable without NaN",
                async () => {
                  mode = "nullViews";
                  await page.getByLabel("Channel URL, handle, or video URL").fill("@mkbhd");
                  await page.getByRole("button", { name: "Check Count" }).click();
                  await page.getByText("Unavailable").first().waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
              [
                "empty input shows inline validation error",
                async () => {
                  await page.getByLabel("Channel URL, handle, or video URL").fill("");
                  await page.getByRole("button", { name: "Check Count" }).click();
                  await page
                    .getByText("Enter a YouTube channel URL, handle, or video URL")
                    .waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/channel-id": async () => {
                  if (mode === "nullViews") {
                    return {
                      status: 200,
                      body: {
                        id: "UCBJycsmduvYEL83R_U4JriQ",
                        title: "Marques Brownlee",
                        customUrl: "@mkbhd",
                        statistics: {
                          subscriberCount: "19500000",
                          videoCount: "1700",
                          viewCount: null,
                        },
                      },
                    };
                  }
                  return {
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
                  };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:youtube-sponsorship-calculator",
      tier: 1,
      feature: "youtube-sponsorship-calculator",
      title: "Sponsorship Calculator computes defaults, 50k dedicated + usage rights, GBP FX, Media Kit & Cold Pitch scripts (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-sponsorship-calculator");

          await runChecks("t1:youtube-sponsorship-calculator", [
            [
              "default 25,000 views / tech / 60-90s / pinnedComment renders $1,386 Recommended Quote",
              async () => {
                await page.getByText("$1,386", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "50k preset + Full Dedicated Video + Paid Ad Usage Rights increases rate and pitch",
              async () => {
                await page.getByRole("button", { name: "50k", exact: true }).click();
                await page.getByRole("button", { name: /Full Dedicated Video/i }).click();
                await page.getByLabel(/Paid Ad Usage Rights/i).check();
                const pitchText = await page.locator("pre").first().innerText();
                assertIncludes(pitchText, "Full Dedicated Video (8-15 min)", "Updated deliverable in pitch");
                assertIncludes(pitchText, "30-day paid ad usage rights", "Usage rights included in pitch");
              },
            ],
            [
              "switching currency to GBP updates displayed prices to £",
              async () => {
                await page.getByRole("button", { name: "GBP", exact: true }).click();
                const pitchText = await page.locator("pre").first().innerText();
                assertIncludes(pitchText, "£", "GBP symbol in pitch");
                await page.getByRole("button", { name: "USD", exact: true }).click();
              },
            ],
            [
              "Media Kit customizer updates handle, light theme, and validates Engagement Rate > 100%",
              async () => {
                await page.getByPlaceholder("@YourChannel").fill("@StudioTester");
                await page.getByPlaceholder("5.8").fill("150");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });
                await page.getByPlaceholder("5.8").fill("6.2");
                await page.getByRole("button", { name: /light/i }).first().click();
                await page.getByText("@StudioTester").first().waitFor({ state: "visible" });
                await page.getByText("6.2%").first().waitFor({ state: "visible" });
              },
            ],
            [
              "Cold Pitch Script tabs switch template and Copy Active Script works",
              async () => {
                await page
                  .getByRole("button", { name: /4\. Multi-Video Package Offer/i })
                  .click();
                await page.getByRole("button", { name: "Copy Active Script" }).click();
                await page.getByText("Script Copied!").waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-channel-valuation-calculator",
      tier: 1,
      feature: "youtube-channel-valuation-calculator",
      title: "Channel Valuation Calculator computes 45.0x default, trajectory/model drops, zero validation, EUR relabel & mix bar (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-channel-valuation-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-channel-valuation-calculator", [
            [
              "default 2500+1800+700 computes 45.0x Monthly and $225,000 Fair Market Value",
              async () => {
                await studio.getByText("45.0x Monthly", { exact: false }).first().waitFor({ state: "visible" });
                await studio.getByText("$225,000", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "Declining trajectory + Solo Personal Creator drops valuation multiple",
              async () => {
                const selects = studio.locator("select");
                await selects.nth(1).selectOption("declining");
                await selects.nth(2).selectOption("personal");
                await studio.getByText("18.8x Monthly", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "EUR currency button relabels amounts to € without converting numeric values",
              async () => {
                await studio.getByRole("button", { name: "EUR", exact: true }).click();
                await studio.getByText("€94,080", { exact: false }).first().waitFor({ state: "visible" });
                await studio.getByRole("button", { name: "USD", exact: true }).click();
              },
            ],
            [
              "4000 / 1000 / 0 mix displays 80% / 20% / 0% and Download Benchmark Card button",
              async () => {
                await studio.getByLabel(/Monthly AdSense Net/i).fill("4000");
                await studio.getByLabel(/Monthly Sponsorship Net/i).fill("1000");
                await studio.getByLabel(/Monthly Affiliates\/Merch Net/i).fill("0");
                await studio.getByText(/80% AdSense/i).waitFor({ state: "visible" });
                await studio
                  .getByRole("button", { name: /Download Benchmark Card \(PNG\)/i })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "zero across all 3 monthly net streams shows status validation",
              async () => {
                await studio.getByLabel(/Monthly AdSense Net/i).fill("0");
                await studio.getByLabel(/Monthly Sponsorship Net/i).fill("0");
                await studio.getByLabel(/Monthly Affiliates\/Merch Net/i).fill("0");
                await studio.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-tax-deduction-calculator",
      tier: 1,
      feature: "youtube-tax-deduction-calculator",
      title: "Tax Deduction Calculator computes US defaults, switches to UK SA100, caps tax reduction at gross, guards >100% & links (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-tax-deduction-calculator");

          await runChecks("t1:youtube-tax-deduction-calculator", [
            [
              "default US $45,000 / $18,400 @ 30% renders $5,520 tax reduction and $26,600 net",
              async () => {
                await page.getByText("$18,400", { exact: false }).first().waitFor({ state: "visible" });
                await page.getByText("$5,520", { exact: false }).first().waitFor({ state: "visible" });
                await page.getByText("$26,600", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "UK jurisdiction switches to Self-Assessment SA100 and applies Higher Rate 42% preset",
              async () => {
                await page.getByRole("button", { name: "UK (£)" }).click();
                await page.getByText("Self-Assessment SA100").waitFor({ state: "visible" });
                await page.getByRole("button", { name: /Higher Rate/i }).click();
                assertEqual(
                  await page.getByLabel("Assumed marginal tax rate (%)").inputValue(),
                  "42",
                  "UK Higher Rate",
                );
                await page.getByRole("button", { name: "US ($)" }).click();
              },
            ],
            [
              "expenses exceeding gross revenue cap net at $0 and tax reduction at gross * rate",
              async () => {
                await page.getByLabel(/Gross Annual Creator Revenue/i).fill("20000");
                await page.getByLabel("Cameras & Audio Gear").fill("25000");
                for (const label of [
                  "Computers & Storage",
                  "Software & Subscriptions",
                  "Contractors & Editors",
                  "Home Studio / Rent",
                  "Internet & Mobile (Amount)",
                  "Props, Wardrobe & Sets",
                  "Conferences & Education",
                ]) {
                  await page.getByLabel(label).fill("0");
                }
                await page.getByLabel("Assumed marginal tax rate (%)").fill("30");
                await page.getByText("$6,000", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "marginal rate >100% triggers role=status validation message",
              async () => {
                await page.getByLabel("Assumed marginal tax rate (%)").fill("105");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "cross-links point to LLC vs S-Corp and Membership Fee calculators",
              async () => {
                await page.getByLabel("Assumed marginal tax rate (%)").fill("30");
                await page
                  .locator('a[href*="/tools/youtube-llc-vs-s-corp-tax-savings-calculator"]')
                  .first()
                  .waitFor({ state: "visible" });
                await page
                  .locator('a[href*="/tools/patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator"]')
                  .first()
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-llc-vs-s-corp-tax-savings-calculator",
      tier: 1,
      feature: "youtube-llc-vs-s-corp-tax-savings-calculator",
      title: "LLC vs S-Corp Calculator compares CA vs TX franchise tax, low-profit LLC decision, salary clamping, copy & negative guard (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-llc-vs-s-corp-tax-savings-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-llc-vs-s-corp-tax-savings-calculator", [
            [
              "default $120K CA comparison renders LLC and S-Corp cards with Saved headline",
              async () => {
                await studio.getByText(/Standard LLC \(Disregarded Entity\)/i).waitFor({ state: "visible" });
                await studio.getByText(/S-Corp Election \(Form 2553\)/i).waitFor({ state: "visible" });
                await studio.getByText(/\/yr Saved/i).waitFor({ state: "visible" });
              },
            ],
            [
              "switching state from CA to TX removes $800 franchise tax and increases savings by $800",
              async () => {
                const stateSelect = studio.locator("select").first();
                const beforeText = await studio.getByText(/\/yr Saved/i).innerText();
                const beforeVal = Number(beforeText.replace(/[^0-9]/g, ""));
                await stateSelect.selectOption("TX");
                const afterText = await studio.getByText(/\/yr Saved/i).innerText();
                const afterVal = Number(afterText.replace(/[^0-9]/g, ""));
                assertEqual(afterVal - beforeVal, 800, "TX saves $800 CA franchise tax");
              },
            ],
            [
              "low $30,000 net profit in CA flips decision to Stay Default LLC",
              async () => {
                await studio.locator("select").first().selectOption("CA");
                await studio.getByPlaceholder("e.g. 120000").fill("30000");
                await studio.getByText(/Stay Default LLC/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "salary ratio 15% displays 30%–85% clamping notice",
              async () => {
                await studio.getByPlaceholder("e.g. 120000").fill("120000");
                await studio.getByPlaceholder("e.g. 50").fill("15");
                await studio
                  .getByText(/Reasonable salary ratio is clamped between 30% and 85%/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Copy CPA Summary works and negative profit triggers status validation",
              async () => {
                await studio.getByPlaceholder("e.g. 50").fill("50");
                await studio.getByRole("button", { name: "Copy CPA Summary" }).click();
                await studio.getByText("CPA Summary Copied!").waitFor({ state: "visible" });
                await studio.getByPlaceholder("e.g. 120000").fill("-500");
                await studio.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
      tier: 1,
      feature: "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
      title: "Membership Fee Calculator ranks Fourthwall, handles 0 merch, $0.25 micro-tier Stripe crossover, negative guard & table (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(
              page,
              ctx.baseUrl,
              "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
            );
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator", [
              [
                "default 500 members / $10 / $1500 merch renders Fourthwall winner",
                async () => {
                  await studio.getByText(/Extra with Fourthwall/i).waitFor({ state: "visible" });
                },
              ],
              [
                "0 merch input honors 0 and shows -$1,500/mo & 30.0% YouTube fee",
                async () => {
                  await studio.getByPlaceholder("e.g. 1500").fill("0");
                  await studio.getByText("-$1,500/mo", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("30.0%", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "micro-tier $0.25 flips winner to YouTube Memberships with Stripe floor notice",
                async () => {
                  await studio.getByPlaceholder("e.g. 10.00").fill("0.25");
                  await studio.getByText(/Saved with YouTube Memberships/i).waitFor({ state: "visible" });
                  await studio
                    .getByText(/On micro-tiers where per-member Stripe fees/i)
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "comparison table renders 4 feature comparison rows",
                async () => {
                  await studio.getByPlaceholder("e.g. 10.00").fill("10.00");
                  for (const rowText of [
                    "Platform Cut on Memberships",
                    "Own Supporter Emails",
                    "Custom Domain",
                    "Integrated Physical Merch Fulfillment",
                  ]) {
                    await studio.getByText(rowText, { exact: false }).first().waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "negative members count triggers role=status validation message",
                async () => {
                  await studio.getByPlaceholder("e.g. 500").fill("-10");
                  await studio.locator('[role="status"]').first().waitFor({ state: "visible" });
                },
              ],
            ]);
          },
        );
      },
    },
    {
      id: "t1:youtube-shorts-music-royalty-split-calculator",
      tier: 1,
      feature: "youtube-shorts-music-royalty-split-calculator",
      title: "Shorts Music Split Calculator computes 20% auto 2+ tracks, 100% original audio, 2m shorthand, >100% normalization & guard (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-shorts-music-royalty-split-calculator");

          await runChecks("t1:youtube-shorts-music-royalty-split-calculator", [
            [
              "default 10M views / $0.08 RPM / 30% / 50% renders 20% auto and $800 potential",
              async () => {
                await page.getByText("20%", { exact: true }).first().waitFor({ state: "visible" });
                await page.getByText("$800", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "100% 0-Track / 0% 1-Track zeroes Music Publisher Deductions to -$0",
              async () => {
                await page.getByPlaceholder("30").fill("100");
                await page.getByPlaceholder("50").fill("0");
                await page.getByText("-$0", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand 2m views @ 0.06 RPM with 100% 1-Track computes $120 gross and $60 net",
              async () => {
                await page.getByPlaceholder("e.g. 10000000 or 10M").fill("2m");
                await page.getByPlaceholder("e.g. 0.08").fill("0.06");
                await page.getByPlaceholder("30").fill("0");
                await page.getByPlaceholder("50").fill("100");
                await page.getByText("$120", { exact: true }).first().waitFor({ state: "visible" });
                await page.getByText("-$60", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "60% + 60% > 100% displays normalization status notice",
              async () => {
                await page.getByPlaceholder("30").fill("60");
                await page.getByPlaceholder("50").fill("60");
                await page
                  .getByText(/0-Track \+ 1-Track percentages exceed 100%/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "invalid views string triggers role=status validation guard",
              async () => {
                await page.getByPlaceholder("e.g. 10000000 or 10M").fill("abc");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-ads-cost-calculator",
      tier: 1,
      feature: "youtube-ads-cost-calculator",
      title: "Ads Cost Calculator projects views, applies Finance preset, switches to target-views mode, changes region/format & copies (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-ads-cost-calculator");

          await runChecks("t1:youtube-ads-cost-calculator", [
            [
              "default budget mode renders Projected Views and Average Cost Per View",
              async () => {
                await page.getByText(/Projected Views/i).first().waitFor({ state: "visible" });
                await page.getByText(/Average Cost Per View/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "Finance & SaaS preset updates budget input to 1500",
              async () => {
                await page.getByRole("button", { name: /Finance & SaaS/i }).click();
                assertEqual(await page.getByPlaceholder("1000 or 1k").inputValue(), "1500", "Finance preset budget");
              },
            ],
            [
              "Calculate Budget for Target Views mode accepts 50k shorthand",
              async () => {
                await page.getByRole("button", { name: "Calculate Budget for Target Views" }).click();
                await page.getByPlaceholder("35000 or 35k").fill("50k");
                await page.getByText(/Estimated Budget/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "Tier 3 region + YouTube Shorts format updates View Rate Benchmark to 42%",
              async () => {
                const selects = page.locator(".studio-console-3d select");
                await selects.nth(0).selectOption("tier3");
                await selects.nth(1).selectOption("shorts");
                await page.getByText("42%", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "0 target views triggers status guard and Copy Campaign Forecast Report works in EUR",
              async () => {
                await page.getByPlaceholder("35000 or 35k").fill("0");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });

                await page.getByRole("button", { name: "Calculate Views from Budget" }).click();
                await page.getByPlaceholder("1000 or 1k").fill("1000");
                await page.getByLabel("Campaign display currency").selectOption("EUR");
                await page.getByRole("button", { name: "Copy Campaign Forecast Report" }).click();
                await page.getByText("Campaign Plan Copied to Clipboard!").waitFor({ state: "visible" });
                await page.getByLabel("Campaign display currency").selectOption("USD");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-adsense-fee-calculator",
      tier: 1,
      feature: "youtube-adsense-fee-calculator",
      title: "AdSense Fee Calculator models UK 0% treaty, Singapore 30% W-8BEN, honors 0% US viewers, warns small payout & copies (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-adsense-fee-calculator");

          await runChecks("t1:youtube-adsense-fee-calculator", [
            [
              "default UK $3,000 / 45% hides W-8BEN row and shows -$20 SWIFT fee",
              async () => {
                await page.getByText("-$20", { exact: true }).waitFor({ state: "visible" });
                assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0, "0% treaty hides W-8BEN");
              },
            ],
            [
              "Singapore (SGD) 30% W-8BEN displays -$405 withholding on 45% of $3,000",
              async () => {
                const countrySelect = page.locator(".studio-console-3d select").first();
                await countrySelect.selectOption("singapore");
                await page.getByText("US W-8BEN Tax Withholding:").waitFor({ state: "visible" });
                await page.getByText("-$405", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "setting 0% US viewers honors 0 and removes W-8BEN withholding",
              async () => {
                await page.getByPlaceholder("45").fill("0");
                assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0, "0% US viewers honored");
              },
            ],
            [
              "$15 payout triggers Wire Fee Exceeds Payout notice",
              async () => {
                await page.getByPlaceholder("3000 or 3k").fill("15");
                await page.getByText("Wire Fee Exceeds Payout:").waitFor({ state: "visible" });
              },
            ],
            [
              "invalid payout shows status warning and valid Copy Payout Fee Audit Report works",
              async () => {
                await page.getByPlaceholder("3000 or 3k").fill("abc");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });

                await page.getByPlaceholder("3000 or 3k").fill("4000");
                await page.getByRole("button", { name: "Copy Payout Fee Audit Report" }).click();
                await page.getByText("Payout Audit Copied to Clipboard!").waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-watch-hours-calculator",
      tier: 1,
      feature: "youtube-watch-hours-calculator",
      title: "Watch Hours Calculator projects 38% YPP progress, applies 50% preset, switches HIGH/LOW risk, guards >100% & copies (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");

          await runChecks("t1:youtube-watch-hours-calculator", [
            [
              "default 1200h / 450 subs shows 38% Overall Eligibility Complete and 2,800 hrs remaining",
              async () => {
                await page.getByText(/38% Overall Eligibility Complete/i).waitFor({ state: "visible" });
                await page.getByText("2,800 hrs", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "Set 50% Milestone Preset updates inputs to 2500 hours and 750 subs",
              async () => {
                await page.getByRole("button", { name: "Set 50% Milestone Preset" }).click();
                assertEqual(await page.getByLabel("Current Public Watch Hours").inputValue(), "2500", "2500 hrs");
                assertEqual(await page.getByLabel("Current Subscribers").inputValue(), "750", "750 subs");
                await page.getByText("1,500 hrs", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "100h / 1 upload shows HIGH RISK while 3800h / 3 uploads shows LOW RISK",
              async () => {
                await page.getByLabel("Current Public Watch Hours").fill("100");
                await page.getByLabel("Weekly Upload Frequency").fill("1");
                await page.getByText(/HIGH RISK/i).first().waitFor({ state: "visible" });

                await page.getByLabel("Current Public Watch Hours").fill("3800");
                await page.getByLabel("Weekly Upload Frequency").fill("3");
                await page.getByText(/LOW RISK/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "retention >100% triggers role=status validation message",
              async () => {
                await page.getByLabel("Average Retention / View Duration (%)").fill("110");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Plan works and revenue bridge links to youtube-earnings-calculator",
              async () => {
                await page.getByLabel("Average Retention / View Duration (%)").fill("40");
                await page.getByRole("button", { name: "Copy Plan" }).click();
                await page.getByText("Plan Copied!").waitFor({ state: "visible" });
                await page
                  .locator('a[href*="/tools/youtube-earnings-calculator?views="]')
                  .first()
                  .waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-shorts-vs-long-form-calculator",
      tier: 1,
      feature: "youtube-shorts-vs-long-form-calculator",
      title: "Shorts vs Long-Form Calculator computes hybrid defaults, 100k/250k shorthand, Finance RPM, Long-Form Only/zero guard & copy (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-shorts-vs-long-form-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-shorts-vs-long-form-calculator", [
            [
              "default 50k long + 3x80k Shorts renders $403.2 Total AdSense",
              async () => {
                await studio.getByText("$403.2", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand 100k long + 250k Shorts computes updated total Shorts views",
              async () => {
                await studio.getByPlaceholder("e.g. 50000 or 50k").fill("100k");
                await studio.getByPlaceholder("e.g. 80000 or 80k").fill("250k");
                await studio.getByText("750,000", { exact: false }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "selecting finance niche updates Long-Form RPM benchmark to $12.5 and recalculates $1,250",
              async () => {
                const nicheSelect = studio.locator("select").first();
                await nicheSelect.selectOption("finance");
                assertEqual(await nicheSelect.inputValue(), "finance", "Selected finance niche");
                const selectedText = await nicheSelect.locator('option[value="finance"]').innerText();
                assertIncludes(selectedText, "Long RPM: $12.5", "Finance RPM option label");
                await studio.getByText("$1,250", { exact: true }).first().waitFor({ state: "visible" });
                await studio.getByText("$1,298.75", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "0 Shorts shows Long-Form Only badge and 0 both shows status guard",
              async () => {
                await studio.getByPlaceholder("e.g. 50000 or 50k").fill("50000");
                await studio.getByPlaceholder("e.g. 80000 or 80k").fill("0");
                await studio.getByText("Long-Form Only", { exact: false }).first().waitFor({ state: "visible" });

                await studio.getByPlaceholder("e.g. 50000 or 50k").fill("0");
                await studio.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Strategy Report copies summary cleanly",
              async () => {
                await studio.getByPlaceholder("e.g. 50000 or 50k").fill("50000");
                await studio.getByPlaceholder("e.g. 80000 or 80k").fill("80000");
                await studio.getByRole("button", { name: "Copy Strategy Report" }).click();
                await studio.getByText("Copied Summary!").waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:creator-partnership-boost-calculator",
      tier: 1,
      feature: "creator-partnership-boost-calculator",
      title: "Creator Partnership Boost Calculator computes $2,247 default, 100K Dedicated, 0%/75% boost clauses, 0 views guard & copy (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "creator-partnership-boost-calculator");

          await runChecks("t1:creator-partnership-boost-calculator", [
            [
              "default 50k views / tech / 60% Tier-1 / 60d boost renders $1,498 + $749 = $2,247",
              async () => {
                await page.getByText("$1,498", { exact: true }).first().waitFor({ state: "visible" });
                await page.getByText("+$749", { exact: true }).first().waitFor({ state: "visible" });
                await page.getByText("$2,247", { exact: true }).first().waitFor({ state: "visible" });
              },
            ],
            [
              "100K preset + Full Dedicated Video (2.5x) scales quote and email template",
              async () => {
                await page.getByRole("button", { name: "100K", exact: true }).click();
                await page.getByRole("button", { name: /Full Dedicated Video/i }).click();
                const preText = await page.locator("pre").first().innerText();
                assertIncludes(preText, "Full Dedicated Video", "Email updated to dedicated format");
              },
            ],
            [
              "None (0%) zeroes boost fee and 90 Days (+75%) adds 90-day flight clause",
              async () => {
                await page.getByRole("button", { name: /None \(0%\)/i }).click();
                await page.getByText("+$0", { exact: true }).first().waitFor({ state: "visible" });
                assertIncludes(await page.locator("pre").first().innerText(), "is excluded", "0% exclusion clause");

                await page.getByRole("button", { name: /90 Days \(\+75%\)/i }).click();
                assertIncludes(await page.locator("pre").first().innerText(), "90-day", "90-day flight clause");
              },
            ],
            [
              "0 views triggers role=status validation message",
              async () => {
                await page.getByLabel(/Average Views per Video/i).fill("0");
                await page.locator('[role="status"]').first().waitFor({ state: "visible" });
              },
            ],
            [
              "Copy Email & Usage Clause and Save Quote to Pack execute cleanly",
              async () => {
                await page.getByLabel(/Average Views per Video/i).fill("50000");
                await page.getByRole("button", { name: "Copy Email & Usage Clause" }).click();
                await page.getByText("Copied Email & Clause!").waitFor({ state: "visible" });
                await page.getByRole("button", { name: "Save Quote to Pack" }).click();
              },
            ],
          ]);
        });
      },
    },
  ];
}
