import { createTinyPngBuffer, gotoTool, waitForToolHydration, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 3;
export const checkCount = 16;

async function waitForRoute(page, pathnameSubstring) {
  await page.waitForURL((url) => url.pathname.includes(pathnameSubstring), {
    timeout: 20_000,
  });
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await waitForToolHydration(page, 25_000);
}

const TITLE_GEN_MOCK = [
  {
    title: "How I Cut 4K DaVinci Resolve Export Time in Half",
    score: 94,
    method: "Authority/Proof",
    why: "Specific outcome with concrete workflow proof.",
  },
  {
    title: "Stop Making These 5 Color Grading Mistakes in DaVinci Resolve",
    score: 89,
    method: "Negative Urgency",
    why: "Triggers loss aversion for editors.",
  },
];

const VIDEO_IDEAS_MOCK = [
  {
    title: "The Freelancer Tax Bucket System That Saves 30%",
    concept: "Three-account cashflow system for solo creators.",
    score: 93,
    difficulty: "Easy",
    angle: "System Breakdown",
    thumbnail_concept: "Three labeled bank jars with bold green arrow.",
  },
];

const AB_PACKAGING_MOCK = [
  {
    variant: "A",
    framework: "Curiosity Gap",
    title: "Nobody Talks About This Hidden Editing Bottleneck",
    thumbnailTextOverlay: "WRONG SETTING?",
    visualDirection: "Creator pointing at glowing timeline export bar",
    aiImagePrompt: "Photorealistic studio thumbnail, shocked editor, 8K, no text",
    psychologyWhy: "Opens immediate curiosity loop.",
  },
  {
    variant: "B",
    framework: "Outcome & Proof",
    title: "How 1 Export Setting Cut Render Time by 62%",
    thumbnailTextOverlay: "62% FASTER",
    visualDirection: "Split render progress bar before vs after",
    aiImagePrompt: "Split screen editorial thumbnail, 8K, no text",
    psychologyWhy: "Quantifiable speed transformation.",
  },
  {
    variant: "C",
    framework: "Contrarian / Warning",
    title: "Stop Rendering H.264 From DaVinci Resolve",
    thumbnailTextOverlay: "DELETE H.264",
    visualDirection: "Red X over export codec dropdown",
    aiImagePrompt: "Dramatic studio closeup with warning glow, 8K, no text",
    psychologyWhy: "Pattern interrupt warning.",
  },
];

const OUTLIER_SCANNER_MOCK = {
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
      id: "dQw4w9WgXcQ",
      title: "The $500 Studio Setup That Beat $10,000 Gear",
      url: YOUTUBE_URLS.validVideos.standard,
      thumbnail: "",
      views: 1500000,
      durationFormatted: "14:20",
      isShort: false,
      publishedAt: "2026-01-10T12:00:00Z",
    },
    {
      id: "jNQXAC9IVRw",
      title: "Smartphone Camera Blind Test",
      url: YOUTUBE_URLS.validVideos.shortLink,
      thumbnail: "",
      views: 300000,
      durationFormatted: "12:10",
      isShort: false,
      publishedAt: "2026-01-05T12:00:00Z",
    },
    {
      id: "Bey4XXJAqS8",
      title: "Laptop Battery Marathon",
      url: YOUTUBE_URLS.validVideos.embed,
      thumbnail: "",
      views: 250000,
      durationFormatted: "10:05",
      isShort: false,
      publishedAt: "2026-01-01T12:00:00Z",
    },
  ],
};

