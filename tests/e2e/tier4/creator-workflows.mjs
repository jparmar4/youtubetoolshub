import {
  createTinyPngBuffer,
  createWavBuffer,
  gotoTool,
  waitForToolHydration,
  withPage,
} from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes, loadToolsRegistry } from "../lib/env.mjs";
import { API_FIXTURES, AUDIO_FIXTURES, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 4;
export const checkCount = 26;

async function waitForRoute(page, pathnameSubstring) {
  await page.waitForURL((url) => url.pathname.includes(pathnameSubstring), {
    timeout: 20_000,
  });
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await waitForToolHydration(page, 25_000);
}

const SHARED_CHANNEL_ID_MOCK = {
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
};

const SHARED_OUTLIER_MOCK = {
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
    {
      id: "LXb3EKWsInQ",
      title: "Quick Desk Short",
      url: YOUTUBE_URLS.validVideos.shorts,
      thumbnail: "",
      views: 90000,
      durationFormatted: "0:45",
      isShort: true,
      publishedAt: "2026-02-01T12:00:00Z",
    },
  ],
};

function buildGenerateHandler() {
  return async (_route, req) => {
    const body = JSON.parse(req.postData() || "{}");
    switch (body.tool) {
      case "video-ideas":
        return {
          status: 200,
          body: {
            result: JSON.stringify([
              {
                title: "The Freelancer Tax Bucket System That Saves 30%",
                concept: "Three-account cashflow system for solo creators.",
                score: 93,
                difficulty: "Easy",
                angle: "System Breakdown",
                thumbnail_concept: "Three glowing jars labeled Taxes, Pay, Buffer.",
              },
            ]),
          },
        };
      case "ab-packaging-studio":
        return {
          status: 200,
          body: {
            result: JSON.stringify([
              {
                variant: "A",
                framework: "Curiosity Gap",
                title: "Nobody Talks About This Hidden Tax Bucket",
                thumbnailTextOverlay: "30% SAVED?",
                visualDirection: "Creator pointing at glowing tax jar",
                aiImagePrompt: "Photorealistic YouTube thumbnail, intense creator with jars, 8K, no text",
                psychologyWhy: "Opens curiosity loop.",
              },
              {
                variant: "B",
                framework: "Outcome & Proof",
                title: "How 1 Bank Setup Saved Me $12,400 in Taxes",
                thumbnailTextOverlay: "+$12,400",
                visualDirection: "Before/after ledger comparison",
                aiImagePrompt: "Editorial split screen thumbnail, 8K, no text",
                psychologyWhy: "Measurable proof.",
              },
              {
                variant: "C",
                framework: "Contrarian / Warning",
                title: "Stop Keeping Your Creator Money in 1 Account",
                thumbnailTextOverlay: "STOP THIS",
                visualDirection: "Red warning stamp on single wallet",
                aiImagePrompt: "Dramatic studio thumbnail warning, 8K, no text",
                psychologyWhy: "Pattern interrupt.",
              },
            ]),
          },
        };
      case "thumbnail-prompt":
        return {
          status: 200,
          body: {
            result: JSON.stringify([
              "Hero shot photorealistic thumbnail, dramatic lighting, 8K, no text",
              "Expressive close-up reaction portrait, 8K, no text",
              "Movie-poster cinematic wide composition, 8K, no text",
              "Minimalist Apple-inspired desk shot, 8K, no text",
              "Dynamic overhead perspective, 8K, no text",
            ]),
          },
        };
      case "thumbnail-text":
        return {
          status: 200,
          body: {
            result: JSON.stringify([
              { text: "$500 VS $5,000", color_suggestion: "Emerald vs Red", trigger: "Value Comparison" },
              { text: "DON'T OVERPAY", color_suggestion: "Amber on Dark Navy", trigger: "Protective Warning" },
              { text: "10X CLEANER", color_suggestion: "Yellow on Charcoal", trigger: "Speed & Quality" },
            ]),
          },
        };
      case "channel-name":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              personalBrand: [{ name: "Alex Builds", vibe: "Approachable", score: 92, reason: "Clear" }],
              creativeCompound: [{ name: "FrameForge", vibe: "Modern", score: 95, reason: "Punchy" }],
              actionBased: [{ name: "ShipItDaily", vibe: "Energetic", score: 90, reason: "Active" }],
              abstractCool: [{ name: "Veloce", vibe: "Minimal", score: 88, reason: "Clean" }],
              descriptive: [{ name: "Desk Playbook", vibe: "Trustworthy", score: 89, reason: "Searchable" }],
            }),
          },
        };
      case "title-generator":
        return {
          status: 200,
          body: {
            result: JSON.stringify([
              {
                title: "4K DaVinci Resolve Workflow That Cuts Editing Time in Half",
                score: 94,
                method: "Authority/Proof",
                why: "Clear outcome + workflow focus.",
              },
              {
                title: "Stop Exporting 4K Wrong in DaVinci Resolve",
                score: 90,
                method: "Negative Urgency",
                why: "Loss aversion hook.",
              },
            ]),
          },
        };
      case "title-ab-tester":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              winner: "B",
              confidence: 84,
              analysis: "Title B adds measurable time savings.",
              titleA: {
                score: 76,
                ctr_prediction: "4.9%",
                impulse_rating: "Medium",
                strengths: ["Clear tool name"],
                weaknesses: ["Lower curiosity"],
              },
              titleB: {
                score: 91,
                ctr_prediction: "6.8%",
                impulse_rating: "High",
                strengths: ["Concrete outcome"],
                weaknesses: ["Slightly longer"],
              },
            }),
          },
        };
      case "description-generator":
        return {
          status: 200,
          body: {
            result:
              "Master the 4K DaVinci Resolve Workflow step by step.\n\nTIMESTAMPS\n00:00 Intro\n02:30 Timeline Settings\n\n#DaVinciResolve #VideoEditing",
          },
        };
      case "tag-generator":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              primaryTags: ["davinci resolve 4k", "davinci resolve workflow"],
              searchTags: ["how to edit 4k in davinci resolve"],
              broadTags: ["video editing", "filmmaking"],
              trendingTags: ["davinci resolve 2026"],
              longTailTags: ["fastest 4k export settings davinci resolve"],
            }),
          },
        };
      case "hashtag-generator":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              broad: [{ tag: "#VideoEditing", volume: "High", relevance: "High" }],
              niche: [{ tag: "#DaVinciResolve", volume: "Medium", relevance: "High" }],
              trending: [{ tag: "#CreatorWorkflow2026", volume: "High", relevance: "High" }],
            }),
          },
        };
      case "video-summary":
        return {
          status: 200,
          body: {
            result:
              "# Study Guide: Packaging Mastery\n\n## Module Overview\nDeliver on the click promise within the first 15 seconds.\n\n## Review Questions\n1. What confirms click intent?",
          },
        };
      case "trend-helper":
        return {
          status: 200,
          body: {
            result: JSON.stringify(
              Array.from({ length: 8 }, (_, idx) => ({
                topic: `AI Editing Breakout #${idx + 1}`,
                angle: "Practical creator workflow comparison",
                reason: "Surging creator search velocity",
              })),
            ),
          },
        };
      case "intro-script":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              hook: "One editing shortcut saves four hours every upload.",
              context: "We benchmarked 20 creator timelines side-by-side.",
              promise: "Here are the exact three steps to implement today.",
              transition: "Let's open the timeline and start with step one.",
            }),
          },
        };
      case "hook-auditor":
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              retentionScore: 68,
              dropOffRisk: "Medium",
              promiseConfirmed: false,
              promiseExplanation: "Opening greeting delays paying off the click promise.",
              fluffPhrases: [
                { phrase: "Hey guys, welcome back to the channel", reason: "Predictable filler." },
              ],
              rewrites: [
                { style: "Direct Proof Hook", hook: "One cut lifted retention from 41% to 74%.", whyItWorks: "Proof." },
                { style: "Story / Stakes Hook", hook: "Three months ago I lost half my viewers.", whyItWorks: "Stakes." },
                { style: "Pattern Interrupt Hook", hook: "Delete your channel greeting.", whyItWorks: "Interrupt." },
              ],
            }),
          },
        };
      case "shorts-series-planner": {
        const count = Number(body.episodeCount) || 5;
        return {
          status: 200,
          body: {
            result: JSON.stringify({
              seriesTitle: "30-Second Creator Turnaround",
              episodes: Array.from({ length: count }, (_, idx) => ({
                partNumber: `Part ${idx + 1}/${count}`,
                episodeTitle: `Episode #${idx + 1}`,
                openingHook: `Stop skipping step ${idx + 1} in your Shorts.`,
                coreBeats: ["Visual reveal", "Quick metric check", "Actionable fix"],
                cliffhangerBridge: `Tap Watch Series for Part ${idx + 2}.`,
              })),
            }),
          },
        };
      }
      case "calendar-generator": {
        const count = Number(body.days) || 30;
        return {
          status: 200,
          body: {
            result: JSON.stringify(
              Array.from({ length: count }, (_, idx) => ({
                day: idx + 1,
                title: `Tech Tutorial Episode #${idx + 1}`,
                type: idx % 2 === 0 ? "Tutorial" : "Short",
              })),
            ),
          },
        };
      }
      default:
        return { status: 200, body: { result: JSON.stringify([{ text: "Fallback mock" }]) } };
    }
  };
}

