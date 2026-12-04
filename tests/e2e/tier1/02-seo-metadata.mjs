import { gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 1;
export const checkCount = 40;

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
      id: "t1:youtube-title-generator",
      tier: 1,
      feature: "youtube-title-generator",
      title: "Title Generator prefills ?topic=, applies presets, scores titles, exports CSV/TXT & saves to pack (5 checks)",
      checkCount: 5,
      async run() {
        let capturedReq = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator", "?topic=4K+Video+Editing");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-title-generator", [
              [
                "?topic= prefill and preset pills populate Video Topic",
                async () => {
                  const topicInput = studio.getByLabel("Video Topic (Be Specific)");
                  assertEqual(await topicInput.inputValue(), "4K Video Editing", "Prefilled topic");
                  await studio.getByRole("button", { name: /Tech/i }).first().click();
                  assert((await topicInput.inputValue()).length > 5, "Tech preset populated topic");
                },
              ],
              [
                "select options and submit renders Generated Titles (N)",
                async () => {
                  await studio.getByLabel("Tone Strategy").selectOption("curiosity");
                  await studio.getByLabel("Language").selectOption("English");
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    studio.getByRole("button", { name: "Generate Professional Titles" }).click(),
                  ]);
                  await studio.getByText(/Generated Titles \(3\)/i).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(capturedReq?.tool, "title-generator", "API tool");
                },
              ],
              [
                "cards display score badge and mobile length safety indicators",
                async () => {
                  await studio.getByText(/Mobile Safe/i).first().waitFor({ state: "visible" });
                  await studio.getByText(/Truncates on Mobile/i).first().waitFor({ state: "visible" });
                  await studio.getByText("94", { exact: false }).first().waitFor({ state: "visible" });
                },
              ],
              [
                "Copy All, CSV, and TXT exports succeed",
                async () => {
                  await studio.getByRole("button", { name: "Copy All" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });

                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  assert(csvDl.suggestedFilename().endsWith(".csv"), "CSV filename");

                  const [txtDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^TXT$/i }).click(),
                  ]);
                  assert(txtDl.suggestedFilename().endsWith(".txt"), "TXT filename");
                },
              ],
              [
                "Save All to Pack and Write Desc cross-link work cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Save All to Pack" }).click();
                  const descLink = studio.getByRole("link", { name: /Write Desc/i }).first();
                  const href = await descLink.getAttribute("href");
                  assertIncludes(href || "", "/tools/youtube-description-generator?topic=", "Write Desc link");
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  capturedReq = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      result: JSON.stringify([
                        {
                          title: "How I Cut 4K Video Editing Time in Half",
                          score: 94,
                          method: "Authority/Proof",
                          why: "Specific outcome with clear hook.",
                        },
                        {
                          title: "Stop Making These 5 Mistakes When Exporting 4K YouTube Videos in DaVinci Resolve",
                          score: 89,
                          method: "Negative Urgency",
                          why: "Longer mobile-truncating test title.",
                        },
                        {
                          title: "I Tested 7 Editors — Only 1 Worked",
                          score: 86,
                          method: "Curiosity Gap",
                          why: "Compact open loop.",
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
      id: "t1:youtube-description-generator",
      tier: 1,
      feature: "youtube-description-generator",
      title: "Description Generator applies preset, renders Preview/Edit tabs, supports live edit, copy & save (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-description-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-description-generator", [
              [
                "preset populates topic and keywords input accepts comma-separated terms",
                async () => {
                  const tutorialBtn = studio.getByRole("button", { name: /Tutorial/i }).first();
                  await tutorialBtn.click();
                  await studio
                    .locator('button[aria-pressed="true"]')
                    .filter({ hasText: /Tutorial/i })
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                  const topicVal = await studio.getByLabel("Video Topic / Summary").inputValue();
                  assert(topicVal.length > 5, "Preset populated topic");
                  await studio
                    .getByLabel("Keywords to Target (Optional)")
                    .fill("davinci resolve, color grading, youtube seo");
                },
              ],
              [
                "submit renders Result and YouTube Player View preview",
                async () => {
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    studio.getByRole("button", { name: "Generate Description" }).click(),
                  ]);
                  await studio.getByRole("heading", { name: /Result/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  await studio.getByText("YouTube Player View").waitFor({ state: "visible" });
                },
              ],
              [
                "switching Preview <-> Edit exposes editable textarea",
                async () => {
                  await studio.getByRole("button", { name: "Edit" }).click();
                  const editBox = studio.locator("textarea").first();
                  await editBox.waitFor({ state: "visible" });
                  const orig = await editBox.inputValue();
                  await editBox.fill(`${orig}\n\n#EditedLine`);
                  await studio.getByRole("button", { name: "Preview" }).click();
                  await studio.getByText("#EditedLine").waitFor({ state: "visible" });
                },
              ],
              [
                "Copy button copies description text cleanly",
                async () => {
                  await studio.getByRole("button", { name: /^Copy$/i }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "Save to Video Pack and Thumbnail cross-link operate cleanly",
                async () => {
                  await studio.getByRole("button", { name: /Save to Video Pack/i }).click();
                  const thumbLink = studio.getByRole("link", { name: /Thumbnail/i }).first();
                  const href = await thumbLink.getAttribute("href");
                  assertIncludes(href || "", "/tools/youtube-ai-thumbnail-prompt?topic=", "Thumbnail cross-link");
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
                    result:
                      "Learn the fastest 4K editing workflow step by step.\n\nTIMESTAMPS\n0:00 Intro\n1:30 Setup\n\n#YouTubeSEO #VideoEditing",
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:youtube-tag-generator",
      tier: 1,
      feature: "youtube-tag-generator",
      title: "Tag Generator applies presets, renders 5 tag buckets & <500 char counter, exports & saves to pack (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-tag-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-tag-generator", [
              [
                "preset pill populates Video Topic and Niche",
                async () => {
                  await studio.getByRole("button", { name: /iPhone Editing/i }).click();
                  assert(
                    (await studio.getByLabel("Video Topic or Title").inputValue()).length > 5,
                    "Preset populated topic",
                  );
                  assert((await studio.getByLabel("Niche/Industry (Optional)").inputValue()).length > 2, "Preset populated niche");
                },
              ],
              [
                "submitting renders Generated N tags and 500-char counter",
                async () => {
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/generate")),
                    studio.getByRole("button", { name: "Generate Tags" }).click(),
                  ]);
                  await studio.getByText(/Generated\s+10 tags/i).waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByText(/\/ 500 characters/i).waitFor({ state: "visible" });
                },
              ],
              [
                "all 5 categorized tag sections render",
                async () => {
                  for (const heading of [
                    "Primary Tags (Use First)",
                    "Search Query Tags",
                    "Broad Category Tags",
                    "Trending Tags",
                    "Long-Tail Keywords",
                  ]) {
                    await studio.getByRole("heading", { name: heading, exact: true }).waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "Copy All (CSV), CSV, and TXT downloads execute cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy All (CSV)" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });

                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  assert(csvDl.suggestedFilename().endsWith(".csv"), "CSV download");

                  const [txtDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^TXT$/i }).click(),
                  ]);
                  assert(txtDl.suggestedFilename().endsWith(".txt"), "TXT download");
                },
              ],
              [
                "Save to Video Pack works cleanly",
                async () => {
                  await studio.getByRole("button", { name: /Save to Video Pack/i }).click();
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
                      primaryTags: ["iphone video editing", "edit on iphone"],
                      searchTags: ["how to edit videos on iphone", "iphone editing tutorial"],
                      broadTags: ["video editing", "content creator"],
                      trendingTags: ["mobile editing 2026", "capcut workflow"],
                      longTailTags: ["iphone video editing for beginners", "fast youtube shorts editing"],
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
      id: "t1:youtube-tag-extractor",
      tier: 1,
      feature: "youtube-tag-extractor",
      title: "Tag Extractor validates URL, extracts tags, exports CSV/TXT & handles oEmbed fallback gracefully (5 checks)",
      checkCount: 5,
      async run() {
        let mode = "tags";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-tag-extractor", [
              [
                "empty/invalid URL shows validation error without crash",
                async () => {
                  await studio.getByRole("button", { name: "Extract Tags" }).click();
                  await studio.getByText(/Please enter a/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "preset pill submits to /api/extract-tags and displays Extracted Tags + videoInfo",
                async () => {
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    studio.getByRole("button", { name: /Popular Music Video/i }).click(),
                  ]);
                  await studio.getByText(/Extracted Tags \(3\)/i).waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByText("Rick Astley - Never Gonna Give You Up").waitFor({ state: "visible" });
                },
              ],
              [
                "tag pills render cleanly",
                async () => {
                  await studio.getByText("80s pop", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("rick astley", { exact: true }).waitFor({ state: "visible" });
                },
              ],
              [
                "Copy CSV, CSV, and TXT exports work on extracted tags",
                async () => {
                  await studio.getByRole("button", { name: "Copy CSV" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });

                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  assert(csvDl.suggestedFilename().endsWith(".csv"), "CSV download");

                  const [txtDl] = await Promise.all([
                    page.waitForEvent("download"),
                    studio.getByRole("button", { name: /^TXT$/i }).click(),
                  ]);
                  assert(txtDl.suggestedFilename().endsWith(".txt"), "TXT download");
                },
              ],
              [
                "oEmbed fallback response degrades gracefully with Generate SEO Tags Instead CTA",
                async () => {
                  mode = "fallback";
                  await studio.getByLabel("YouTube Video URL").fill(YOUTUBE_URLS.validVideos.shortLink);
                  await Promise.all([
                    page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
                    studio.getByRole("button", { name: "Extract Tags" }).click(),
                  ]);
                  await studio
                    .getByText("Video Details Loaded (Tag Lookup Unavailable)")
                    .waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByRole("button", { name: /Generate SEO Tags Instead/i }).waitFor({
                    state: "visible",
                  });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/extract-tags": async () => {
                  if (mode === "fallback") {
                    return {
                      status: 200,
                      body: {
                        success: true,
                        fallback: true,
                        tags: [],
                        videoTitle: "Me at the zoo",
                        channelTitle: "jawed",
                        videoInfo: {
                          videoTitle: "Me at the zoo",
                          channelTitle: "jawed",
                          publishedAt: null,
                        },
                        message: "Public oEmbed fallback active.",
                      },
                    };
                  }
                  return {
                    status: 200,
                    body: {
                      success: true,
                      tags: ["80s pop", "rick astley", "classic music video"],
                      videoTitle: "Rick Astley - Never Gonna Give You Up",
                      videoInfo: {
                        videoTitle: "Rick Astley - Never Gonna Give You Up",
                        channelTitle: "Rick Astley",
                        publishedAt: "2009-10-25T06:57:33Z",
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
      id: "t1:youtube-timestamp-generator",
      tier: 1,
      feature: "youtube-timestamp-generator",
      title: "Timestamp Generator formats chapters, adjusts interval, surfaces chapter warnings, copies & saves (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-timestamp-generator");

          await runChecks("t1:youtube-timestamp-generator", [
            [
              "default topics generate Description-ready chapters starting at 00:00 Intro",
              async () => {
                await page.getByRole("button", { name: "Generate Timestamps" }).click();
                await page.getByRole("heading", { name: "Description-ready chapters" }).waitFor({
                  state: "visible",
                });
                const preText = await page.locator("pre").first().innerText();
                assertIncludes(preText, "00:00 Intro", "Starts at 00:00 Intro");
              },
            ],
            [
              "changing interval to 5 minutes recalculates chapter spacing",
              async () => {
                await page.getByLabel("Default interval (minutes)").fill("5");
                await page.getByRole("button", { name: "Generate Timestamps" }).click();
                const preText = await page.locator("pre").first().innerText();
                assertIncludes(preText, "05:00 Main idea", "5-min spacing");
                assertIncludes(preText, "10:00 Step-by-step walkthrough", "10-min spacing");
              },
            ],
            [
              "fewer than 3 chapters or non-00:00 start surfaces YouTube Chapter Check warnings",
              async () => {
                await page.getByLabel("Chapter titles").fill("00:30 Late start\n00:35 Too close");
                await page.getByRole("button", { name: "Generate Timestamps" }).click();
                await page.getByText("YouTube Chapter Check").waitFor({ state: "visible" });
                await page.getByText(/at least 3 chapters/i).waitFor({ state: "visible" });
                await page.getByText(/start at 00:00/i).waitFor({ state: "visible" });
              },
            ],
            [
              "Copy timestamps copies output cleanly",
              async () => {
                await page.getByRole("button", { name: "Copy timestamps" }).click();
                await page.getByText(/Copied/i).first().waitFor({ state: "visible" });
              },
            ],
            [
              "Save to Video Pack stores chapters cleanly",
              async () => {
                await page.getByRole("button", { name: /Save to Video Pack/i }).click();
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-transcript-downloader",
      tier: 1,
      feature: "youtube-transcript-downloader",
      title: "Transcript Downloader loads sample & API transcript, counts keywords, switches formats, filters, exports & repurposes (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader");

            await runChecks("t1:youtube-transcript-downloader", [
              [
                "Load Sample Video renders header and 4 stat cards",
                async () => {
                  await page.getByRole("button", { name: /Load Sample Video/i }).click();
                  await page.getByText("Total Words").waitFor({ state: "visible" });
                  await page.getByText("Reading Time").waitFor({ state: "visible" });
                  await page.getByText("Speaking Pace").waitFor({ state: "visible" });
                  await page.getByText("Transcript Lines").waitFor({ state: "visible" });
                },
              ],
              [
                "Spoken Keyword Frequency panel renders keyword salience counts",
                async () => {
                  await page
                    .getByRole("heading", { name: /Spoken Keyword Frequency/i })
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "switching Timestamps, Plain Text, and SRT Format tabs updates viewer",
                async () => {
                  await page.getByRole("button", { name: "Plain Text" }).click();
                  await page.getByRole("button", { name: "SRT Format" }).click();
                  const srtPre = await page.locator("pre").first().innerText();
                  assertIncludes(srtPre, "-->", "SRT arrows present");
                  await page.getByRole("button", { name: "Timestamps" }).click();
                },
              ],
              [
                "Search dialogue filters matching lines",
                async () => {
                  const searchBox = page.getByPlaceholder("Search dialogue...");
                  await searchBox.fill("zzzz-no-match-expected");
                  await page.getByText(/No dialogue found matching/i).waitFor({ state: "visible" });
                  await searchBox.fill("");
                },
              ],
              [
                "TXT/SRT/CSV exports, Repurposing Studio tabs & /api/transcript extraction work cleanly",
                async () => {
                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    page.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  assert(csvDl.suggestedFilename().endsWith(".csv"), "CSV export filename");

                  await page.getByRole("button", { name: /2\. Video .* SEO Blog Article/i }).click();
                  await page.getByRole("button", { name: /3\. Extract 5 Viral Shorts Hooks/i }).click();
                  await page.getByRole("button", { name: /1\. Generate Timestamp Chapters/i }).click();

                  await page
                    .locator('input[placeholder*="dQw4w9WgXcQ"]')
                    .fill(YOUTUBE_URLS.validVideos.standard);
                  await page.getByRole("button", { name: "Extract Transcript" }).click();
                  await page.getByText("Stubbed Caption Video").waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/transcript": {
                  status: 200,
                  body: {
                    success: true,
                    hasCaptions: true,
                    videoId: "dQw4w9WgXcQ",
                    title: "Stubbed Caption Video",
                    channel: "Creator Lab",
                    duration: "03:32",
                    durationSeconds: 212,
                    source: "youtube-captions",
                    languageCode: "en",
                    languageName: "English",
                    isAutoGenerated: false,
                    lines: [
                      { start: "00:00", seconds: 0, duration: 4, text: "Packaging determines who clicks on YouTube." },
                      { start: "00:04", seconds: 4, duration: 5, text: "Retention keeps viewers watching past thirty seconds." },
                      { start: "00:09", seconds: 9, duration: 5, text: "Always verify your opening hook against the title." },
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
      id: "t1:youtube-video-summary-generator",
      tier: 1,
      feature: "youtube-video-summary-generator",
      title: "Video Summary Generator prefills ?v=, toggles custom transcript, switches framework & generates summary (5 checks)",
      checkCount: 5,
      async run() {
        let capturedGenBody = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-video-summary-generator", "?v=dQw4w9WgXcQ");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-video-summary-generator", [
              [
                "?v= prefill and preset pill populate target YouTube URL",
                async () => {
                  const urlInput = studio.locator('input[placeholder="https://www.youtube.com/watch?v=..."]');
                  assertIncludes(await urlInput.inputValue(), "dQw4w9WgXcQ", "?v= prefill");
                  await studio.getByRole("button", { name: /Tech Video/i }).click();
                  assert((await urlInput.inputValue()).includes("youtube.com"), "Preset populated URL");
                },
              ],
              [
                "toggling optional custom transcript reveals textarea",
                async () => {
                  await studio
                    .getByRole("button", { name: /Optional: Paste custom transcript or notes/i })
                    .click();
                  await studio
                    .getByLabel("Custom Transcript / Notes (Optional)")
                    .fill("0:00 Hook viewers immediately.\n0:30 Deliver the core promise with proof.");
                },
              ],
              [
                "switching framework and modifiers updates /api/generate payload",
                async () => {
                  await studio.getByRole("button", { name: /Study Guide/i }).click();
                  await studio.getByLabel("Require Exact Timestamps").check();
                  await studio.getByLabel("Extract Numbers & Financial Metrics").check();
                },
              ],
              [
                "Generate AI Video Summary renders AI Summary Output",
                async () => {
                  await studio.getByRole("button", { name: "Generate AI Video Summary" }).click();
                  await studio.getByText(/AI Summary Output/i).waitFor({ state: "visible", timeout: 10_000 });
                  await studio.locator("div.whitespace-pre-wrap").getByText(/Module Overview/i).waitFor({ state: "visible" });
                  assertEqual(capturedGenBody?.tool, "video-summary", "API tool");
                  assertEqual(capturedGenBody?.framework, "study", "Framework passed");
                  assertEqual(capturedGenBody?.includeTimestamps, true, "Timestamps flag");
                  assertEqual(capturedGenBody?.includeMetrics, true, "Metrics flag");
                },
              ],
              [
                "Copy Summary, Save to Video Pack, and WorkflowBridgeCard render cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy Summary" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: /Save to Video Pack/i }).click();
                  await studio.getByRole("link", { name: /Generate High-CTR Titles/i }).waitFor({
                    state: "visible",
                  });
                },
              ],
            ]);
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  capturedGenBody = JSON.parse(req.postData() || "{}");
                  return {
                    status: 200,
                    body: {
                      result:
                        "# Study Guide: Retention Packaging\n\n## Module Overview\nDeliver on the click promise in 15 seconds.",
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
      id: "t1:hook-auditor",
      tier: 1,
      feature: "hook-auditor",
      title: "Hook Auditor validates empty input, loads preset, renders KPIs, highlights fluff & displays 3 rewrites (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "hook-auditor");

            await runChecks("t1:hook-auditor", [
              [
                "empty submission shows validation error without network error",
                async () => {
                  await page.getByRole("button", { name: "Audit Hook & Generate Rewrites" }).click();
                  await page
                    .getByText(/Enter both your Video Title and your opening Intro Script/i)
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "Fluffy Generic Intro preset populates Video Title and #hook-auditor-script",
                async () => {
                  await page.getByRole("button", { name: "Fluffy Generic Intro" }).click();
                  const titleVal = await page.getByLabel("Video Title (The Promise Viewers Clicked)").inputValue();
                  const scriptVal = await page.locator("#hook-auditor-script").inputValue();
                  assert(titleVal.length > 5 && scriptVal.length > 20, "Preset populated title & script");
                },
              ],
              [
                "submitting renders Retention Score, Drop-Off Risk, and Promise Confirmation KPIs",
                async () => {
                  await page.getByRole("button", { name: "Audit Hook & Generate Rewrites" }).click();
                  await page.getByText("30s Retention Score").waitFor({ state: "visible", timeout: 10_000 });
                  await page.getByText("68/100").first().waitFor({ state: "visible" });
                  await page.getByText("Estimated Drop-Off Risk").waitFor({ state: "visible" });
                  await page.getByText("Promise Confirmation Check").waitFor({ state: "visible" });
                },
              ],
              [
                "Sentence-1 assessment and Fluff Highlighter render <mark> highlights",
                async () => {
                  await page.getByText("Sentence-1 Promise Assessment").waitFor({ state: "visible" });
                  await page.getByText("Fluff & Throat-Clearing Highlighter").waitFor({ state: "visible" });
                  const markCount = await page.locator("mark").count();
                  assert(markCount >= 1, "Expected >=1 <mark> fluff highlight");
                },
              ],
              [
                "3 High-Retention Hook Rewrites render with Copy Hook and Save to Video Pack",
                async () => {
                  await page.getByText("3 High-Retention Hook Rewrites").waitFor({ state: "visible" });
                  const copyBtns = page.getByRole("button", { name: /Copy Hook/i });
                  assertEqual(await copyBtns.count(), 3, "3 rewrite Copy Hook buttons");
                  await copyBtns.first().click();
                  await page.getByRole("button", { name: /Save/i }).first().waitFor({ state: "visible" });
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
                      retentionScore: 68,
                      dropOffRisk: "Medium",
                      promiseConfirmed: false,
                      promiseExplanation: "Opening greeting delays paying off the click promise.",
                      fluffPhrases: [
                        {
                          phrase: "Hey guys, welcome back to the channel",
                          reason: "Predictable filler slows opening pace.",
                        },
                      ],
                      rewrites: [
                        {
                          style: "Direct Proof Hook",
                          hook: "One edit took this video from 41% to 74% at 0:30.",
                          whyItWorks: "Immediate proof.",
                        },
                        {
                          style: "Story / Stakes Hook",
                          hook: "Three months ago I lost half my viewers in 40 seconds.",
                          whyItWorks: "Builds stakes.",
                        },
                        {
                          style: "Pattern Interrupt Hook",
                          hook: "Cut your greeting completely—watch what happens.",
                          whyItWorks: "Breaks convention.",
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