export function getTests(ctx) {
  const pngBuffer = createTinyPngBuffer({ width: 128, height: 72, twoTone: true, minBytes: 1500 });

  return [
    {
      id: "t3:handoff:ideas-to-titles",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Video Ideas Generator -> Title Generator (?topic= prefill)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-video-ideas-generator");
            await page.getByLabel("Your Niche (Be Specific)").fill("Personal Finance for Freelancers");
            await page.getByRole("button", { name: "Generate Strategic Ideas" }).click();
            await page.getByText(VIDEO_IDEAS_MOCK[0].title).waitFor({ state: "visible", timeout: 10_000 });

            await page.locator('a[href*="/tools/youtube-title-generator?topic="]').first().click();
            await waitForRoute(page, "/tools/youtube-title-generator");

            const topicVal = await page.getByLabel("Video Topic (Be Specific)").inputValue();
            assertEqual(topicVal, VIDEO_IDEAS_MOCK[0].title, "Title Generator prefilled from Video Ideas");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: { result: JSON.stringify(VIDEO_IDEAS_MOCK) },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:titles-to-description",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Title Generator -> Description Generator (?topic= prefill via Write Desc)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText(TITLE_GEN_MOCK[0].title).waitFor({ state: "visible", timeout: 10_000 });

            await page.locator('a[href*="/tools/youtube-description-generator?topic="]').first().click();
            await waitForRoute(page, "/tools/youtube-description-generator");

            const descTopic = await page.getByLabel("Video Topic / Summary").inputValue();
            assertEqual(descTopic, TITLE_GEN_MOCK[0].title, "Description Generator prefilled with winning title");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: { result: JSON.stringify(TITLE_GEN_MOCK) },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:titles-to-ab-packaging",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Title Generator WorkflowBridgeCard -> A/B Packaging Studio (?topic= prefill & 3 variants)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText(TITLE_GEN_MOCK[0].title).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Create 3 A\/B Thumbnail Concepts/i }).click();
            await waitForRoute(page, "/tools/ab-packaging-studio");

            const topicVal = await page.getByLabel("Video Topic or Working Title").inputValue();
            assertEqual(topicVal, TITLE_GEN_MOCK[0].title, "A/B Packaging Studio prefilled topic");

            await page.getByRole("button", { name: /Generate 3 Test & Compare Variants/i }).click();
            await page
              .getByRole("heading", { name: "3-Column YouTube Feed Comparison Grid" })
              .waitFor({ state: "visible", timeout: 10_000 });
          },
          {
            handlers: {
              api: {
                "/api/generate": async (_route, req) => {
                  const body = JSON.parse(req.postData() || "{}");
                  if (body.tool === "ab-packaging-studio") {
                    return { status: 200, body: { result: JSON.stringify(AB_PACKAGING_MOCK) } };
                  }
                  return { status: 200, body: { result: JSON.stringify(TITLE_GEN_MOCK) } };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:titles-to-hook-auditor",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Title Generator WorkflowBridgeCard -> Hook Auditor (?title= prefill)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText(TITLE_GEN_MOCK[0].title).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Audit Your First 30s Hook/i }).click();
            await waitForRoute(page, "/tools/hook-auditor");

            const hookTitle = await page.getByLabel("Video Title (The Promise Viewers Clicked)").inputValue();
            assertEqual(hookTitle, TITLE_GEN_MOCK[0].title, "Hook Auditor prefilled title");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: { result: JSON.stringify(TITLE_GEN_MOCK) },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:titles-to-tag-generator",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Title Generator WorkflowBridgeCard -> Tag Generator (?topic= prefill)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByText(TITLE_GEN_MOCK[0].title).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Generate SEO Tags & Description/i }).click();
            await waitForRoute(page, "/tools/youtube-tag-generator");

            const tagTopic = await page.getByLabel("Video Topic or Title").inputValue();
            assertEqual(tagTopic, TITLE_GEN_MOCK[0].title, "Tag Generator prefilled topic");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: { result: JSON.stringify(TITLE_GEN_MOCK) },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:description-to-thumb-prompt",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Description Generator -> AI Thumbnail Prompt Generator (?topic= prefill)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-description-generator");
            const studio = page.locator(".studio-console-3d");
            await studio.getByLabel("Video Topic / Summary").fill("Budget YouTube Camera Setup");
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate")),
              studio.getByRole("button", { name: "Generate Description" }).click(),
            ]);
            await studio.getByRole("heading", { name: /Result/i }).waitFor({ state: "visible", timeout: 10_000 });

            await studio.locator('a[href*="/tools/youtube-ai-thumbnail-prompt?topic="]').first().click();
            await waitForRoute(page, "/tools/youtube-ai-thumbnail-prompt");

            const promptTopic = await studio
              .locator('input[placeholder*="How I Made $10,000 in One Week with AI"]')
              .inputValue();
            assertEqual(promptTopic, "Budget YouTube Camera Setup", "AI Thumbnail Prompt prefilled topic");
          },
          {
            handlers: {
              api: {
                "/api/generate": {
                  status: 200,
                  body: { result: "Complete budget YouTube camera guide.\n\n0:00 Intro\n#YouTubeGear" },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:tag-extractor-to-tag-gen-and-titles",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Tag Extractor WorkflowBridgeCard -> Tag Generator & Title Generator (?topic= prefill)",
      checkCount: 1,
      async run() {
        const extractedTitle = "Rick Astley - Never Gonna Give You Up";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            const studio = page.locator(".studio-console-3d");
            await studio.getByLabel("YouTube Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
              studio.getByRole("button", { name: "Extract Tags" }).click(),
            ]);
            await studio.getByText(extractedTitle).waitFor({ state: "visible", timeout: 10_000 });

            await studio.getByRole("link", { name: /Generate Custom Tags/i }).click();
            await waitForRoute(page, "/tools/youtube-tag-generator");
            assertEqual(
              await studio.getByLabel("Video Topic or Title").inputValue(),
              extractedTitle,
              "Tag Generator prefilled with extracted video title",
            );

            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            await studio.getByLabel("YouTube Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/extract-tags")),
              studio.getByRole("button", { name: "Extract Tags" }).click(),
            ]);
            await studio.getByText(extractedTitle).waitFor({ state: "visible", timeout: 10_000 });
            await studio.getByRole("link", { name: /Craft High-CTR Titles/i }).click();
            await waitForRoute(page, "/tools/youtube-title-generator");
            assertEqual(
              await studio.getByLabel("Video Topic (Be Specific)").inputValue(),
              extractedTitle,
              "Title Generator prefilled with extracted video title",
            );
          },
          {
            handlers: {
              api: {
                "/api/extract-tags": {
                  status: 200,
                  body: {
                    success: true,
                    tags: ["80s pop", "rick astley", "music video"],
                    videoTitle: extractedTitle,
                    videoInfo: {
                      videoTitle: extractedTitle,
                      channelTitle: "Rick Astley",
                      publishedAt: "2009-10-25T06:57:33Z",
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
      id: "t3:handoff:transcript-to-summary-and-hook",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Transcript Downloader WorkflowBridgeCard -> Video Summary (?v=) & Hook Auditor (?title=)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader", "?v=dQw4w9WgXcQ");
            await page.getByText("Stubbed Caption Video").waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Summarize With AI/i }).click();
            await waitForRoute(page, "/tools/youtube-video-summary-generator");
            const summaryUrl = await page
              .locator('input[placeholder="https://www.youtube.com/watch?v=..."]')
              .inputValue();
            assertIncludes(summaryUrl, "dQw4w9WgXcQ", "Video Summary prefilled with ?v= ID");

            await page.goBack({ waitUntil: "load" });
            await waitForToolHydration(page, 25_000);
            await page.getByText("Stubbed Caption Video").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("link", { name: /Audit Opening Hook/i }).click();
            await waitForRoute(page, "/tools/hook-auditor");
            assertEqual(
              await page.getByLabel("Video Title (The Promise Viewers Clicked)").inputValue(),
              "Stubbed Caption Video",
              "Hook Auditor prefilled with transcript video title",
            );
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
                      { start: "00:00", seconds: 0, duration: 4, text: "Packaging determines who clicks." },
                      { start: "00:04", seconds: 4, duration: 5, text: "Retention determines who watches." },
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
      id: "t3:handoff:channel-id-to-outlier-scanner",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Channel ID Finder WorkflowBridgeCard -> Channel Outlier Scanner (?handle= auto-scan)",
      checkCount: 1,
      async run() {
        let scannerCalls = 0;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-channel-id-finder");
            await page.getByRole("button", { name: /@mkbhd/i }).click();
            await page.getByText("UCBJycsmduvYEL83R_U4JriQ").first().waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Scan Breakout Outliers/i }).click();
            await waitForRoute(page, "/tools/channel-outlier-scanner");
            await page
              .getByText(OUTLIER_SCANNER_MOCK.videos[0].title)
              .waitFor({ state: "visible", timeout: 10_000 });
            assert(scannerCalls >= 1, "Expected auto-scan call to /api/channel-outlier-scanner");
          },
          {
            handlers: {
              api: {
                "/api/channel-id": {
                  status: 200,
                  body: {
                    success: true,
                    fallback: true,
                    id: "UCBJycsmduvYEL83R_U4JriQ",
                    channelId: "UCBJycsmduvYEL83R_U4JriQ",
                    title: "Marques Brownlee",
                    customUrl: "@mkbhd",
                    handle: "@mkbhd",
                    statistics: {
                      subscriberCount: "19500000",
                      videoCount: "1700",
                      viewCount: "4500000000",
                    },
                  },
                },
                "/api/channel-outlier-scanner": () => {
                  scannerCalls += 1;
                  return { status: 200, body: OUTLIER_SCANNER_MOCK };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:sub-checker-to-outlier-and-valuation",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Subscriber Count Checker WorkflowBridgeCard -> Channel Outlier Scanner & Valuation link",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-subscriber-count-checker");
            await page.getByRole("button", { name: /@mkbhd/i }).click();
            await page.getByText("19.5M").waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Calculate Channel Valuation/i }).waitFor({ state: "visible" });
            await page.getByRole("link", { name: /Scan Channel Outliers/i }).click();
            await waitForRoute(page, "/tools/channel-outlier-scanner");
            await page.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
          },
          {
            handlers: {
              api: {
                "/api/channel-id": {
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
                },
                "/api/channel-outlier-scanner": {
                  status: 200,
                  body: OUTLIER_SCANNER_MOCK,
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:outlier-scanner-to-title-and-critique",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Channel Outlier Scanner -> Remix This Title (?topic=) & Critique Thumbnail (?v=&title=)",
      checkCount: 1,
      async run() {
        const outlierTitle = OUTLIER_SCANNER_MOCK.videos[0].title;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "channel-outlier-scanner", "?handle=%40mkbhd");
            await page.getByText(outlierTitle).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: "Remix This Title" }).first().click();
            await waitForRoute(page, "/tools/youtube-title-generator");
            assertEqual(
              await page.getByLabel("Video Topic (Be Specific)").inputValue(),
              outlierTitle,
              "Title Generator prefilled from outlier card",
            );

            await page.goBack({ waitUntil: "load" });
            await waitForToolHydration(page, 25_000);
            await page.getByText(outlierTitle).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: "Critique Thumbnail" }).first().click();
            await waitForRoute(page, "/tools/thumbnail-critique");

            assertEqual(
              await page.getByLabel("2. Video Title (Tests Title-Thumbnail Redundancy)").inputValue(),
              outlierTitle,
              "Thumbnail Critique prefilled video title",
            );
            const urlInputVal = await page
              .getByLabel("YouTube Video URL for thumbnail critique")
              .inputValue();
            assertIncludes(urlInputVal, "dQw4w9WgXcQ", "Thumbnail Critique prefilled video ID");
            await page
              .getByRole("heading", { name: /Interactive Feed & 1\.5s Glance Stage/i })
              .waitFor({ state: "visible", timeout: 10_000 });
          },
          {
            handlers: {
              api: {
                "/api/channel-outlier-scanner": {
                  status: 200,
                  body: OUTLIER_SCANNER_MOCK,
                },
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  body: pngBuffer,
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t3:handoff:earnings-to-sponsorship-and-boost",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Earnings Calculator WorkflowBridgeCard -> Sponsorship & Partnership Boost (?views=50000)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });

          await page.getByRole("link", { name: /Calculate Per-Video Brand Deal Quote/i }).click();
          await waitForRoute(page, "/tools/youtube-sponsorship-calculator");
          assertEqual(
            await page.getByLabel(/Average Views per Video/i).inputValue(),
            "50000",
            "Sponsorship Calculator prefilled 50,000 views",
          );

          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });
          await page.getByRole("link", { name: /Price Paid Ad Boost & Whitelisting/i }).click();
          await waitForRoute(page, "/tools/creator-partnership-boost-calculator");
          assertEqual(
            await page.getByLabel(/Average Views per Video/i).inputValue(),
            "50000",
            "Partnership Boost Calculator prefilled 50,000 views",
          );
        });
      },
    },
    {
      id: "t3:handoff:earnings-to-valuation-and-scorp",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Earnings Calculator WorkflowBridgeCard -> Channel Valuation (?monthlyNet=) & S-Corp (?profit=)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("10");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$2,000", { exact: false }).first().waitFor({ state: "visible" });

          await page.getByRole("link", { name: /Value Your Channel Asset/i }).click();
          await waitForRoute(page, "/tools/youtube-channel-valuation-calculator");
          assertEqual(
            await page.getByLabel(/Monthly AdSense Net/i).inputValue(),
            "2000",
            "Channel Valuation prefilled monthlyNet=2000",
          );

          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("10");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$2,000", { exact: false }).first().waitFor({ state: "visible" });
          await page.getByRole("link", { name: /Check 2026 S-Corp Tax Savings/i }).click();
          await waitForRoute(page, "/tools/youtube-llc-vs-s-corp-tax-savings-calculator");
          assertEqual(
            await page.getByPlaceholder("e.g. 120000").inputValue(),
            "24000",
            "LLC vs S-Corp prefilled profit=24000",
          );
        });
      },
    },
    {
      id: "t3:handoff:watch-hours-to-earnings-and-milestone",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Watch Hours Calculator WorkflowBridgeCard -> Earnings (?views=&rpm=6.5) & Milestone (?subs=750)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");
          await page.getByRole("button", { name: "Set 50% Milestone Preset" }).click();
          await page.getByText("1,500 hrs", { exact: false }).first().waitFor({ state: "visible" });

          await page.getByRole("link", { name: /Project First Monetized AdSense Pay/i }).click();
          await waitForRoute(page, "/tools/youtube-earnings-calculator");
          assertEqual(await page.getByLabel("Est. RPM ($ USD Base)").inputValue(), "6.5", "Prefilled RPM 6.5");
          const viewsVal = Number(await page.getByLabel("Monthly Views").inputValue());
          assert(viewsVal >= 10000, `Expected prefilled views >= 10000, got ${viewsVal}`);

          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");
          await page.getByRole("button", { name: "Set 50% Milestone Preset" }).click();
          await page.getByText("1,500 hrs", { exact: false }).first().waitFor({ state: "visible" });
          await page.getByRole("link", { name: /Track 1K & 100K Play Button Dates/i }).click();
          await waitForRoute(page, "/tools/youtube-milestone-countdown-calculator");
          assertEqual(
            await page.getByLabel("Current Channel Subscribers").inputValue(),
            "750",
            "Milestone Countdown prefilled 750 subs",
          );
        });
      },
    },
    {
      id: "t3:handoff:milestone-to-earnings",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Milestone Countdown Calculator -> Earnings Calculator (?views=&rpm=6.5)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-milestone-countdown-calculator");
          await page.getByLabel("Current Channel Subscribers").fill("25000");
          await page.getByLabel("Past 30-Day Subscriber Growth").fill("2500");

          await page.locator('a[href*="/tools/youtube-earnings-calculator?views="]').first().click();
          await waitForRoute(page, "/tools/youtube-earnings-calculator");

          assertEqual(await page.getByLabel("Est. RPM ($ USD Base)").inputValue(), "6.5", "RPM 6.5 prefilled");
          assertEqual(await page.getByLabel("Monthly Views").inputValue(), "100000", "25000*4=100000 views");
          await page.getByText("$650", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:handoff:downloader-to-feed-previewer-and-critique",
      tier: 3,
      feature: "cross-tool-handoff",
      title: "Pairwise handoff: Thumbnail Downloader -> Feed Previewer (PNG upload) -> AI Thumbnail Critique",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
          await page.getByRole("button", { name: "Sample Travel Video" }).click();
          await page.getByRole("heading", { name: "Available Thumbnails" }).waitFor({ state: "visible" });

          await page.getByRole("link", { name: /Preview in YouTube Feed/i }).click();
          await waitForRoute(page, "/tools/youtube-thumbnail-feed-previewer");

          await page.locator('input[type="file"]').setInputFiles({
            name: "feed-check.png",
            mimeType: "image/png",
            buffer: pngBuffer,
          });
          await page.locator('img[alt="Your Thumbnail Preview"]').first().waitFor({ state: "visible" });

          await page.getByRole("link", { name: /AI Thumbnail Vision Critique/i }).click();
          await waitForRoute(page, "/tools/thumbnail-critique");
          await page
            .getByRole("button", { name: /Run AI Thumbnail Vision Critique/i })
            .waitFor({ state: "visible" });
        });
      },
    },
  ];
}
