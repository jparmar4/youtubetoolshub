import { createTinyPngBuffer, gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { TOOL_FIXTURES, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 1;
export const checkCount = 45;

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
  const pngBuffer = createTinyPngBuffer({ width: 128, height: 72, twoTone: true, minBytes: 1500 });

  return [
    {
      id: "t1:youtube-thumbnail-downloader",
      tier: 1,
      feature: "youtube-thumbnail-downloader",
      title: "Thumbnail Downloader extracts HD/HQ cards, validates URLs, and wires download proxy + feed link (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");

            await runChecks("t1:youtube-thumbnail-downloader", [
              [
                "empty and invalid URL validation",
                async () => {
                  await page.getByRole("button", { name: "Fetch Thumbnails" }).click();
                  await page
                    .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                    .waitFor({ state: "visible", timeout: 5_000 });

                  await page
                    .getByLabel("YouTube Video or Shorts URL")
                    .fill(TOOL_FIXTURES["youtube-thumbnail-downloader"].invalid.url);
                  await page.getByRole("button", { name: "Fetch Thumbnails" }).click();
                  await page
                    .getByText("Please enter a valid YouTube URL (watch, Shorts, youtu.be, or video ID)")
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "sample preset populates URL and renders thumbnails",
                async () => {
                  await page.getByRole("button", { name: "Sample Travel Video" }).click();
                  await page.getByRole("heading", { name: "Available Thumbnails" }).waitFor({
                    state: "visible",
                    timeout: 5_000,
                  });
                  const val = await page.getByLabel("YouTube Video or Shorts URL").inputValue();
                  assertIncludes(val, "Bey4XXJAqS8", "Preset URL populated");
                },
              ],
              [
                "watch, youtu.be, and Shorts URLs render loaded thumbnail images",
                async () => {
                  for (const sampleUrl of [
                    YOUTUBE_URLS.validVideos.standard,
                    YOUTUBE_URLS.validVideos.shortLink,
                    YOUTUBE_URLS.validVideos.shorts,
                  ]) {
                    await page.getByLabel("YouTube Video or Shorts URL").fill(sampleUrl);
                    await page.getByRole("button", { name: "Fetch Thumbnails" }).click();
                    const imgs = page.locator('img[alt^="YouTube video thumbnail in "]');
                    await imgs.first().waitFor({ state: "visible", timeout: 5_000 });
                    const count = await imgs.count();
                    assert(count >= 4, `Expected >=4 thumbnail qualities for ${sampleUrl}, got ${count}`);
                    const deadline = Date.now() + 5_000;
                    let loaded = false;
                    while (Date.now() < deadline) {
                      loaded = await imgs.evaluateAll((els) =>
                        els.some((el) => el.complete && el.naturalWidth > 0),
                      );
                      if (loaded) break;
                      await page.waitForTimeout(50);
                    }
                    assert(loaded, `Expected loaded thumbnail image for ${sampleUrl}`);
                  }
                },
              ],
              [
                "download anchors expose valid /api/download-image hrefs",
                async () => {
                  const downloadLinks = page.locator('a[href^="/api/download-image?url="]');
                  const linkCount = await downloadLinks.count();
                  assert(linkCount >= 1, "Expected at least 1 download link");
                  const href = await downloadLinks.first().getAttribute("href");
                  assert(href && href.includes("filename="), `Expected filename param in href: ${href}`);
                },
              ],
              [
                "cross-tool link points to feed previewer",
                async () => {
                  const feedLink = page.getByRole("link", { name: /Preview in YouTube Feed/i });
                  const href = await feedLink.getAttribute("href");
                  assertEqual(href, "/tools/youtube-thumbnail-feed-previewer", "Feed previewer link");
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  headers: { "Content-Disposition": 'attachment; filename="thumb.png"' },
                  body: pngBuffer,
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:youtube-thumbnail-generator",
      tier: 1,
      feature: "youtube-thumbnail-generator",
      title: "Thumbnail Text Generator validates topic, sends style/emotion, renders concepts, copies & prompts guest save (5 checks)",
      checkCount: 5,
      async run() {
        let capturedBody = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-generator");

            await runChecks("t1:youtube-thumbnail-generator", [
              [
                "empty topic validation prevents submission",
                async () => {
                  await page.getByRole("button", { name: "Generate Concepts" }).click();
                  await page.getByText("Please enter a video topic").waitFor({ state: "visible", timeout: 5_000 });
                  assertEqual(capturedBody, null, "No API call on empty topic");
                },
              ],
              [
                "selecting style and emotion submits payload and renders UsageBanner + results heading",
                async () => {
                  await page
                    .getByLabel("Video Topic")
                    .fill(TOOL_FIXTURES["youtube-thumbnail-generator"].valid.topic);
                  await page.getByLabel("Visual Style").selectOption("minimal-clean");
                  await page.getByLabel("Psychological Trigger").selectOption("shocked");
                  await page.getByRole("button", { name: "Generate Concepts" }).click();

                  await page.getByRole("heading", { name: /Psychology-Backed Concepts/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assert(capturedBody !== null, "Expected /api/generate call");
                  assertEqual(capturedBody.tool, "thumbnail-text", "API tool name");
                  assertIncludes(String(capturedBody.style), "Minimal", "Selected style sent");
                  assertIncludes(String(capturedBody.emotion), "Shocked", "Selected emotion sent");
                },
              ],
              [
                "concept cards render trigger badge, uppercase text, and color suggestion",
                async () => {
                  await page.getByText("Negative Urgency (Loss Aversion)").waitFor({ state: "visible" });
                  await page.getByText("STOP DOING THIS").waitFor({ state: "visible" });
                  await page.getByText(/Bright Red \(#EF4444\)/i).waitFor({ state: "visible" });
                },
              ],
              [
                "Copy Text button gives feedback without error",
                async () => {
                  const copyBtn = page.getByRole("button", { name: /Copy Text/i }).first();
                  await copyBtn.click();
                  await page.getByText(/Copied/i).first().waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "unauthenticated Save prompts sign-in toast cleanly",
                async () => {
                  await page.getByRole("button", { name: /^Save$/i }).first().click();
                  await page
                    .getByText("Sign in to save concepts to your cloud library.")
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  capturedBody = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        {
                          text: "STOP DOING THIS",
                          color_suggestion: "Bright Red (#EF4444) badge with white bold text",
                          trigger: "Negative Urgency (Loss Aversion)",
                        },
                        {
                          text: "10X FASTER",
                          color_suggestion: "Electric Yellow (#FACC15) on Charcoal",
                          trigger: "Speed & Efficiency Promise",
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
      id: "t1:youtube-ai-thumbnail-generator",
      tier: 1,
      feature: "youtube-ai-thumbnail-generator",
      title: "AI Thumbnail Generator populates presets, renders 2 options, sanitizes demo notice, downloads & enforces free cap (5 checks)",
      checkCount: 5,
      async run() {
        let imageReqBody = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");

            await runChecks("t1:youtube-ai-thumbnail-generator", [
              [
                "clicking example prompt pill and choosing style updates form",
                async () => {
                  const presetBtn = page.locator('button[aria-pressed]').first();
                  await presetBtn.click();
                  const promptVal = await page.getByLabel("Describe Your Thumbnail").inputValue();
                  assert(promptVal.length > 10, "Preset populated prompt input");
                  await page.getByLabel("Thumbnail Style").selectOption("tech");
                },
              ],
              [
                "submitting generates 2 options via /api/generate-image",
                async () => {
                  await page.getByRole("button", { name: "Generate Thumbnails" }).click();
                  await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  await page.getByText("2 options generated").waitFor({ state: "visible" });
                  assertEqual(imageReqBody?.style, "tech", "Selected style sent to /api/generate-image");
                },
              ],
              [
                "both Option 1 and Option 2 render loaded images and downloadable buttons",
                async () => {
                  const opt1Img = page.getByAltText("Generated thumbnail option 1");
                  const opt2Img = page.getByAltText("Generated thumbnail option 2");
                  await opt1Img.waitFor({ state: "visible" });
                  await opt2Img.waitFor({ state: "visible" });
                  const deadline = Date.now() + 5_000;
                  let allLoaded = false;
                  while (Date.now() < deadline) {
                    allLoaded = await page
                      .locator('img[alt^="Generated thumbnail option "]')
                      .evaluateAll((imgs) => imgs.length >= 2 && imgs.every((img) => img.complete && img.naturalWidth > 0));
                    if (allLoaded) break;
                    await page.waitForTimeout(50);
                  }
                  assert(allLoaded, "Expected both generated thumbnail options to finish loading");
                  const [download] = await Promise.all([
                    page.waitForEvent("download"),
                    page.getByRole("button", { name: "Download Option 1" }).click(),
                  ]);
                  assert(download.suggestedFilename().length > 0, "Download filename present");
                },
              ],
              [
                "demo notice sanitizes internal token hints",
                async () => {
                  await page
                    .getByText("Preview mode active — showing sample thumbnails.")
                    .waitFor({ state: "visible" });
                  const bodyText = await page.locator("body").innerText();
                  assert(!bodyText.includes("REPLICATE_API_TOKEN"), "Must not expose env var name");
                },
              ],
              [
                "second click respects free limit (1) and opens upgrade modal cleanly",
                async () => {
                  await page.getByRole("button", { name: "Generate 2 More Options" }).click();
                  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate-image": async (_route, req) => {
                  imageReqBody = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      success: true,
                      demo: true,
                      images: [
                        "https://placehold.co/1280x720/1a1a2e/ffffff.png?text=Option+1",
                        "https://placehold.co/1280x720/2e1a2e/ffffff.png?text=Option+2",
                      ],
                      message: "Demo preview generated (REPLICATE_API_TOKEN absent).",
                    },
                  };
                },
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  headers: { "Content-Disposition": 'attachment; filename="thumb-option-1.png"' },
                  body: pngBuffer,
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:youtube-ai-thumbnail-prompt",
      tier: 1,
      feature: "youtube-ai-thumbnail-prompt",
      title: "AI Thumbnail Prompt Generator prefills ?topic=, applies templates, renders 5 prompts & copies (5 checks)",
      checkCount: 5,
      async run() {
        let capturedPayload = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-prompt", "?topic=AI+Workflow");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-ai-thumbnail-prompt", [
              [
                "?topic= query parameter prefills video topic input",
                async () => {
                  const topicInput = studio.locator(
                    'input[placeholder*="How I Made $10,000 in One Week with AI"]',
                  );
                  await topicInput.waitFor({ state: "visible" });
                  const val = await topicInput.inputValue();
                  assertEqual(val, "AI Workflow", "Prefilled topic from query param");
                },
              ],
              [
                "Quick Prompt Templates render 3 static cards with working Copy buttons",
                async () => {
                  await studio.getByText("Viral Reaction", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("Professional Expert", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("Dramatic Impact", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: "Copy to clipboard" }).first().click();
                  await studio.getByRole("button", { name: "Copied!" }).first().waitFor({ state: "visible" });
                },
              ],
              [
                "modifying dropdowns updates /api/generate payload",
                async () => {
                  await studio.getByLabel("Mood & Emotion").selectOption("dramatic");
                  await studio.getByLabel("Color Scheme").selectOption("neon");
                  await studio.getByRole("button", { name: "Generate AI Prompts" }).click();
                  await studio.getByRole("heading", { name: /Your AI-Optimized Prompts/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(capturedPayload?.tool, "thumbnail-prompt", "Tool field");
                  assertIncludes(String(capturedPayload?.mood), "Dramatic", "Updated mood sent");
                  assertIncludes(String(capturedPayload?.colorScheme), "Neon", "Updated colorScheme sent");
                },
              ],
              [
                "renders Prompt 1..5 with Recommended badge on first card",
                async () => {
                  for (let n = 1; n <= 5; n++) {
                    await studio.getByText(`Prompt ${n}`, { exact: true }).waitFor({ state: "visible" });
                  }
                  await studio.getByText(/Recommended/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "Copy button on prompt card copies cleanly",
                async () => {
                  await studio.getByRole("button", { name: /^Copy$/i }).first().click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible", timeout: 5_000 });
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
                        "Prompt one cinematic shot, 8K, no text",
                        "Prompt two dramatic rim light, 8K, no text",
                        "Prompt three overhead studio desk, 8K, no text",
                        "Prompt four minimalist contrast, 8K, no text",
                        "Prompt five bold reaction closeup, 8K, no text",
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
      id: "t1:youtube-banner-logo-maker",
      tier: 1,
      feature: "youtube-banner-logo-maker",
      title: "Banner & Logo Maker draws 2560x1440 canvas, updates on inputs/guide, downloads PNGs & resets (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-banner-logo-maker");
          const canvas = page.locator('canvas[aria-label="YouTube banner preview"]');
          await canvas.waitFor({ state: "visible" });

          let initialDataUrl = "";
          let updatedDataUrl = "";

          await runChecks("t1:youtube-banner-logo-maker", [
            [
              "canvas renders 2560x1440 with non-blank pixel data",
              async () => {
                const info = await canvas.evaluate((el) => ({
                  width: el.width,
                  height: el.height,
                  dataUrl: el.toDataURL("image/png"),
                }));
                assertEqual(info.width, 2560, "Canvas width");
                assertEqual(info.height, 1440, "Canvas height");
                assert(info.dataUrl.length > 1000, "Canvas dataURL should be non-blank");
                initialDataUrl = info.dataUrl;
              },
            ],
            [
              "custom channel name, tagline, and layout style re-render canvas",
              async () => {
                await page.getByLabel("Channel name").fill("Pixel Forge");
                await page.getByLabel("Tagline").fill("Weekly studio breakdowns");
                await page.getByLabel("Layout style").selectOption("stripes");
                updatedDataUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
                assert(updatedDataUrl !== initialDataUrl, "Canvas dataURL changed after input edits");
              },
            ],
            [
              "toggling safe area guide updates canvas preview",
              async () => {
                await page.getByLabel("Show safe area guide").uncheck();
                const noGuideDataUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
                assert(noGuideDataUrl !== updatedDataUrl, "Canvas changed when safe-area guide toggled");
              },
            ],
            [
              "Download Banner and Download Logo produce valid PNG downloads",
              async () => {
                const [bannerDl] = await Promise.all([
                  page.waitForEvent("download"),
                  page.getByRole("button", { name: "Download Banner" }).click(),
                ]);
                assertEqual(bannerDl.suggestedFilename(), "youtube-channel-banner.png", "Banner filename");

                const [logoDl] = await Promise.all([
                  page.waitForEvent("download"),
                  page.getByRole("button", { name: "Download Logo" }).click(),
                ]);
                assertEqual(logoDl.suggestedFilename(), "youtube-channel-logo.png", "Logo filename");
              },
            ],
            [
              "Reset restores default channel name and tagline",
              async () => {
                await page.getByRole("button", { name: "Reset" }).click();
                assertEqual(await page.getByLabel("Channel name").inputValue(), "Creator Studio", "Reset name");
                assertEqual(await page.getByLabel("Tagline").inputValue(), "Videos every week", "Reset tagline");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-thumbnail-feed-previewer",
      tier: 1,
      feature: "youtube-thumbnail-feed-previewer",
      title: "Thumbnail Feed Previewer handles PNG upload, title cutoff, viewports, visual filters & diagnostics (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-feed-previewer");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-thumbnail-feed-previewer", [
            [
              "uploading PNG file displays preview and competitor niche feed",
              async () => {
                const fileInput = studio.locator('input[type="file"]');
                await fileInput.setInputFiles({
                  name: "draft-thumb.png",
                  mimeType: "image/png",
                  buffer: pngBuffer,
                });
                const previewImg = studio.locator('img[alt="Your Thumbnail Preview"]').first();
                await previewImg.waitFor({ state: "visible", timeout: 10_000 });
                await studio.getByText(/YouTube Desktop Home Feed/i).waitFor({ state: "visible" });
              },
            ],
            [
              "title >48 chars triggers Mobile Cutoff Warning",
              async () => {
                const titleInput = studio.locator('input[placeholder="Enter your punchy video title..."]');
                await titleInput.fill(
                  "This Title Is Intentionally Much Longer Than Forty Eight Characters For Testing",
                );
                await studio.getByText(/\(Mobile Cutoff Warning\)/i).waitFor({ state: "visible" });
              },
            ],
            [
              "switching viewport modes updates preview toolbar controls",
              async () => {
                await studio.getByRole("button", { name: /Shorts 9:16 Safe-Zone/i }).click();
                await studio.getByRole("button", { name: /Shorts UI Safe-Zone/i }).waitFor({ state: "visible" });
                await studio.getByRole("button", { name: /Mobile Suggested/i }).click();
                await studio.getByRole("button", { name: /Timestamp Danger Box/i }).waitFor({ state: "visible" });
                await studio.getByRole("button", { name: /Smart TV/i }).click();
                await studio.getByRole("button", { name: /Desktop Feed/i }).click();
              },
            ],
            [
              "toggling B&W Contrast, Squint Blur Test, and Dark/Light mode applies classes",
              async () => {
                await studio.getByRole("button", { name: /B&W Contrast/i }).click();
                await studio.getByRole("button", { name: /Squint Blur Test/i }).click();
                const themeBtn = studio.getByRole("button", { name: /Dark Mode|Light Mode/i });
                await themeBtn.click();
                const hasFilter = await studio.locator(".grayscale, .blur-\\[3px\\]").count();
                assert(hasFilter >= 1, "Expected grayscale/blur visual classes applied");
              },
            ],
            [
              "diagnostic scorecard renders collision, truncation, and visual contrast ratings",
              async () => {
                await studio.getByText(/Timestamp Collision Check/i).waitFor({ state: "visible" });
                await studio.getByText(/Mobile Truncation Score/i).waitFor({ state: "visible" });
                await studio.getByText(/Visual Contrast Rating/i).waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-thumbnail-ab-test-calculator",
      tier: 1,
      feature: "youtube-thumbnail-ab-test-calculator",
      title: "Thumbnail A/B Test Calculator computes Z-test significance, shorthand suffixes, 3-way & validation (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-ab-test-calculator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-thumbnail-ab-test-calculator", [
            [
              "default A/B inputs render live CTR, Verdict banner, and 4 KPI cards",
              async () => {
                await studio.getByText("Relative CTR Lift", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText("Extra Views / 100k", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText("P-Value", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText("Sample Size Required", { exact: true }).waitFor({ state: "visible" });
              },
            ],
            [
              "statistically significant inputs render Winner verdict and recommendation",
              async () => {
                const impInputs = studio.locator('input[placeholder="24500"], input[placeholder="24200"]');
                const clickInputs = studio.locator('input[placeholder="1180"], input[placeholder="1510"]');
                await impInputs.nth(0).fill("100000");
                await clickInputs.nth(0).fill("4000");
                await impInputs.nth(1).fill("100000");
                await clickInputs.nth(1).fill("6500");

                await studio.getByText("Statistically Significant Winner", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText("Actionable Recommendation").waitFor({ state: "visible" });
              },
            ],
            [
              "shorthand suffixes 25k and 1.5k compute 6% CTR",
              async () => {
                const impA = studio.locator('input[placeholder="24500"]');
                const clicksA = studio.locator('input[placeholder="1180"]');
                await impA.fill("25k");
                await clicksA.fill("1.5k");
                await studio.getByText(/^6(\.00?)?% CTR$/).first().waitFor({ state: "visible" });
              },
            ],
            [
              "adding Variant C activates 3-way mode and Copy Report works",
              async () => {
                await studio.getByRole("button", { name: "+ Add Variant C" }).click();
                await studio.getByRole("button", { name: "3 Variants Active" }).waitFor({ state: "visible" });
                await studio.locator('input[placeholder="23800"]').waitFor({ state: "visible" });
                await studio.getByRole("button", { name: "Copy Report" }).click();
                await studio.getByText("Copied Verdict!").waitFor({ state: "visible" });
              },
            ],
            [
              "Clicks > Impressions triggers role=alert validation error",
              async () => {
                await studio.locator('input[placeholder="24500"]').fill("1000");
                await studio.locator('input[placeholder="1180"]').fill("1200");
                const alert = studio.locator('[role="alert"]');
                await alert.waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:thumbnail-critique",
      tier: 1,
      feature: "thumbnail-critique",
      title: "Thumbnail Critique previews 168px/320px stages, glance flash, Vision AI report & word warning (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "thumbnail-critique");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:thumbnail-critique", [
              [
                "sample preset loads interactive 168px/320px preview stage",
                async () => {
                  await studio.getByRole("button", { name: "Tech Comparison" }).click();
                  await studio.getByRole("heading", { name: /Interactive Feed & 1\.5s Glance Stage/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  await studio.getByText("Mobile Feed (168px)", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("Desktop Home (320px)", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "uploading local PNG enables Dark/Light and Glance Blur toggles",
                async () => {
                  await studio.locator('input[type="file"]').setInputFiles({
                    name: "critique-test.png",
                    mimeType: "image/png",
                    buffer: pngBuffer,
                  });
                  await studio.getByText(/Ready: critique-test\.png/i).waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: /Dark Feed|Light Feed/i }).click();
                  await studio.getByRole("button", { name: /Glance Blur:/i }).click();
                },
              ],
              [
                "Simulate 1.5s Glance runs temporary glance flash cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Simulate 1.5s Glance" }).click();
                  await studio.getByText("Glancing (1.5s)...").waitFor({ state: "visible" });
                  await studio.getByText("Glance Blur: ON").waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "Vision AI critique displays scores and audit report",
                async () => {
                  await studio.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
                  await studio.getByText("Vision AI Audit Report").waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByText("78/100").first().waitFor({ state: "visible" });
                  await studio.getByText("74/100").first().waitFor({ state: "visible" });
                  await studio.getByText("Detected Overlay Words").waitFor({ state: "visible" });
                },
              ],
              [
                "overlay word count >4 renders Text Overload Warning and action buttons",
                async () => {
                  await studio.getByText(/Text Overload Warning \(5 words detected\)/i).waitFor({
                    state: "visible",
                  });
                  await studio.getByRole("button", { name: /Save/i }).first().waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  body: pngBuffer,
                },
                "/api/thumbnail-critique": {
                  status: 200,
                  body: {
                    critique: {
                      overallScore: 78,
                      mobileReadability: 74,
                      detectedTextWords: 5,
                      redundancyAlert: false,
                      redundancyExplanation: "Visual contrast separates focal point from title.",
                      whatWorks: ["Strong silhouette at 168px mobile feed width."],
                      highImpactFixes: ["Trim overlay text down to 2-3 bold words."],
                    },
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:ab-packaging-studio",
      tier: 1,
      feature: "ab-packaging-studio",
      title: "A/B Packaging Studio prefills ?topic=, renders 3 variants, switches theme, copies prompt & saves (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "ab-packaging-studio", "?topic=Desk+Setup");

            await runChecks("t1:ab-packaging-studio", [
              [
                "?topic= prefill and Tech Review scenario preset populate inputs",
                async () => {
                  const topicInput = page.getByLabel("Video Topic or Working Title");
                  assertEqual(await topicInput.inputValue(), "Desk Setup", "Prefilled topic");
                  await page.getByRole("button", { name: "Tech Review" }).click();
                  const audienceVal = await page.getByLabel("Target Audience / Niche").inputValue();
                  assert(audienceVal.length > 3, "Audience preset populated");
                },
              ],
              [
                "submitting renders 3-Column YouTube Feed Comparison Grid",
                async () => {
                  await page.getByRole("button", { name: /Generate 3 Test & Compare Variants/i }).click();
                  await page
                    .getByRole("heading", { name: "3-Column YouTube Feed Comparison Grid" })
                    .waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
              [
                "each variant card shows framework, overlay, char count & visual direction",
                async () => {
                  await page.getByText("Variant A: Curiosity Gap").waitFor({ state: "visible" });
                  await page.getByText("Variant B: Outcome & Proof").waitFor({ state: "visible" });
                  await page.getByText("Variant C: Contrarian / Warning").waitFor({ state: "visible" });
                  await page.getByText("WRONG METRIC?").first().waitFor({ state: "visible" });
                },
              ],
              [
                "toggling Light/Dark Feed Preview switches preview theme",
                async () => {
                  await page.getByRole("button", { name: /Light Feed Preview|Dark Feed Preview/i }).click();
                  await page.getByRole("button", { name: /Dark Feed Preview/i }).waitFor({ state: "visible" });
                },
              ],
              [
                "Copy AI Image Prompt and Save Variant to Video Pack work cleanly",
                async () => {
                  await page.getByRole("button", { name: "Copy AI Image Prompt" }).first().click();
                  await page.getByText("Copied!").first().waitFor({ state: "visible", timeout: 5_000 });
                  await page.getByRole("button", { name: "Save Variant to Video Pack" }).first().click();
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
                    result: JSON.stringify([
                      {
                        variant: "A",
                        framework: "Curiosity Gap",
                        title: "Nobody Talks About This Hidden Packaging Trap",
                        thumbnailTextOverlay: "WRONG METRIC?",
                        visualDirection: "Creator pointing toward blurred chart",
                        aiImagePrompt: "Photorealistic thumbnail, 8K, no text",
                        psychologyWhy: "Opens curiosity loop.",
                      },
                      {
                        variant: "B",
                        framework: "Outcome & Proof",
                        title: "How 1 Change Lifted My CTR From 3.1% to 9.4%",
                        thumbnailTextOverlay: "3.1% -> 9.4%",
                        visualDirection: "Split before/after frame",
                        aiImagePrompt: "Editorial split thumbnail, 8K, no text",
                        psychologyWhy: "Concrete proof.",
                      },
                      {
                        variant: "C",
                        framework: "Contrarian / Warning",
                        title: "Stop Putting Text On Thumbnails",
                        thumbnailTextOverlay: "DELETE TEXT",
                        visualDirection: "Expressive reaction closeup",
                        aiImagePrompt: "Dynamic reaction thumbnail, 8K, no text",
                        psychologyWhy: "Pattern interrupt.",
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
  ];
}
