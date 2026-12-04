import { gotoTool, waitForToolHydration, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";

export const tier = 3;
export const checkCount = 12;

const VIDEO_PACK_KEY = "yt_hub_video_pack_v1";
const USAGE_KEY = "yt_tools_usage_v2";
const FAVORITES_KEY = "yt_favorite_tools_list";
const RECENT_KEY = "yt_recent_tools_list";
const CURRENCY_KEY = "yt_preferred_currency";
const HISTORY_KEY = "yt_tools_history";

async function waitForRoute(page, pathnameSubstring) {
  await page.waitForURL((url) => url.pathname.includes(pathnameSubstring), {
    timeout: 20_000,
  });
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await waitForToolHydration(page, 25_000);
}

async function waitForLocalStorageItems(page, key, predicate, label, timeoutMs = 5_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const raw = await page.evaluate((k) => window.localStorage.getItem(k), key);
    let parsed = [];
    try {
      parsed = JSON.parse(raw || "[]");
    } catch {
      parsed = [];
    }
    if (Array.isArray(parsed) && predicate(parsed)) {
      return parsed;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for localStorage ${key} (${label})`);
}

export function getTests(ctx) {
  return [
    {
      id: "t3:state:videopack-ideas-titles-desc-tags-timestamps",
      tier: 3,
      feature: "shared-state-videopack",
      title: "VideoPackContext accumulates Ideas -> Titles -> Description -> Tags -> Chapters & exports .md brief",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            const studio = page.locator(".studio-console-3d");

            // 1. Video Ideas
            await gotoTool(page, ctx.baseUrl, "youtube-video-ideas-generator");
            await studio.getByLabel("Your Niche (Be Specific)").fill("Studio Lighting 2026");
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate")),
              studio.getByRole("button", { name: "Generate Strategic Ideas" }).click(),
            ]);
            await studio.getByText("The 3-Point Lighting Blueprint").waitFor({ state: "visible", timeout: 10_000 });
            await studio.getByRole("button", { name: /Save to Video Pack/i }).first().click();

            // 2. Title Generator
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await studio.getByLabel("Video Topic (Be Specific)").fill("Studio Lighting 2026");
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate")),
              studio.getByRole("button", { name: "Generate Professional Titles" }).click(),
            ]);
            await studio.getByRole("button", { name: "Save All to Pack" }).waitFor({ state: "visible", timeout: 10_000 });
            await studio.getByRole("button", { name: "Save All to Pack" }).click();

            // 3. Description Generator
            await gotoTool(page, ctx.baseUrl, "youtube-description-generator");
            await studio.getByLabel("Video Topic / Summary").fill("Studio Lighting 2026");
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate")),
              studio.getByRole("button", { name: "Generate Description" }).click(),
            ]);
            await studio.getByRole("button", { name: /Save to Video Pack/i }).waitFor({ state: "visible", timeout: 10_000 });
            await studio.getByRole("button", { name: /Save to Video Pack/i }).click();

            // 4. Tag Generator
            await gotoTool(page, ctx.baseUrl, "youtube-tag-generator");
            await studio.getByLabel("Video Topic or Title").fill("Studio Lighting 2026");
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate")),
              studio.getByRole("button", { name: "Generate Tags" }).click(),
            ]);
            await studio.getByRole("button", { name: /Save to Video Pack/i }).waitFor({ state: "visible", timeout: 10_000 });
            await studio.getByRole("button", { name: /Save to Video Pack/i }).click();

            // 5. Timestamp Generator
            await gotoTool(page, ctx.baseUrl, "youtube-timestamp-generator");
            await studio.getByRole("button", { name: "Generate Timestamps" }).click();
            await studio.getByRole("button", { name: /Save to Video Pack/i }).waitFor({ state: "visible" });
            await studio.getByRole("button", { name: /Save to Video Pack/i }).click();

            // Verify header button badge and open VideoPackDrawer
            const headerBtn = page.locator('button[aria-label^="Open Active Video Pack"]').first();
            const ariaLabel = (await headerBtn.getAttribute("aria-label")) || "";
            assert(!ariaLabel.includes("(0 items)"), `Expected non-zero pack count, got ${ariaLabel}`);
            await headerBtn.click();

            const drawer = page.locator('div[role="dialog"][aria-label="Active Video Pack"]');
            await drawer.waitFor({ state: "visible" });
            assert((await drawer.locator("#vp-topic").inputValue()).length > 0, "Drawer topic populated");
            assert((await drawer.locator("#vp-title").inputValue()).length > 0, "Drawer title populated");
            assert((await drawer.locator("#vp-desc").inputValue()).length > 0, "Drawer description populated");
            assertIncludes(await drawer.locator("#vp-chapters").inputValue(), "00:00", "Drawer chapters populated");
            assertIncludes(await drawer.innerText(), "studio lighting", "Drawer tags populated");

            const [mdDl] = await Promise.all([
              page.waitForEvent("download"),
              drawer.getByRole("button", { name: /Export Complete Video Brief \(\.md\)/i }).click(),
            ]);
            assert(mdDl.suggestedFilename().endsWith(".md"), "Markdown brief download filename");
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  const body = JSON.parse(req.postData() || "{}");
                  if (body.tool === "video-ideas") {
                    return {
                      status: 200,
                      body: {
                        result: JSON.stringify([
                          {
                            title: "The 3-Point Lighting Blueprint",
                            concept: "Simple key/fill/hair light setup.",
                            score: 92,
                            difficulty: "Easy",
                            angle: "Tutorial",
                            thumbnail_concept: "Studio desk lit dramatically.",
                          },
                        ]),
                      },
                    };
                  }
                  if (body.tool === "title-generator") {
                    return {
                      status: 200,
                      body: {
                        result: JSON.stringify([
                          {
                            title: "How to Light a Studio Like Cinema",
                            score: 94,
                            method: "Outcome",
                            why: "Clear promise.",
                          },
                        ]),
                      },
                    };
                  }
                  if (body.tool === "description-generator") {
                    return {
                      status: 200,
                      body: { result: "Complete studio lighting walkthrough.\n\n0:00 Intro\n#Lighting" },
                    };
                  }
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        primaryTags: ["studio lighting", "youtube lighting"],
                        searchTags: ["how to light youtube videos"],
                        broadTags: ["filmmaking"],
                        trendingTags: ["lighting 2026"],
                        longTailTags: ["budget studio lighting setup"],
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
    {
      id: "t3:state:videopack-persistence-across-reload",
      tier: 3,
      feature: "shared-state-videopack",
      title: "VideoPackContext persists across reload, opens via FloatingVideoPackPill & clears cleanly",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "ab-packaging-studio");
            await page.getByLabel("Video Topic or Working Title").fill("Desk Upgrade 2026");
            await page.getByRole("button", { name: /Generate 3 Test & Compare Variants/i }).click();
            await page.getByRole("button", { name: "Save Variant to Video Pack" }).first().waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByRole("button", { name: "Save Variant to Video Pack" }).first().click();

            await page.reload({ waitUntil: "load" });
            await waitForToolHydration(page, 25_000);

            const pill = page.locator('button[aria-label^="Open Active Video Pack"]').last();
            await pill.waitFor({ state: "visible" });
            await pill.click();

            const drawer = page.locator('div[role="dialog"][aria-label="Active Video Pack"]');
            await drawer.waitFor({ state: "visible" });
            assertEqual(
              await drawer.locator("#vp-title").inputValue(),
              "Nobody Talks About This Desk Mistake",
              "Title restored after reload",
            );
            assertIncludes(
              await drawer.locator("#vp-thumb-prompt").inputValue(),
              "Photorealistic desk setup",
              "Thumbnail prompt restored after reload",
            );

            await drawer.getByRole("button", { name: "Clear Video Pack" }).click();
            await drawer.getByRole("button", { name: "Confirm Clear" }).click();

            const stored = await page.evaluate((k) => window.localStorage.getItem(k), VIDEO_PACK_KEY);
            const parsed = stored ? JSON.parse(stored) : null;
            assertEqual(parsed?.selectedTitle || "", "", "Selected title cleared in localStorage");
            assertEqual((parsed?.titleVariants || []).length, 0, "Title variants cleared in localStorage");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify([
                      {
                        variant: "A",
                        framework: "Curiosity Gap",
                        title: "Nobody Talks About This Desk Mistake",
                        thumbnailTextOverlay: "FIX THIS",
                        visualDirection: "Clean desk shot",
                        aiImagePrompt: "Photorealistic desk setup, 8K, no text",
                        psychologyWhy: "Curiosity.",
                      },
                    ]),
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:state:videopack-drawer-topic-links",
      tier: 3,
      feature: "shared-state-videopack",
      title: "VideoPackDrawer #vp-topic edits dynamically inject ?topic= into drawer tool pills",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          const headerBtn = page.locator('button[aria-label^="Open Active Video Pack"]').first();
          await headerBtn.click();

          const drawer = page.locator('div[role="dialog"][aria-label="Active Video Pack"]');
          await drawer.waitFor({ state: "visible" });
          await drawer.locator("#vp-topic").fill("Studio Lighting 2026");

          await drawer.getByRole("link", { name: /Titles →/i }).click();
          await waitForRoute(page, "/tools/youtube-title-generator");

          assertEqual(
            await page.getByLabel("Video Topic (Be Specific)").inputValue(),
            "Studio Lighting 2026",
            "Drawer topic link injected ?topic= cleanly",
          );
        });
      },
    },
    {
      id: "t3:state:usage-localstorage-sync-and-cap",
      tier: 3,
      feature: "shared-state-usage",
      title: "UsageContext syncs yt_tools_usage_v2 across 0/2 -> 1/2 -> 2/2 and blocks 3rd call via LimitReachedModal",
      checkCount: 1,
      async run() {
        let generateCalls = 0;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.evaluate((k) => window.localStorage.removeItem(k), USAGE_KEY);
            await page.reload({ waitUntil: "load" });
            await waitForToolHydration(page, 25_000);

            await page.getByText("0/2 used today").waitFor({ state: "visible" });

            await page.getByLabel("Video Topic (Be Specific)").fill("Lighting Test 1");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText("1/2 used today").waitFor({ state: "visible", timeout: 10_000 });

            await page.getByLabel("Video Topic (Be Specific)").fill("Lighting Test 2");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText("2/2 used today").waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(generateCalls, 2, "Exactly 2 /api/generate calls made");

            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            const modal = page.getByRole("dialog");
            await modal.waitFor({ state: "visible", timeout: 5_000 });
            assertIncludes(await modal.innerText(), "Limit Reached", "LimitReachedModal opened");
            assertEqual(generateCalls, 2, "3rd click blocked client-side before API call");
          },
          {
            handlers: {
              api: {
                "/api/generate": () => {
                  generateCalls += 1;
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        { title: `Generated Title #${generateCalls}`, score: 90, method: "Hook", why: "Test" },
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
      id: "t3:state:usage-daily-date-rollover",
      tier: 3,
      feature: "shared-state-usage",
      title: "UsageContext automatically resets stale date entry in yt_tools_usage_v2 back to 0/2 used today",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await page.addInitScript((k) => {
              if (!window.sessionStorage.getItem("__seeded_stale_usage")) {
                window.sessionStorage.setItem("__seeded_stale_usage", "1");
                window.localStorage.setItem(
                  k,
                  JSON.stringify({
                    date: "2020-01-01",
                    usage: { "youtube-title-generator": 2 },
                  }),
                );
              }
            }, USAGE_KEY);

            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByText("0/2 used today").waitFor({ state: "visible" });

            await page.getByLabel("Video Topic (Be Specific)").fill("Fresh Day Rollover");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText("1/2 used today").waitFor({ state: "visible", timeout: 10_000 });
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify([
                      { title: "Fresh Day Title", score: 91, method: "Proof", why: "Rolled over." },
                    ]),
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:state:usage-image-cap-1-per-day",
      tier: 3,
      feature: "shared-state-usage",
      title: "AI Thumbnail Generator enforces 1/day free usage cap and opens LimitReachedModal on 2nd click",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");
            await page.getByLabel("Describe Your Thumbnail").fill("Creator holding camera in neon studio");
            await page.getByRole("button", { name: "Generate Thumbnails" }).click();
            await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
              state: "visible",
              timeout: 10_000,
            });

            const usedCount = await page.evaluate((k) => {
              const parsed = JSON.parse(window.localStorage.getItem(k) || "{}");
              return parsed?.usage?.["youtube-ai-thumbnail-generator"] || 0;
            }, USAGE_KEY);
            assertEqual(usedCount, 1, "Usage incremented to 1");

            await page.getByRole("button", { name: "Generate 2 More Options" }).click();
            await page.getByRole("dialog").waitFor({ state: "visible", timeout: 5_000 });
          },
          {
            handlers: {
              api: {
                "/api/generate-image": {
                  status: 200,
                  body: {
                    success: true,
                    demo: true,
                    images: [
                      "https://placehold.co/1280x720/111122/ffffff.png?text=Option+1",
                      "https://placehold.co/1280x720/221122/ffffff.png?text=Option+2",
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
      id: "t3:state:favorites-pin-header-sync",
      tier: 3,
      feature: "shared-state-favorites",
      title: "ToolFavoriteButton syncs yt_favorite_tools_list with HeaderSavedTools Pinned menu and unpins cleanly",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-outlier-calculator");
          const pinBtn = page.getByRole("button", { name: /Pin to Quick Access/i }).first();
          await pinBtn.click();

          const storedAfterPin = await page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) || "[]"), FAVORITES_KEY);
          assertIncludes(storedAfterPin, "youtube-outlier-calculator", "Pinned slug saved to localStorage");

          const savedMenuTrigger = page.locator('button[aria-haspopup="menu"]').filter({ hasText: /Saved/i }).first();
          await savedMenuTrigger.click();
          await page.getByText("YouTube Outlier Video & Viral Ratio Finder").first().waitFor({ state: "visible" });

          await page.getByRole("button", { name: "Unpin YouTube Outlier Video & Viral Ratio Finder", exact: true }).click();
          const storedAfterUnpin = await page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) || "[]"), FAVORITES_KEY);
          assert(!storedAfterUnpin.includes("youtube-outlier-calculator"), "Unpinned slug removed from localStorage");
        });
      },
    },
    {
      id: "t3:state:recent-tools-tracker-and-cap",
      tier: 3,
      feature: "shared-state-recents",
      title: "RecentToolTracker caps yt_recent_tools_list at 6 items (newest first) and HeaderSavedTools Clear resets it",
      checkCount: 1,
      async run() {
        const visitedSlugs = [
          "youtube-earnings-calculator",
          "youtube-title-generator",
          "youtube-tag-generator",
          "youtube-outlier-calculator",
          "youtube-watch-hours-calculator",
          "youtube-embed-code-generator",
          "youtube-loudness-checker",
        ];
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const slug of visitedSlugs) {
            await gotoTool(page, ctx.baseUrl, slug);
            await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
          }

          const recentList = await page.evaluate((k) => JSON.parse(window.localStorage.getItem(k) || "[]"), RECENT_KEY);
          assertEqual(recentList.length, 6, "Max 6 recent tools retained");
          assertEqual(recentList[0], "youtube-loudness-checker", "Most recently visited tool is first");
          assert(!recentList.includes("youtube-earnings-calculator"), "Oldest 7th visit evicted");

          const savedMenuTrigger = page.locator('button[aria-haspopup="menu"]').filter({ hasText: /Saved/i }).first();
          await savedMenuTrigger.click();
          await page.getByRole("button", { name: /^Recent\b/i }).click();
          await page.getByText("YouTube -14 LUFS Audio Loudness & Clipping Checker").first().waitFor({ state: "visible" });

          await page.getByRole("button", { name: "Clear" }).click();
          const afterClear = await page.evaluate((k) => window.localStorage.getItem(k), RECENT_KEY);
          assertEqual(afterClear, null, "Recent tools cleared in localStorage");
        });
      },
    },
    {
      id: "t3:state:currency-preference-cross-tool-sync",
      tier: 3,
      feature: "shared-state-currency",
      title: "Preferred Currency EUR (€) persists in yt_preferred_currency across /tools/youtube-earnings-calculator -> /germany",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("All supported currencies").selectOption("EUR");
          await page.getByText(/€/, { exact: false }).first().waitFor({ state: "visible" });

          const storedCurr = await page.evaluate((k) => window.localStorage.getItem(k), CURRENCY_KEY);
          assertEqual(storedCurr, "EUR", "yt_preferred_currency stored as EUR");

          const res = await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/germany`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          assertEqual(res?.status(), 200, "Germany page 200");
          await waitForToolHydration(page, 25_000);
          assertEqual(
            await page.getByLabel("All supported currencies").inputValue(),
            "EUR",
            "EUR remained active on Germany calculator page",
          );
          await page.getByText(/€/, { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:state:local-history-save-render-delete",
      tier: 3,
      feature: "shared-state-history",
      title: "Guest ToolHistory saves to yt_tools_history, renders Recent Generations on reload & deletes via confirm()",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });

          await waitForLocalStorageItems(
            page,
            HISTORY_KEY,
            (items) => items.length >= 1,
            "at least 1 history item saved",
            5_000,
          );

          await page.reload({ waitUntil: "load" });
          await waitForToolHydration(page, 25_000);

          const heading = page.getByRole("heading", { name: "Recent Generations" });
          await heading.scrollIntoViewIfNeeded();
          await heading.waitFor({ state: "visible", timeout: 10_000 });

          const deleteBtn = page.locator('button[aria-label^="Delete history item:"]').first();
          await deleteBtn.waitFor({ state: "visible" });

          page.once("dialog", (dialog) => dialog.accept());
          await deleteBtn.click();

          await waitForLocalStorageItems(
            page,
            HISTORY_KEY,
            (items) => items.length === 0,
            "history items cleared after delete",
            5_000,
          );
        });
      },
    },
    {
      id: "t3:state:channel-audit-share-modal",
      tier: 3,
      feature: "shared-state-share-modal",
      title: "Channel Audit ShareModal renders social links and Copy Text without console errors",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
          await gotoTool(page, ctx.baseUrl, "youtube-channel-audit");
          const boxes = page.locator('input[type="checkbox"]');
          await boxes.nth(0).check();
          await boxes.nth(1).check();
          await boxes.nth(2).check();
          await page.getByRole("button", { name: "Review Checklist" }).click();
          await page.getByText("55/100").waitFor({ state: "visible" });

          await page.getByRole("button", { name: "Share" }).click();
          const modal = page.getByRole("dialog");
          await modal.waitFor({ state: "visible" });

          for (const net of ["Twitter", "WhatsApp", "LinkedIn", "Facebook"]) {
            await modal.getByRole("link", { name: net }).waitFor({ state: "visible" });
          }

          await modal.getByRole("button", { name: "Copy Text" }).click();
          await modal.getByText("Copied to Clipboard!").waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:state:hook-auditor-pack-and-bridge",
      tier: 3,
      feature: "shared-state-videopack",
      title: "Hook Auditor saves rewrite to VideoPackContext and preserves notes across bridge to A/B Packaging Studio",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "hook-auditor");
            await page.getByRole("button", { name: "Fluffy Generic Intro" }).click();
            await page.getByRole("button", { name: "Audit Hook & Generate Rewrites" }).click();
            await page.getByText("3 High-Retention Hook Rewrites").waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("button", { name: /Save to Video Pack/i }).first().click();
            await page.getByRole("link", { name: /Open A\/B Packaging Studio/i }).click();
            await waitForRoute(page, "/tools/ab-packaging-studio");

            const topicVal = await page.getByLabel("Video Topic or Working Title").inputValue();
            assert(topicVal.length > 5, "A/B Packaging Studio prefilled title from Hook Auditor");

            const headerBtn = page.locator('button[aria-label^="Open Active Video Pack"]').first();
            await headerBtn.click();
            const drawer = page.locator('div[role="dialog"][aria-label="Active Video Pack"]');
            await drawer.waitFor({ state: "visible" });
            assertIncludes(await drawer.locator("#vp-notes").inputValue(), "Direct Proof Hook", "Hook note persisted");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: {
                    result: JSON.stringify({
                      retentionScore: 68,
                      dropOffRisk: "Medium",
                      promiseConfirmed: false,
                      promiseExplanation: "Opening greeting delays paying off the click promise.",
                      fluffPhrases: [{ phrase: "Hey guys, welcome back", reason: "Filler." }],
                      rewrites: [
                        {
                          style: "Direct Proof Hook",
                          hook: "One edit lifted retention from 41% to 74% at 0:30.",
                          whyItWorks: "Immediate proof.",
                        },
                      ],
                    }),
                  },
                },
              },
            },
          },
        );
      },
    },
  ];
}