export function getTests(ctx) {
  const pngBuffer = createTinyPngBuffer({ width: 128, height: 72, twoTone: true, minBytes: 1500 });
  const cleanWav = createWavBuffer(AUDIO_FIXTURES.optimal);
  const clippedWav = createWavBuffer(AUDIO_FIXTURES.clipping);

  return [
    {
      id: "t4:scenario-01:viral-packaging-loop",
      tier: 4,
      feature: "creator-workflow-01",
      title: "Scenario #1 Viral Packaging Loop: Video Idea -> A/B Packaging -> Thumbnail Prompt -> AI Thumbnail -> Downloader",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Video Ideas Generator
            await gotoTool(page, ctx.baseUrl, "youtube-video-ideas-generator");
            await page.getByLabel("Your Niche (Be Specific)").fill("Personal Finance for Freelancers");
            await page.getByRole("button", { name: "Generate Strategic Ideas" }).click();
            await page.getByRole("heading", { name: /Best Strategy Matches/i }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByRole("button", { name: /Save to Video Pack/i }).first().click();

            // 2. A/B Packaging Studio (?topic=)
            await gotoTool(
              page,
              ctx.baseUrl,
              "ab-packaging-studio",
              "?topic=Personal%20Finance%20for%20Freelancers",
            );
            assertEqual(
              await page.getByLabel("Video Topic or Working Title").inputValue(),
              "Personal Finance for Freelancers",
              "A/B Studio topic prefilled",
            );
            await page.getByRole("button", { name: /Generate 3 Test & Compare Variants/i }).click();
            await page.getByText("Variant A: Curiosity Gap").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("Variant B: Outcome & Proof").waitFor({ state: "visible" });
            await page.getByText("Variant C: Contrarian / Warning").waitFor({ state: "visible" });
            await page.getByRole("button", { name: "Save Variant to Video Pack" }).first().click();

            // 3. AI Thumbnail Prompt (?topic=)
            await gotoTool(
              page,
              ctx.baseUrl,
              "youtube-ai-thumbnail-prompt",
              "?topic=Personal%20Finance%20for%20Freelancers",
            );
            const promptTopicInput = page.locator(
              'input[placeholder*="How I Made $10,000 in One Week with AI"]',
            );
            assertEqual(await promptTopicInput.inputValue(), "Personal Finance for Freelancers", "Prompt topic prefilled");
            await page.getByRole("button", { name: "Generate AI Prompts" }).click();
            await page.getByText("Prompt 5", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
            await page.locator(".studio-console-3d").getByRole("button", { name: "Copy", exact: true }).first().click();

            // 4. AI Thumbnail Generator
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");
            await page.getByLabel("Describe Your Thumbnail").fill("Creator holding glowing tax jars, 8K");
            await page.getByRole("button", { name: "Generate Thumbnails" }).click();
            await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            const [dl] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: "Download Option 1" }).click(),
            ]);
            assert(dl.suggestedFilename().length > 0, "AI thumbnail Option 1 downloaded");

            // 5. Thumbnail Downloader
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
            await page.getByLabel("YouTube Video or Shorts URL").fill(YOUTUBE_URLS.validVideos.standard);
            await page.getByRole("button", { name: "Fetch Thumbnails" }).click();
            const proxyLinks = await page.locator('a[href^="/api/download-image?url="]').count();
            assert(proxyLinks >= 4, `Expected >=4 thumbnail download links, got ${proxyLinks}`);
          },
          {
            handlers: {
              api: {
                "/api/generate": buildGenerateHandler(),
                "/api/generate-image": {
                  status: 200,
                  body: {
                    success: true,
                    demo: true,
                    images: [
                      "https://placehold.co/1280x720/1a1a2e/ffffff.png?text=Option+1",
                      "https://placehold.co/1280x720/2e1a2e/ffffff.png?text=Option+2",
                    ],
                  },
                },
                "/api/download-image": {
                  status: 200,
                  contentType: "image/png",
                  headers: { "Content-Disposition": 'attachment; filename="ai-thumb-1.png"' },
                  body: pngBuffer,
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-02:thumbnail-optimization-loop",
      tier: 4,
      feature: "creator-workflow-02",
      title: "Scenario #2 Thumbnail Optimization Loop: Downloader -> Feed Previewer -> Vision Critique -> A/B Z-Test",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Thumbnail Downloader -> Feed Previewer
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-downloader");
            await page.getByRole("button", { name: "Sample Travel Video" }).click();
            await page.getByRole("link", { name: /Preview in YouTube Feed/i }).click();
            await waitForRoute(page, "/tools/youtube-thumbnail-feed-previewer");

            // 2. Feed Previewer
            await page.locator('input[type="file"]').setInputFiles({
              name: "opt-thumb.png",
              mimeType: "image/png",
              buffer: pngBuffer,
            });
            await page.locator('img[alt="Your Thumbnail Preview"]').first().waitFor({ state: "visible" });
            await page
              .locator('input[placeholder="Enter your punchy video title..."]')
              .fill("This Title Exceeds Forty Eight Characters To Test Mobile Cutoff");
            await page.getByText(/\(Mobile Cutoff Warning\)/i).waitFor({ state: "visible" });
            await page.getByRole("button", { name: /Mobile Suggested/i }).click();
            await page.getByRole("button", { name: /Dark Mode|Light Mode/i }).click();
            await page.getByText(/Timestamp Collision Check/i).waitFor({ state: "visible" });

            // 3. Vision Critique
            await page.getByRole("link", { name: /AI Thumbnail Vision Critique/i }).click();
            await waitForRoute(page, "/tools/thumbnail-critique");
            await page.locator('input[type="file"]').setInputFiles({
              name: "critique.png",
              mimeType: "image/png",
              buffer: pngBuffer,
            });
            await page.getByRole("button", { name: "Simulate 1.5s Glance" }).click();
            await page.getByText("Glance Blur: ON").waitFor({ state: "visible", timeout: 5_000 });
            await page.getByRole("button", { name: /Run AI Thumbnail Vision Critique/i }).click();
            await page.getByText("Vision AI Audit Report").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("78/100").first().waitFor({ state: "visible" });
            await page.getByText(/Text Overload Warning \(5 words detected\)/i).waitFor({ state: "visible" });

            // 4. Thumbnail A/B Z-Test Calculator
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-ab-test-calculator");
            await page.locator('input[placeholder="24500"]').fill("100000");
            await page.locator('input[placeholder="1180"]').fill("4000");
            await page.locator('input[placeholder="24200"]').fill("100000");
            await page.locator('input[placeholder="1510"]').fill("6500");
            await page.locator(".studio-console-3d").getByText("Statistically Significant Winner", { exact: true }).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "+ Add Variant C" }).click();
            await page.getByRole("button", { name: "3 Variants Active" }).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "Copy Report" }).click();
            await page.getByText("Copied Verdict!").waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/download-image": { status: 200, contentType: "image/png", body: pngBuffer },
                "/api/thumbnail-critique": {
                  status: 200,
                  body: {
                    critique: {
                      overallScore: 78,
                      mobileReadability: 74,
                      detectedTextWords: 5,
                      redundancyAlert: false,
                      redundancyExplanation: "Clean contrast.",
                      whatWorks: ["Strong silhouette at 168px."],
                      highImpactFixes: ["Trim overlay text to 2-3 words."],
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
      id: "t4:scenario-03:banner-channel-identity",
      tier: 4,
      feature: "creator-workflow-03",
      title: "Scenario #3 Banner & Channel Identity: Channel Name -> Banner & Logo Canvas -> Subscribe Link + QR",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Channel Name Generator
            await gotoTool(page, ctx.baseUrl, "youtube-channel-name-generator");
            await page.getByLabel("Your Niche / Content Topic").fill("Minimalist desk setups");
            await page.getByLabel("Brand Personality").selectOption("tech");
            await page.getByRole("button", { name: "Generate Brand Names" }).click();
            await page.getByText("FrameForge").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("button", { name: "Copy Portfolio" }).click();

            // 2. Banner & Logo Maker (2560x1440 Canvas)
            await gotoTool(page, ctx.baseUrl, "youtube-banner-logo-maker");
            const canvas = page.locator('canvas[aria-label="YouTube banner preview"]');
            await canvas.waitFor({ state: "visible" });
            const initialDataUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
            await page.getByLabel("Channel name").fill("FrameForge");
            await page.getByLabel("Tagline").fill("Weekly desk setups");
            await page.getByLabel("Layout style").selectOption("stripes");
            const updatedDataUrl = await canvas.evaluate((el) => el.toDataURL("image/png"));
            assert(updatedDataUrl !== initialDataUrl, "Canvas re-rendered on identity inputs");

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

            // 3. Subscribe Link Generator + QR
            await gotoTool(page, ctx.baseUrl, "youtube-subscribe-link-generator");
            await page.locator("#subscribe-channel-input").fill("https://youtube.com/@FrameForge/videos");
            assertEqual(
              await page.getByLabel("Direct auto-subscribe link").inputValue(),
              "https://www.youtube.com/@FrameForge?sub_confirmation=1",
              "Canonicalized subscribe link",
            );
            const [qrDl] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: "Download QR Code Image" }).click(),
            ]);
            assertEqual(qrDl.suggestedFilename(), "youtube-subscribe-qr.png", "QR PNG filename");
          },
          {
            handlers: {
              api: { "/api/generate": buildGenerateHandler() },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-04:full-video-seo-launch-pack",
      tier: 4,
      feature: "creator-workflow-04",
      title: "Scenario #4 Full Video SEO Launch Pack: Titles -> Title A/B -> Description -> Tags -> Hashtags -> Timestamps -> Brief .md",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Title Generator
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.getByLabel("Video Topic (Be Specific)").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Professional Titles" }).click();
            await page.getByRole("button", { name: "Save All to Pack" }).waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("button", { name: "Save All to Pack" }).click();

            // 2. Title A/B Tester
            await gotoTool(page, ctx.baseUrl, "youtube-title-ab-tester");
            await page.getByLabel("Title Option A").fill("DaVinci Resolve 4K Tutorial");
            await page.getByLabel("Title Option B").fill("4K DaVinci Resolve Workflow That Cuts Editing Time in Half");
            await page.getByRole("button", { name: "Run 1,000-Impression Simulation" }).click();
            await page.getByText(/AI CONFIDENCE:\s*84%/i).waitFor({ state: "visible", timeout: 10_000 });

            // 3. Description Generator (?topic=)
            await gotoTool(
              page,
              ctx.baseUrl,
              "youtube-description-generator",
              "?topic=4K%20DaVinci%20Resolve%20Workflow",
            );
            assertEqual(
              await page.getByLabel("Video Topic / Summary").inputValue(),
              "4K DaVinci Resolve Workflow",
              "Description topic prefilled",
            );
            await page.getByRole("button", { name: "Generate Description" }).click();
            await page.getByRole("button", { name: "Edit" }).waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("button", { name: "Edit" }).click();
            await page.getByRole("button", { name: "Preview" }).click();
            await page.getByRole("button", { name: /Save to Video Pack/i }).click();

            // 4. Tag Generator (?topic=)
            await gotoTool(
              page,
              ctx.baseUrl,
              "youtube-tag-generator",
              "?topic=4K%20DaVinci%20Resolve%20Workflow",
            );
            await page.getByRole("button", { name: "Generate Tags" }).click();
            await page.getByRole("heading", { name: "Primary Tags (Use First)" }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByRole("button", { name: /Save to Video Pack/i }).click();

            // 5. Hashtag Generator
            await gotoTool(page, ctx.baseUrl, "youtube-hashtag-generator");
            await page.getByLabel("Video Topic").fill("4K DaVinci Resolve Workflow");
            await page.getByRole("button", { name: "Generate Hashtag Strategy" }).click();
            await page.getByText("#DaVinciResolve").waitFor({ state: "visible", timeout: 10_000 });

            // 6. Timestamp Generator -> VideoPackDrawer .md export
            await gotoTool(page, ctx.baseUrl, "youtube-timestamp-generator");
            await page.getByRole("button", { name: "Generate Timestamps" }).click();
            await page.getByRole("button", { name: /Save to Video Pack/i }).click();

            await page.locator('button[aria-label^="Open Active Video Pack"]').first().click();
            const drawer = page.locator('div[role="dialog"][aria-label="Active Video Pack"]');
            await drawer.waitFor({ state: "visible" });
            assert((await drawer.locator("#vp-title").inputValue()).length > 0, "Pack has title");
            assert((await drawer.locator("#vp-desc").inputValue()).length > 0, "Pack has description");
            assertIncludes(await drawer.locator("#vp-chapters").inputValue(), "00:00", "Pack has chapters");

            const [mdDl] = await Promise.all([
              page.waitForEvent("download"),
              drawer.getByRole("button", { name: /Export Complete Video Brief \(\.md\)/i }).click(),
            ]);
            assert(mdDl.suggestedFilename().endsWith(".md"), "Exported complete launch pack .md");
          },
          {
            handlers: { api: { "/api/generate": buildGenerateHandler() } },
          },
        );
      },
    },
    {
      id: "t4:scenario-05:competitor-reverse-engineering",
      tier: 4,
      feature: "creator-workflow-05",
      title: "Scenario #5 Competitor Reverse-Engineering: Tag Extractor -> Transcript Downloader -> Video Summary -> /watch X-Ray",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Tag Extractor + CSV
            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            await page.getByLabel("YouTube Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            await page.getByRole("button", { name: "Extract Tags" }).click();
            await page.getByText(/Extracted Tags \(3\)/i).waitFor({ state: "visible", timeout: 10_000 });
            const [tagCsv] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /^CSV$/i }).click(),
            ]);
            assert(tagCsv.suggestedFilename().endsWith(".csv"), "Tag Extractor CSV download");

            // 2. Transcript Downloader (?v=) + CSV + Bridge to Summary
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader", "?v=dQw4w9WgXcQ");
            await page.getByRole("heading", { name: /Spoken Keyword Frequency/i }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            const [txCsv] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /^CSV$/i }).click(),
            ]);
            assert(txCsv.suggestedFilename().endsWith(".csv"), "Transcript CSV download");

            await page.getByRole("link", { name: /Summarize With AI/i }).click();
            await waitForRoute(page, "/tools/youtube-video-summary-generator");

            // 3. Video Summary (Study Guide)
            await page.getByRole("button", { name: /Study Guide/i }).click();
            await page.getByRole("button", { name: "Generate AI Video Summary" }).click();
            await page.locator(".studio-console-3d div.whitespace-pre-wrap").getByText(/Module Overview/i).waitFor({ state: "visible", timeout: 10_000 });

            // 4. /watch X-Ray 4 tabs + PNG card
            await page.goto(`${ctx.baseUrl}/watch?v=dQw4w9WgXcQ`, {
              waitUntil: "load",
              timeout: 45_000,
            });
            await waitForToolHydration(page, 25_000);
            await page.locator("h1").filter({ hasText: "Packaging Mastery" }).waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("button", { name: /Comment Question Miner/i }).click();
            await page.getByText("Which microphone did you use?").waitFor({ state: "visible" });
            await page.getByRole("button", { name: /Backend Tags/i }).click();
            await page.getByText("youtube packaging").waitFor({ state: "visible" });
            await page.getByRole("button", { name: /Live Transcript & Keywords/i }).click();
            await page.getByText("Packaging determines click-through.").waitFor({ state: "visible" });

            const [xrayPng] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /Download X-Ray Report Card \(PNG\)/i }).click(),
            ]);
            assertEqual(xrayPng.suggestedFilename(), "video-xray-dQw4w9WgXcQ.png", "X-Ray PNG export");
          },
          {
            handlers: {
              api: {
                "/api/extract-tags": {
                  status: 200,
                  body: {
                    success: true,
                    tags: ["youtube packaging", "ctr tips", "retention"],
                    videoTitle: "Packaging Mastery",
                    videoInfo: { videoTitle: "Packaging Mastery", channelTitle: "Creator Lab", publishedAt: null },
                  },
                },
                "/api/transcript": {
                  status: 200,
                  body: {
                    success: true,
                    hasCaptions: true,
                    videoId: "dQw4w9WgXcQ",
                    title: "Packaging Mastery",
                    channel: "Creator Lab",
                    duration: "08:00",
                    durationSeconds: 480,
                    source: "youtube-captions",
                    languageCode: "en",
                    languageName: "English",
                    isAutoGenerated: false,
                    lines: [
                      { start: "00:00", seconds: 0, duration: 5, text: "Packaging determines click-through." },
                      { start: "00:05", seconds: 5, duration: 5, text: "Retention determines watch time." },
                    ],
                  },
                },
                "/api/generate": buildGenerateHandler(),
                "/api/video-xray": {
                  status: 200,
                  body: {
                    success: true,
                    videoId: "dQw4w9WgXcQ",
                    source: "youtube-api",
                    video: {
                      title: "Packaging Mastery",
                      channelTitle: "Creator Lab",
                      channelId: "UC123",
                      publishedAt: "2026-01-01T00:00:00Z",
                      daysSincePublished: 30,
                      durationSeconds: 480,
                      durationFormatted: "08:00",
                      views: 150000,
                      likes: 7500,
                      commentsCount: 240,
                      viewsPerDay: 5000,
                      likeRatePct: 5.0,
                      engagementRatePct: 5.16,
                      tags: ["youtube packaging", "ctr tips"],
                      tagCharsUsed: 27,
                      descriptionLength: 300,
                      descriptionLinkCount: 2,
                      chapters: [{ start: "00:00", seconds: 0, text: "Intro" }],
                      hasZeroStartChapter: true,
                    },
                    packaging: {
                      score: 88,
                      titleLength: 17,
                      titleStatus: "optimal",
                      mobilePreview: "Packaging Mastery",
                      checks: [{ id: "t", label: "Title Length", passed: true, detail: "Good.", points: 20 }],
                    },
                    revenueBand: { globalMin: 225, globalMax: 600, tier1Min: 750, tier1Max: 1800 },
                    comments: {
                      status: "ok",
                      scannedCount: 30,
                      questions: [{ text: "Which microphone did you use?", author: "@fan", likes: 12, intent: "Tool / Setup" }],
                      topThemes: [{ topic: "microphone", count: 3 }],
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
      id: "t4:scenario-06:retention-first-intro-pipeline",
      tier: 4,
      feature: "creator-workflow-06",
      title: "Scenario #6 Retention-First Intro Pipeline: Trend Helper -> Intro Script -> Hook Auditor",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Trend Helper
            await gotoTool(page, ctx.baseUrl, "youtube-trend-helper");
            await page.getByLabel("Select Region").selectOption("us");
            await page.getByLabel("Your Niche").fill("AI video editing");
            await page.getByRole("button", { name: "Get Trending Ideas" }).click();
            await page.getByText("AI Editing Breakout #8").waitFor({ state: "visible", timeout: 10_000 });

            // 2. Intro Script Generator
            await gotoTool(page, ctx.baseUrl, "youtube-intro-script-generator");
            await page.getByLabel("Video Topic").fill("AI Editing Breakout #1");
            await page.getByLabel("Personality").selectOption("serious");
            await page.getByLabel("Intro Length").selectOption("20-30 seconds");
            await page.getByLabel("Structure").selectOption("Controversial");
            await page.getByRole("button", { name: "Generate Intro Script" }).click();
            await page.getByText(/The Hook \(0-3s\)/i).waitFor({ state: "visible", timeout: 10_000 });
            await page.locator(".studio-console-3d").getByText(/Transition \(15s\+\)/i).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "Copy Full Script" }).click();

            // 3. Hook Auditor
            await gotoTool(page, ctx.baseUrl, "hook-auditor");
            await page.getByRole("button", { name: "Fluffy Generic Intro" }).click();
            await page.getByRole("button", { name: "Audit Hook & Generate Rewrites" }).click();
            await page.getByText("30s Retention Score").waitFor({ state: "visible", timeout: 10_000 });
            assert((await page.locator("mark").count()) >= 1, "Fluff <mark> highlights visible");
            assertEqual(await page.getByRole("button", { name: /Copy Hook/i }).count(), 3, "3 rewrite cards");
          },
          {
            handlers: {
              api: {
                "/api/trending": {
                  status: 200,
                  body: {
                    success: true,
                    demo: false,
                    videos: [{ id: "t1", title: "AI Editing Trends 2026", channel: "EditLab", views: "500000" }],
                  },
                },
                "/api/generate": buildGenerateHandler(),
              },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-07:shorts-growth-sprint",
      tier: 4,
      feature: "creator-workflow-07",
      title: "Scenario #7 Shorts Growth Sprint: Niche Finder Quiz -> Shorts Series Planner (5-part) -> Shorts Script Planner (60s)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Niche Finder Quiz
            await gotoTool(page, ctx.baseUrl, "youtube-niche-finder-quiz");
            await page.getByRole("button", { name: "Entertain people" }).click();
            await page.getByRole("button", { name: "Make visuals" }).click();
            await page.getByLabel("Preferred format").selectOption("shorts");
            await page.getByRole("button", { name: "Find Niche Ideas" }).click();
            await page.getByText("Option 3", { exact: true }).waitFor({ state: "visible" });

            // 2. Shorts Series Planner (5 Parts)
            await gotoTool(page, ctx.baseUrl, "shorts-series-planner");
            assertEqual(
              await page.getByRole("button", { name: "5 Parts" }).getAttribute("aria-pressed"),
              "true",
              "5 Parts selected",
            );
            await page.getByLabel("Series Topic / Core Promise").fill("30-second lighting tricks");
            await page.getByRole("button", { name: "Generate 5-Episode Shorts Series" }).click();
            await page.locator(".studio-console-3d article").first().waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(await page.locator(".studio-console-3d article").count(), 5, "5 sequential episode cards");

            // 3. Shorts Script Planner (60s energetic)
            await gotoTool(page, ctx.baseUrl, "youtube-shorts-script-planner");
            await page.getByLabel("Shorts topic").fill("3 lighting mistakes");
            await page.getByLabel("Tone").selectOption("energetic");
            await page.getByLabel("Duration").selectOption("60");
            await page.getByRole("button", { name: "Build Shot Plan" }).click();
            assertIncludes(await page.locator("pre").first().innerText(), "0:54-1:00 CTA:", "60s CTA timestamp");
          },
          {
            handlers: { api: { "/api/generate": buildGenerateHandler() } },
          },
        );
      },
    },
    {
      id: "t4:scenario-08:channel-audit-growth-roadmap",
      tier: 4,
      feature: "creator-workflow-08",
      title: "Scenario #8 Channel Audit & Growth Roadmap: Channel Audit (55/100) -> Content Calendar (30d CSV) -> Milestone Countdown",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Channel Audit
            await gotoTool(page, ctx.baseUrl, "youtube-channel-audit");
            await page.getByPlaceholder("@yourchannel").fill("@CreatorLab");
            const boxes = page.locator('input[type="checkbox"]');
            await boxes.nth(0).check();
            await boxes.nth(1).check();
            await boxes.nth(2).check();
            await page.getByRole("button", { name: "Review Checklist" }).click();
            await page.getByText("55/100").waitFor({ state: "visible" });
            await page.getByRole("heading", { name: "Next improvements" }).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "Share" }).click();
            await page.getByRole("dialog").waitFor({ state: "visible" });

            // 2. Content Calendar (30 days + CSV)
            await gotoTool(page, ctx.baseUrl, "youtube-content-calendar-generator");
            await page.getByLabel("Channel Niche").fill("Tech Tutorials");
            await page.getByRole("button", { name: "Generate Calendar" }).click();
            await page.locator(".studio-console-3d").getByRole("heading", { name: "Content Calendar" }).waitFor({ state: "visible", timeout: 10_000 });
            assertEqual(await page.locator(".studio-console-3d tbody tr").count(), 30, "30 calendar rows");
            const [calCsv] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: "Download as CSV" }).click(),
            ]);
            assertEqual(calCsv.suggestedFilename(), "content-calendar.csv", "Calendar CSV download");

            // 3. Milestone Countdown
            await gotoTool(page, ctx.baseUrl, "youtube-milestone-countdown-calculator");
            await page.getByLabel("Current Channel Subscribers").fill("8.5k");
            await page.getByLabel("Past 30-Day Subscriber Growth").fill("1.5k");
            await page.getByText(/1,500 subs to go \(30 days\)/i).waitFor({ state: "visible" });
          },
          {
            handlers: { api: { "/api/generate": buildGenerateHandler() } },
          },
        );
      },
    },
    {
      id: "t4:scenario-09:outlier-to-brand-deal",
      tier: 4,
      feature: "creator-workflow-09",
      title: "Scenario #9 Outlier to Brand Deal: Outlier Scanner -> Outlier Calc -> Sponsorship Media Kit -> Partnership Boost",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            // 1. Channel Outlier Scanner
            await gotoTool(page, ctx.baseUrl, "channel-outlier-scanner", "?handle=%40mkbhd");
            await page.getByText("1,500,000 views").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByRole("button", { name: "Save Angle" }).first().click();

            // 2. Outlier Calculator
            await gotoTool(page, ctx.baseUrl, "youtube-outlier-calculator");
            await page.locator("#outlier-views").fill("180k");
            await page.locator("#outlier-median").fill("18k");
            await page.locator("#outlier-days").fill("10");
            await page.getByText("10.00x").waitFor({ state: "visible" });
            await page.getByText(/\+900% Lift/i).waitFor({ state: "visible" });

            // 3. Sponsorship Calculator
            await gotoTool(page, ctx.baseUrl, "youtube-sponsorship-calculator");
            await page.getByRole("button", { name: "50k", exact: true }).click();
            await page.getByRole("button", { name: /Full Dedicated Video/i }).click();
            await page.getByLabel(/Paid Ad Usage Rights/i).check();
            await page.getByPlaceholder("@YourChannel").fill("@StudioTester");
            await page.getByText("@StudioTester").first().waitFor({ state: "visible" });

            // 4. Creator Partnership Boost Calculator
            await gotoTool(page, ctx.baseUrl, "creator-partnership-boost-calculator");
            await page.getByRole("button", { name: "100K", exact: true }).click();
            await page.getByRole("button", { name: /Full Dedicated Video/i }).click();
            await page.getByRole("button", { name: /90 Days \(\+75%\)/i }).click();
            assertIncludes(await page.locator("pre").first().innerText(), "90-day", "90-day clause applied");
            await page.getByRole("button", { name: "Save Quote to Pack" }).click();
          },
          {
            handlers: {
              api: { "/api/channel-outlier-scanner": { status: 200, body: SHARED_OUTLIER_MOCK } },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-10:channel-identity-live-verification",
      tier: 4,
      feature: "creator-workflow-10",
      title: "Scenario #10 Channel Identity Verification: Channel ID Finder -> Sub Count Checker -> Subscribe Link Generator",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-channel-id-finder");
            await page.getByRole("button", { name: /@mkbhd/i }).click();
            await page.getByText("UCBJycsmduvYEL83R_U4JriQ").first().waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Check Live Sub Benchmarks/i }).click();
            await waitForRoute(page, "/tools/youtube-subscriber-count-checker");
            await page.getByLabel("Channel URL, handle, or video URL").fill("@mkbhd");
            await page.getByRole("button", { name: "Check Count" }).click();
            await page.getByText("19.5M").waitFor({ state: "visible", timeout: 10_000 });
            await page.getByText("1.7K").waitFor({ state: "visible" });
            await page.getByText("4.5B").waitFor({ state: "visible" });

            await gotoTool(page, ctx.baseUrl, "youtube-subscribe-link-generator");
            await page.locator("#subscribe-channel-input").fill("UCBJycsmduvYEL83R_U4JriQ");
            assertEqual(
              await page.getByLabel("Direct auto-subscribe link").inputValue(),
              "https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ?sub_confirmation=1",
              "UC channel ID canonicalized",
            );
          },
          {
            handlers: {
              api: { "/api/channel-id": { status: 200, body: SHARED_CHANNEL_ID_MOCK } },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-11:global-monetization-comparison",
      tier: 4,
      feature: "creator-workflow-11",
      title: "Scenario #11 Global Monetization: /us -> /usa ($8.50 RPM) vs /india (noindex INR) vs AdSense Fee W-8BEN",
      checkCount: 1,
      async run() {
        const redir = await apiRequest(ctx.baseUrl, "/tools/youtube-earnings-calculator/us", {
          redirect: "manual",
        });
        assert([301, 302, 307, 308].includes(redir.status), "/us redirects cleanly");

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/usa`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          assertEqual(await page.getByLabel("Est. RPM ($ USD Base)").inputValue(), "8.5", "US $8.50 RPM");
          await page.getByLabel("Monthly Views").fill("200k");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,700", { exact: false }).first().waitFor({ state: "visible" });

          await page.evaluate(() => window.localStorage.removeItem("yt_preferred_currency"));
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/india`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const robots = await page.locator('meta[name="robots"]').getAttribute("content");
          assertIncludes((robots || "").toLowerCase(), "noindex", "/india noindex");
          await page.getByText(/₹/, { exact: false }).first().waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-adsense-fee-calculator");
          await page.locator(".studio-console-3d select").first().selectOption("singapore");
          await page.getByPlaceholder("45").fill("0");
          assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0, "0% US viewers hides W-8BEN");
          await page.getByPlaceholder("45").fill("45");
          await page.getByText("-$405", { exact: true }).waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-12:creator-business-tax-optimization",
      tier: 4,
      feature: "creator-workflow-12",
      title: "Scenario #12 Creator Business & Tax: Tax Deductions -> LLC vs S-Corp (CA vs TX) -> State Tax Pages",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          // 1. Tax Deduction Calculator
          await gotoTool(page, ctx.baseUrl, "youtube-tax-deduction-calculator");
          await page.getByLabel(/Gross Annual Creator Revenue/i).fill("85000");
          await page.getByLabel("Cameras & Audio Gear").fill("4500");
          await page.getByLabel("Software & Subscriptions").fill("1200");
          await page.locator(".studio-console-3d").getByText("Illustrative Tax Reduction", { exact: true }).waitFor({ state: "visible" });

          // 2. LLC vs S-Corp (CA vs TX $800 difference)
          await gotoTool(page, ctx.baseUrl, "youtube-llc-vs-s-corp-tax-savings-calculator");
          await page.getByPlaceholder("e.g. 120000").fill("120000");
          const stateSelect = page.locator(".studio-console-3d select").first();
          await stateSelect.selectOption("CA");
          const caSaved = Number((await page.getByText(/\/yr Saved/i).innerText()).replace(/[^0-9]/g, ""));
          await stateSelect.selectOption("TX");
          const txSaved = Number((await page.getByText(/\/yr Saved/i).innerText()).replace(/[^0-9]/g, ""));
          assertEqual(txSaved - caSaved, 800, "TX saves $800 CA franchise tax");

          // 3. State Creator Tax California vs Texas
          const caRes = await page.goto(`${ctx.baseUrl}/tools/creator-tax-calculator/california`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          assertEqual(caRes?.status(), 200, "California state tax page returned 200");
          await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
          await waitForToolHydration(page, 25_000);
          await page.getByRole("button", { name: "$250K" }).click();
          await page.getByRole("tab", { name: /CA Gear & Studio Write-Offs/i }).click();
          await page.getByRole("tab", { name: /CA Custom S-Corp Modeler/i }).click();

          const txRes = await page.goto(`${ctx.baseUrl}/tools/creator-tax-calculator/texas`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          assertEqual(txRes?.status(), 200, "Texas state tax page returned 200");
          await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
          await waitForToolHydration(page, 25_000);
          await page.locator(".studio-console-3d").getByText("0% state income tax", { exact: true }).waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-13:channel-exit-valuation-due-diligence",
      tier: 4,
      feature: "creator-workflow-13",
      title: "Scenario #13 Channel Exit & Valuation: Earnings ($4k/mo) -> Channel Valuation (?monthlyNet=4000) -> Engagement Rate",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator");
          await page.getByLabel("Monthly Views").fill("500k");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("8");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$4,000", { exact: false }).first().waitFor({ state: "visible" });

          await page.getByRole("link", { name: /Value Your Channel Asset/i }).click();
          await waitForRoute(page, "/tools/youtube-channel-valuation-calculator");
          assertEqual(await page.getByLabel(/Monthly AdSense Net/i).inputValue(), "4000", "Prefilled monthlyNet=4000");

          const selects = page.locator(".studio-console-3d select");
          await selects.nth(1).selectOption("declining");
          await selects.nth(2).selectOption("personal");
          await page.getByText("18.8x Monthly", { exact: false }).first().waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-engagement-rate-calculator");
          await page.getByLabel("Total Views").fill("50000");
          await page.getByLabel("Total Likes").fill("2400");
          await page.getByLabel("Total Comments").fill("180");
          await page.getByLabel("Total Shares").fill("95");
          await page.getByRole("button", { name: "Calculate Engagement" }).click();
          await page.getByText("5.35%").waitFor({ state: "visible" });
          await page.getByText("Good", { exact: true }).waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-14:monetization-mix-strategy",
      tier: 4,
      feature: "creator-workflow-14",
      title: "Scenario #14 Monetization Mix Strategy: Watch Hours (LOW RISK) -> Shorts vs Long-Form (Finance) -> Shorts Music Split",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");
          await page.getByRole("button", { name: "Set 50% Milestone Preset" }).click();
          await page.getByLabel("Current Public Watch Hours").fill("3800");
          await page.getByLabel("Weekly Upload Frequency").fill("3");
          await page.getByText(/LOW RISK/i).first().waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-shorts-vs-long-form-calculator");
          await page.getByPlaceholder("e.g. 50000 or 50k").fill("50k");
          await page.getByPlaceholder("e.g. 80000 or 80k").fill("80k");
          await page.locator(".studio-console-3d select").first().selectOption("finance");
          await page.locator(".studio-console-3d").getByText("$625", { exact: true }).waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-shorts-music-royalty-split-calculator");
          await page.getByPlaceholder("e.g. 10000000 or 10M").fill("2m");
          await page.getByPlaceholder("e.g. 0.08").fill("0.06");
          await page.getByPlaceholder("30").fill("0");
          await page.getByPlaceholder("50").fill("100");
          await page.getByText("$120", { exact: true }).first().waitFor({ state: "visible" });
          await page.getByText("-$60", { exact: true }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-15:fan-funding-platform-switch",
      tier: 4,
      feature: "creator-workflow-15",
      title: "Scenario #15 Fan Funding Switch: Patreon vs YouTube vs Fourthwall (0 merch + $0.50 crossover) -> Subscribe Link",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(
            page,
            ctx.baseUrl,
            "patreon-vs-youtube-memberships-vs-fourthwall-fee-calculator",
          );
          await page.getByPlaceholder("e.g. 500").fill("500");
          await page.getByPlaceholder("e.g. 10.00").fill("10.00");
          await page.getByPlaceholder("e.g. 1500").fill("0");
          await page.getByText("30.0%").waitFor({ state: "visible" });
          await page.getByText("-$1,500/mo").waitFor({ state: "visible" });

          await page.getByPlaceholder("e.g. 10.00").fill("0.50");
          await page.getByText(/Saved with YouTube Memberships/i).waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-subscribe-link-generator");
          await page.locator("#subscribe-channel-input").fill("@CreatorLab");
          assertEqual(
            await page.getByLabel("Direct auto-subscribe link").inputValue(),
            "https://www.youtube.com/@CreatorLab?sub_confirmation=1",
            "Subscribe CTA URL",
          );
          assertIncludes(
            await page.getByLabel("Markdown subscribe link").inputValue(),
            "@CreatorLab?sub_confirmation=1",
            "Markdown subscribe snippet",
          );
        });
      },
    },
    {
      id: "t4:scenario-16:paid-promotion-acquisition-funnel",
      tier: 4,
      feature: "creator-workflow-16",
      title: "Scenario #16 Paid Promotion Funnel: Ads Cost (Shorts Tier-3 42%) -> Watch Hours -> Earnings (?views=50000&rpm=6.5)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-ads-cost-calculator");
          await page.getByRole("button", { name: /Finance & SaaS/i }).click();
          assertEqual(await page.getByPlaceholder("1000 or 1k").inputValue(), "1500", "Finance preset");
          await page.getByRole("button", { name: "Calculate Budget for Target Views" }).click();
          await page.getByPlaceholder("35000 or 35k").fill("50k");
          const selects = page.locator(".studio-console-3d select");
          await selects.nth(0).selectOption("tier3");
          await selects.nth(1).selectOption("shorts");
          await page.getByText("42%", { exact: false }).first().waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-watch-hours-calculator");
          await page.getByText(/38% Overall Eligibility Complete/i).waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-earnings-calculator", "?views=50000&rpm=6.5");
          await page.getByText("$325", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-17:audio-mastering-compliance",
      tier: 4,
      feature: "creator-workflow-17",
      title: "Scenario #17 Audio Mastering & Compliance: Loudness Checker (optimal vs clipping WAV) -> Download Options Guide",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-loudness-checker");
          await page.getByRole("button", { name: /Test Sample Voiceover/i }).click();
          await page.getByText("Approx. Integrated").waitFor({ state: "visible", timeout: 10_000 });

          await page.locator('input[type="file"]').setInputFiles({
            name: "clean.wav",
            mimeType: "audio/wav",
            buffer: cleanWav,
          });
          await page.getByText("clean.wav").waitFor({ state: "visible", timeout: 10_000 });
          const canvasData = await page
            .locator('canvas[aria-label="Audio waveform preview highlighting clipped peaks in red"]')
            .evaluate((c) => c.toDataURL("image/png"));
          assert(canvasData.length > 1000, "Waveform canvas non-blank");

          await page.locator('input[type="file"]').setInputFiles({
            name: "clip.wav",
            mimeType: "audio/wav",
            buffer: clippedWav,
          });
          await page.getByText("clip.wav").waitFor({ state: "visible", timeout: 10_000 });
          const body = await page.locator("body").innerText();
          assert(!/Clipped Samples\s+0\b/i.test(body), "Clipping WAV detected >0 clipped samples");
          await page
            .getByText(/Exact Gain Settings for Premiere Pro, DaVinci Resolve & CapCut/i)
            .waitFor({ state: "visible" });
          await page.locator('a[href*="/tools/hook-auditor"]').first().waitFor({ state: "visible" });

          await gotoTool(page, ctx.baseUrl, "youtube-video-download-options");
          assertEqual(await page.locator('input[type="text"], input[type="url"]').count(), 0, "Zero ripper inputs");
          for (const intent of [/My own upload/i, /Offline viewing/i, /Reuse a video/i, /Share or embed/i]) {
            await page.getByRole("button", { name: intent }).click();
            await page.getByRole("button", { name: "Show Official Option" }).click();
            assertEqual(await page.locator(".studio-console-3d ol li").count(), 4, "4 official steps rendered");
          }
        });
      },
    },
    {
      id: "t4:scenario-18:viewer-engagement-embed-dist",
      tier: 4,
      feature: "creator-workflow-18",
      title: "Scenario #18 Engagement & Embed Distribution: Comment Picker -> Embed Code Generator -> /embed/ widget",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            await page.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            await page.getByRole("button", { name: "Load Comments" }).click();
            await page.getByText(/Loaded\s+4\s+public top-level comments/i).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByLabel("Filter Duplicates").check();
            await page.getByText(/3\s+qualified entries/i).waitFor({ state: "visible" });
            await page.getByLabel("Filter comments containing text").fill("#giveaway");
            await page.getByText(/2\s+qualified entries/i).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "Pick a Winner" }).click();
            await page.getByText(/We have a Winner!/i).waitFor({ state: "visible" });

            await gotoTool(page, ctx.baseUrl, "youtube-embed-code-generator");
            await page.getByLabel(/Start Time/i).fill("30");
            await page.getByLabel(/End Time/i).fill("90");
            await page.getByLabel(/Start Video Muted/i).check();
            await page.getByRole("button", { name: "React JSX" }).click();
            const jsx = await page.locator("pre").first().innerText();
            assertIncludes(jsx, "youtube-nocookie.com", "Privacy-enhanced domain");
            assertIncludes(jsx, "start=30", "Start param");
            assertIncludes(jsx, "className=", "JSX syntax");

            await page.goto(`${ctx.baseUrl}/embed/tools/youtube-embed-code-generator`, {
              waitUntil: "load",
              timeout: 45_000,
            });
            await waitForToolHydration(page, 25_000);
            const ads = await page.locator("[data-ad-slot-container]").count();
            assertEqual(ads, 0, "Zero ads on embed route");
          },
          {
            handlers: {
              api: {
                "/api/comment-picker": {
                  status: 200,
                  body: {
                    videoId: "dQw4w9WgXcQ",
                    count: 4,
                    hasMore: false,
                    comments: [
                      { id: "1", text: "Entry #giveaway", authorDisplayName: "Alice", authorProfileImageUrl: "", authorChannelUrl: "https://youtube.com/@a", publishedAt: "2026-01-01", likeCount: 2 },
                      { id: "2", text: "Dup #giveaway", authorDisplayName: "Alice", authorProfileImageUrl: "", authorChannelUrl: "https://youtube.com/@a", publishedAt: "2026-01-01", likeCount: 1 },
                      { id: "3", text: "Win #giveaway", authorDisplayName: "Bob", authorProfileImageUrl: "", authorChannelUrl: "https://youtube.com/@b", publishedAt: "2026-01-01", likeCount: 3 },
                      { id: "4", text: "Nice", authorDisplayName: "Charlie", authorProfileImageUrl: "", authorChannelUrl: "https://youtube.com/@c", publishedAt: "2026-01-01", likeCount: 1 },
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
      id: "t4:scenario-19:course-binge-playlist-planning",
      tier: 4,
      feature: "creator-workflow-19",
      title: "Scenario #19 Course/Binge Playlist Planning: Playlist Length (1.25x..2.00x) -> Timestamps (5m) -> Transcript (SRT/CSV)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-playlist-length-calculator");
            await page.getByRole("button", { name: /Net Ninja React/i }).click();
            await page.getByText("Full React Tutorial").waitFor({ state: "visible", timeout: 10_000 });
            assert((await page.getByText(/^Save /i).count()) >= 4, "All 4 speed savings badges rendered");

            await gotoTool(page, ctx.baseUrl, "youtube-timestamp-generator");
            await page.getByLabel("Default interval (minutes)").fill("5");
            await page.getByRole("button", { name: "Generate Timestamps" }).click();
            const chapters = await page.locator("pre").first().innerText();
            assertIncludes(chapters, "00:00", "Starts 00:00");
            assertIncludes(chapters, "05:00", "5-min step");
            await page.getByRole("button", { name: /Save to Video Pack/i }).click();

            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader");
            await page.getByRole("button", { name: /Load Sample Video/i }).click();
            await page.getByRole("button", { name: "SRT Format" }).click();
            assertIncludes(await page.locator("pre").first().innerText(), "-->", "SRT timestamps");
            const [csvDl] = await Promise.all([
              page.waitForEvent("download"),
              page.getByRole("button", { name: /^CSV$/i }).click(),
            ]);
            assert(csvDl.suggestedFilename().endsWith(".csv"), "Transcript CSV download");
          },
          {
            handlers: {
              api: {
                "/api/playlist-length": {
                  status: 200,
                  body: {
                    playlistInfo: { title: "Full React Tutorial", channelTitle: "Net Ninja", thumbnail: "" },
                    videoCount: 24,
                    totalSeconds: 14400,
                    averageSeconds: 600,
                  },
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-20:credential-free-degradation-tour",
      tier: 4,
      feature: "creator-workflow-20",
      title: "Scenario #20 Unstubbed Credential-Free Tour: 7 API-backed tools degrade gracefully with zero HTTP 500 or env leaks",
      checkCount: 1,
      async run() {
        const observed500s = [];
        let stepIp = "10.40.20.1";

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            page.on("response", (res) => {
              if (res.url().startsWith(ctx.baseUrl) && res.status() === 500) {
                observed500s.push(`${res.status()} ${res.url()}`);
              }
            });

            const apiTimeoutMs = ctx.mode === "dev" ? 45_000 : 30_000;

            // 1. AI Title Generator (unstubbed /api/generate)
            stepIp = "10.40.20.1";
            await gotoTool(page, ctx.baseUrl, "youtube-title-generator");
            await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
            await waitForToolHydration(page, 25_000);
            await page.getByLabel("Video Topic (Be Specific)").fill("Zero Key E2E Verification");
            const [titleResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Generate Professional Titles" }).click(),
            ]);
            assert(titleResp.status() !== 429 && titleResp.status() !== 500, `Unexpected /api/generate status ${titleResp.status()}`);
            if (ctx.mode === "prod") {
              await page.locator('.studio-console-3d [role="alert"]').first().waitFor({ state: "visible", timeout: 15_000 });
            } else {
              await page.locator(".studio-console-3d").getByText(/Generated Titles/i).waitFor({ state: "visible", timeout: 15_000 });
            }

            // 2. AI Image Generator (unstubbed /api/generate-image)
            stepIp = "10.40.20.2";
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");
            await page.getByLabel("Describe Your Thumbnail").fill("Creator desk in neon light");
            const [imgResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/generate-image"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Generate Thumbnails" }).click(),
            ]);
            assert(imgResp.status() !== 429 && imgResp.status() !== 500, `Unexpected /api/generate-image status ${imgResp.status()}`);
            await page.locator(".studio-console-3d").getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
              state: "visible",
              timeout: 15_000,
            });

            // 3. Channel ID Finder (unstubbed /api/channel-id)
            stepIp = "10.40.20.3";
            await gotoTool(page, ctx.baseUrl, "youtube-channel-id-finder");
            const [cidResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/channel-id"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: /@mkbhd/i }).click(),
            ]);
            assert(cidResp.status() !== 429 && cidResp.status() !== 500, `Unexpected /api/channel-id status ${cidResp.status()}`);
            await page
              .locator(".studio-console-3d code, .studio-console-3d [role='alert']")
              .first()
              .waitFor({ state: "visible", timeout: 15_000 });

            // 4. Tag Extractor (unstubbed /api/extract-tags)
            stepIp = "10.40.20.4";
            await gotoTool(page, ctx.baseUrl, "youtube-tag-extractor");
            await page.getByLabel("YouTube Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            const [tagsResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/extract-tags"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Extract Tags" }).click(),
            ]);
            assert(tagsResp.status() !== 429 && tagsResp.status() !== 500, `Unexpected /api/extract-tags status ${tagsResp.status()}`);
            await page
              .locator('.studio-console-3d h3, .studio-console-3d [role="status"], .studio-console-3d p.text-red-600')
              .first()
              .waitFor({ state: "visible", timeout: 15_000 });

            // 5. Transcript Downloader (unstubbed /api/transcript)
            stepIp = "10.40.20.5";
            await gotoTool(page, ctx.baseUrl, "youtube-transcript-downloader");
            await page
              .locator('input[placeholder*="dQw4w9WgXcQ"]')
              .fill(YOUTUBE_URLS.validVideos.standard);
            const [txResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/transcript"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Extract Transcript" }).click(),
            ]);
            assert(txResp.status() !== 429 && txResp.status() !== 500, `Unexpected /api/transcript status ${txResp.status()}`);
            await page
              .locator('.studio-console-3d h3, .studio-console-3d [role="alert"]')
              .first()
              .waitFor({ state: "visible", timeout: 15_000 });

            // 6. Comment Picker (unstubbed /api/comment-picker -> 503 clean banner)
            stepIp = "10.40.20.6";
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            await page.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
            const [cpResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/comment-picker"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Load Comments" }).click(),
            ]);
            assert(cpResp.status() !== 429 && cpResp.status() !== 500, `Unexpected /api/comment-picker status ${cpResp.status()}`);
            await page.locator(".studio-console-3d").getByText(/temporarily unavailable/i).first().waitFor({
              state: "visible",
              timeout: 15_000,
            });
            const cpText = await page.locator("body").innerText();
            for (const secret of [".env.local", "YOUTUBE_API_KEY", "REPLICATE_API_TOKEN", "AI_API_KEY"]) {
              assert(!cpText.includes(secret), `Secret hint ${secret} leaked`);
            }

            // 7. Playlist Length Calculator (unstubbed /api/playlist-length)
            stepIp = "10.40.20.7";
            await gotoTool(page, ctx.baseUrl, "youtube-playlist-length-calculator");
            await page.getByLabel("Playlist URL").fill(YOUTUBE_URLS.validPlaylists.url);
            const [plResp] = await Promise.all([
              page.waitForResponse((r) => r.url().includes("/api/playlist-length"), { timeout: apiTimeoutMs }),
              page.getByRole("button", { name: "Calculate Length" }).click(),
            ]);
            assert(plResp.status() !== 429 && plResp.status() !== 500, `Unexpected /api/playlist-length status ${plResp.status()}`);
            await page
              .locator('.studio-console-3d h2, .studio-console-3d [role="alert"]')
              .first()
              .waitFor({ state: "visible", timeout: 15_000 });

            assertEqual(observed500s.length, 0, `Zero HTTP 500s allowed, saw: ${observed500s.join(", ")}`);
          },
          {
            allowServer5xx: true,
            allowConsoleErrors: true,
            handlers: {
              extraRoutes: [
                {
                  matches: (urlStr) => {
                    const p = new URL(urlStr).pathname;
                    return (
                      p === "/api/generate" ||
                      p === "/api/generate-image" ||
                      p === "/api/channel-id" ||
                      p === "/api/extract-tags" ||
                      p === "/api/transcript" ||
                      p === "/api/comment-picker" ||
                      p === "/api/playlist-length"
                    );
                  },
                  handler: (route, req) =>
                    route.continue({
                      headers: {
                        ...req.headers(),
                        "x-forwarded-for": stepIp,
                      },
                    }),
                },
              ],
            },
          },
        );
      },
    },
    {
      id: "t4:scenario-21:category-hub-discovery-journey",
      tier: 4,
      feature: "creator-workflow-21",
      title: "Scenario #21 Discovery Journey: / -> /tools (52 count + filter) -> /tools/analytics-tools -> Earnings + FAQs",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(ctx.baseUrl, { waitUntil: "load", timeout: 45_000 });
          await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
          await waitForToolHydration(page, 25_000);
          const h1Text = await page.locator("h1").first().innerText();
          assertIncludes(h1Text, "52", "/tools H1 displays dynamic 52 count");

          await page.getByLabel("Search YouTube tools").fill("earnings");
          await page.getByText("YouTube Earnings Calculator").first().waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Reset filters" }).click();

          await page.goto(`${ctx.baseUrl}/tools/analytics-tools`, { waitUntil: "load", timeout: 45_000 });
          await page.locator('a[href="/tools/youtube-earnings-calculator"]').first().click();
          await waitForRoute(page, "/tools/youtube-earnings-calculator");

          const details = page.locator("details");
          assert((await details.count()) >= 4, ">=4 FAQ items");
          await details.nth(0).locator("summary").click();
          await details.nth(1).locator("summary").click();
          assertEqual(await details.nth(0).evaluate((el) => el.hasAttribute("open")), true, "FAQ 1 opened");
          assertEqual(await details.nth(1).evaluate((el) => el.hasAttribute("open")), true, "FAQ 2 opened");
        });
      },
    },
    {
      id: "t4:scenario-22:zero-login-privacy-first-journey",
      tier: 4,
      feature: "creator-workflow-22",
      title: "Scenario #22 Zero-Login & Privacy-First Journey: 4 tools execute with 0 cookies & 0 auth walls",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page, context }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-prompt");
            await page
              .locator('input[placeholder*="How I Made $10,000 in One Week with AI"]')
              .fill("Zero Login Studio Tour");
            await page.getByRole("button", { name: "Generate AI Prompts" }).click();
            await page.getByText("Prompt 1", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });

            await gotoTool(page, ctx.baseUrl, "youtube-ai-thumbnail-generator");
            await page.getByLabel("Describe Your Thumbnail").fill("Clean studio desk");
            await page.getByRole("button", { name: "Generate Thumbnails" }).click();
            await page.getByRole("heading", { name: "Choose Your Thumbnail" }).waitFor({
              state: "visible",
              timeout: 10_000,
            });

            await gotoTool(page, ctx.baseUrl, "youtube-banner-logo-maker");
            await page.getByLabel("Channel name").fill("ZeroAuth");
            const dataLen = await page
              .locator('canvas[aria-label="YouTube banner preview"]')
              .evaluate((el) => el.toDataURL("image/png").length);
            assert(dataLen > 1000, "Canvas rendered");

            await gotoTool(page, ctx.baseUrl, "youtube-loudness-checker");
            await page.getByRole("button", { name: /Test Sample Voiceover/i }).click();
            await page.getByText("Approx. Integrated").waitFor({ state: "visible", timeout: 10_000 });

            const cookies = await context.cookies();
            const sessionCookies = cookies.filter((c) => c.name.includes("session-token"));
            assertEqual(sessionCookies.length, 0, "Zero auth session cookies stored");
          },
          {
            handlers: {
              api: {
                "/api/generate": buildGenerateHandler(),
                "/api/generate-image": {
                  status: 200,
                  body: {
                    success: true,
                    demo: true,
                    images: [
                      "https://placehold.co/1280x720/1a1a2e/ffffff.png?text=Option+1",
                      "https://placehold.co/1280x720/2e1a2e/ffffff.png?text=Option+2",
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
      id: "t4:scenario-23:international-non-us-tax-withholding",
      tier: 4,
      feature: "creator-workflow-23",
      title: "Scenario #23 International & W-8BEN: /uk (£), /germany (€), /japan (¥) -> AdSense Fee Treaty vs 30%",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const [slug, symbol] of [
            ["uk", "£"],
            ["germany", "€"],
            ["japan", "¥"],
          ]) {
            await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/${slug}`, {
              waitUntil: "load",
              timeout: 45_000,
            });
            await waitForToolHydration(page, 25_000);
            await page.getByText(symbol, { exact: false }).first().waitFor({ state: "visible" });
            await page.evaluate(() => window.localStorage.removeItem("yt_preferred_currency"));
          }

          await gotoTool(page, ctx.baseUrl, "youtube-adsense-fee-calculator");
          const countrySelect = page.locator(".studio-console-3d select").first();
          await countrySelect.selectOption("uk");
          assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0, "UK 0% treaty");

          await countrySelect.selectOption("singapore");
          await page.getByPlaceholder("3000 or 3k").fill("3000");
          await page.getByPlaceholder("45").fill("45");
          await page.getByText("-$405", { exact: true }).waitFor({ state: "visible" });

          await page.getByPlaceholder("45").fill("0");
          assertEqual(await page.getByText("US W-8BEN Tax Withholding:").count(), 0, "0% US viewers clears W-8BEN");
        });
      },
    },
    {
      id: "t4:scenario-24:multi-variant-thumbnail-packaging-test",
      tier: 4,
      feature: "creator-workflow-24",
      title: "Scenario #24 Multi-Variant Packaging: Thumbnail Generator -> A/B Packaging Studio -> Thumbnail A/B Z-Test",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-generator");
            await page.getByLabel("Video Topic").fill("I built a $500 studio");
            await page.getByLabel("Visual Style").selectOption("minimal-clean");
            await page.getByLabel("Psychological Trigger").selectOption("shocked");
            await page.getByRole("button", { name: "Generate Concepts" }).click();
            await page.getByRole("heading", { name: /Psychology-Backed Concepts/i }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByRole("button", { name: "Copy Text" }).first().click();

            await gotoTool(page, ctx.baseUrl, "ab-packaging-studio");
            await page.getByLabel("Video Topic or Working Title").fill("I built a $500 studio");
            await page.getByRole("button", { name: /Generate 3 Test & Compare Variants/i }).click();
            await page.getByRole("heading", { name: "3-Column YouTube Feed Comparison Grid" }).waitFor({
              state: "visible",
              timeout: 10_000,
            });
            await page.getByRole("button", { name: /Light Feed Preview|Dark Feed Preview/i }).click();
            await page.getByRole("button", { name: "Save Variant to Video Pack" }).nth(1).click();

            await gotoTool(page, ctx.baseUrl, "youtube-thumbnail-ab-test-calculator");
            await page.locator('input[placeholder="24500"]').fill("24500");
            await page.locator('input[placeholder="1180"]').fill("1180");
            await page.locator('input[placeholder="24200"]').fill("24200");
            await page.locator('input[placeholder="1510"]').fill("1510");
            await page.locator(".studio-console-3d").getByText("Statistically Significant Winner", { exact: true }).waitFor({ state: "visible" });
            await page.getByRole("button", { name: "+ Add Variant C" }).click();
            await page.getByRole("button", { name: "3 Variants Active" }).waitFor({ state: "visible" });
          },
          {
            handlers: { api: { "/api/generate": buildGenerateHandler() } },
          },
        );
      },
    },
    {
      id: "t4:scenario-25:blog-embed-widget-integration",
      tier: 4,
      feature: "creator-workflow-25",
      title: "Scenario #25 Blog/Embed Widget: Embed Code Generator -> /embed/tools/youtube-earnings-calculator (noindex, 0 ads, $1k)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-embed-code-generator");
          await page.locator("#embed-video-url").fill(YOUTUBE_URLS.validVideos.standard);
          await page.getByRole("button", { name: "9:16 (Shorts)" }).click();
          await page.getByRole("button", { name: "16:9" }).click();
          assertIncludes(await page.locator("pre").first().innerText(), "youtube-nocookie.com", "Nocookie embed");
          await page.getByRole("button", { name: "React JSX" }).click();
          assertIncludes(await page.locator("pre").first().innerText(), "className=", "React JSX output");

          await page.goto(`${ctx.baseUrl}/embed/tools/youtube-earnings-calculator`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const check = await page.evaluate(() => ({
            robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") || "",
            canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
            ads: document.querySelectorAll("[data-ad-slot-container], ins.adsbygoogle").length,
            footers: document.querySelectorAll("footer").length,
          }));
          assertIncludes(check.robots.toLowerCase(), "noindex", "Embed noindex");
          assertIncludes(check.canonical, "/tools/youtube-earnings-calculator", "Embed canonical");
          assertEqual(check.ads, 0, "Zero ads in embed");
          assertEqual(check.footers, 0, "Zero footer in embed");
          await page.getByText("Powered by YouTube Tools Hub").waitFor({ state: "visible" });

          await page.getByLabel("Monthly Views").fill("200k");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t4:scenario-26:machine-readable-seo-adsense-audit",
      tier: 4,
      feature: "creator-workflow-26",
      title: "Scenario #26 Machine-Readable & SEO/AdSense Audit: /api/tools, /api/mcp, /llms.txt, ai.txt, JSON-LD & Zero-CLS",
      checkCount: 1,
      async run() {
        const { tools } = loadToolsRegistry();
        assertEqual(tools.length, 52, "Registry count 52");

        const toolsRes = await apiRequest(ctx.baseUrl, "/api/tools");
        assertEqual(toolsRes.status, 200, "/api/tools 200");
        assertEqual(toolsRes.json?._meta?.total_tools, 52, "/api/tools total 52");

        const singleRes = await apiRequest(ctx.baseUrl, "/api/tools/youtube-earnings-calculator");
        assertEqual(singleRes.status, 200, "/api/tools/youtube-earnings-calculator 200");

        const mcpPayloads = [
          API_FIXTURES.mcpPayloads.initialize,
          API_FIXTURES.mcpPayloads.toolsList,
          API_FIXTURES.mcpPayloads.estimateEarnings,
          API_FIXTURES.mcpPayloads.getCountryCpmRates,
          API_FIXTURES.mcpPayloads.getThumbnailUrls,
        ];
        for (let idx = 0; idx < mcpPayloads.length; idx += 1) {
          const mcpRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
            method: "POST",
            headers: { "X-Forwarded-For": `10.40.26.${idx + 1}` },
            body: mcpPayloads[idx],
          });
          assertEqual(mcpRes.status, 200, "MCP call 200");
        }

        const llmsRes = await apiRequest(ctx.baseUrl, "/llms.txt");
        assertIncludes(llmsRes.text, "providing 52 creator tools", "/llms.txt 52 count");

        const aiRes = await apiRequest(ctx.baseUrl, "/.well-known/ai.txt");
        assertIncludes(aiRes.text, "Fact-Tool-Count: 52", "ai.txt 52 count");

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const toolAudit = await page.evaluate(() => {
            const adsense =
              document.querySelector('meta[name="google-adsense-account"]')?.getAttribute("content") || "";
            const inArt = document.querySelector('[data-ad-slot-container="in-article"]');
            const side = document.querySelector('[data-ad-slot-container="sidebar"]');
            const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
            const hasGraph = scripts.some((s) => (s.textContent || "").includes("@graph"));
            return {
              adsense,
              inArtMinH: inArt ? parseFloat(window.getComputedStyle(inArt).minHeight) || 0 : 0,
              sideMinH: side ? parseFloat(window.getComputedStyle(side).minHeight) || 0 : 0,
              hasGraph,
            };
          });
          assertEqual(toolAudit.adsense, "ca-pub-1328083083403070", "AdSense meta tag");
          assert(toolAudit.inArtMinH >= 280, "in-article min-h >= 280");
          assert(toolAudit.sideMinH >= 280, "sidebar min-h >= 280");
          assertEqual(toolAudit.hasGraph, true, "JSON-LD @graph present");

          await page.goto(`${ctx.baseUrl}/tools/thumbnail-tools`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          const lbMinH = await page.evaluate(() => {
            const lb = document.querySelector('[data-ad-slot-container="leaderboard"]');
            return lb ? parseFloat(window.getComputedStyle(lb).minHeight) || 0 : 0;
          });
          assert(lbMinH >= 100, "leaderboard min-h >= 100");
        });
      },
    },
  ];
}
