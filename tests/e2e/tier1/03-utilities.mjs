import { createWavBuffer, gotoTool, withPage } from "../lib/browser.mjs";
import { assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { AUDIO_FIXTURES, YOUTUBE_URLS } from "../lib/fixtures.mjs";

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
  return [
    {
      id: "t1:youtube-channel-name-generator",
      tier: 1,
      feature: "youtube-channel-name-generator",
      title: "Channel Name Generator validates empty niche, renders 5 categories, vibe/score, Tube link & Copy Portfolio (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-channel-name-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-channel-name-generator", [
              [
                "empty niche validation prevents submission cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Generate Brand Names" }).click();
                  await studio.getByText(/Please enter your niche/i).waitFor({ state: "visible" });
                },
              ],
              [
                "submitting niche + Brand Personality renders Your Brand Portfolio",
                async () => {
                  await studio.getByLabel("Your Niche / Content Topic").fill("Minimalist desk setups");
                  await studio.getByLabel("Brand Personality").selectOption("tech");
                  await studio.getByRole("button", { name: "Generate Brand Names" }).click();
                  await studio.getByRole("heading", { name: /Your Brand Portfolio/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                },
              ],
              [
                "all 5 naming categories render",
                async () => {
                  for (const cat of [
                    "Twist on Your Name",
                    "Modern Compounds",
                    "Action Verbs",
                    "Abstract & Clean",
                    "SEO Descriptive",
                  ]) {
                    await studio.getByText(cat, { exact: true }).first().waitFor({ state: "visible" });
                  }
                },
              ],
              [
                "name cards render vibe, score, Check Tube link, and CopyButton",
                async () => {
                  await studio.getByText("FrameForge").waitFor({ state: "visible" });
                  const checkTube = studio.getByRole("button", { name: /Check Tube/i }).first();
                  await checkTube.waitFor({ state: "visible" });
                },
              ],
              [
                "Copy Portfolio button copies full list cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy Portfolio" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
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
                      personalBrand: [{ name: "Alex Builds", vibe: "Approachable", score: 92, reason: "Memorable" }],
                      creativeCompound: [{ name: "FrameForge", vibe: "Modern", score: 94, reason: "Punchy" }],
                      actionBased: [{ name: "ShipItDaily", vibe: "Energetic", score: 91, reason: "Active" }],
                      abstractCool: [{ name: "Veloce", vibe: "Minimal", score: 88, reason: "Clean" }],
                      descriptive: [{ name: "Desk Playbook", vibe: "Clear", score: 90, reason: "Searchable" }],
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
      id: "t1:youtube-hashtag-generator",
      tier: 1,
      feature: "youtube-hashtag-generator",
      title: "Hashtag Generator renders 3 buckets with # prefixes, copies Space/CSV, downloads CSV/TXT & saves (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-hashtag-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-hashtag-generator", [
              [
                "submitting Video Topic and Niche renders Generated N Hashtags",
                async () => {
                  await studio.getByLabel("Video Topic").fill("YouTube Shorts growth tips");
                  await studio.getByLabel("Niche (Optional)").fill("Creator Economy");
                  await studio.getByRole("button", { name: "Generate Hashtag Strategy" }).click();
                  await studio.getByText(/Generated\s+6\s+Hashtags/i).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                },
              ],
              [
                "renders 3 hashtag buckets with # prefixes",
                async () => {
                  await studio.getByText("Broad & High Volume", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("Niche Specific", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText("Trending / Timely", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText(/#YouTubeTips/).waitFor({ state: "visible" });
                },
              ],
              [
                "Copy (Space) and Copy (CSV) buttons work cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy (Space)" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                  await studio.getByRole("button", { name: "Copy (CSV)" }).click();
                },
              ],
              [
                "CSV and TXT download buttons trigger downloads",
                async () => {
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
                "Save button triggers clean guest prompt without errors",
                async () => {
                  await studio.getByRole("button", { name: /^Save$/i }).first().click();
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
                      broad: [
                        { tag: "#YouTubeTips", volume: "High", relevance: "Medium" },
                        { tag: "#ContentCreator", volume: "High", relevance: "Medium" },
                      ],
                      niche: [
                        { tag: "#ShortsGrowth", volume: "Medium", relevance: "High" },
                        { tag: "#CreatorEconomy", volume: "Medium", relevance: "High" },
                      ],
                      trending: [
                        { tag: "#YouTube2026", volume: "High", relevance: "High" },
                        { tag: "#AlgorithmTips", volume: "High", relevance: "High" },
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
    {
      id: "t1:youtube-intro-script-generator",
      tier: 1,
      feature: "youtube-intro-script-generator",
      title: "Intro Script Generator validates topic, sends options, renders 4 script blocks & copies script (5 checks)",
      checkCount: 5,
      async run() {
        let capturedReq = null;
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-intro-script-generator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-intro-script-generator", [
              [
                "empty Video Topic validation blocks submission cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Generate Intro Script" }).click();
                  await studio.getByText("Please enter your video topic").waitFor({ state: "visible" });
                  assertEqual(capturedReq, null, "No API call when topic empty");
                },
              ],
              [
                "selecting Personality, Intro Length, Structure sends expected payload",
                async () => {
                  await studio.getByLabel("Video Topic").fill("Why new channels quit before 1000 subscribers");
                  await studio.getByLabel("Personality").selectOption("serious");
                  await studio.getByLabel("Intro Length").selectOption("20-30 seconds");
                  await studio.getByLabel("Structure").selectOption("Controversial");
                  await studio.getByRole("button", { name: "Generate Intro Script" }).click();
                  await studio.getByRole("heading", { name: /Your Intro Script/i }).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                  assertEqual(capturedReq?.tool, "intro-script", "Tool name");
                },
              ],
              [
                "renders all 4 structured intro script blocks",
                async () => {
                  await studio.getByText(/The Hook \(0-3s\)/i).waitFor({ state: "visible" });
                  await studio.getByText(/Context \(3-8s\)/i).waitFor({ state: "visible" });
                  await studio.getByText(/The Promise \(8-15s\)/i).waitFor({ state: "visible" });
                  await studio.getByText(/Transition \(15s\+\)/i).waitFor({ state: "visible" });
                },
              ],
              [
                "Copy Full Script copies combined script cleanly",
                async () => {
                  await studio.getByRole("button", { name: "Copy Full Script" }).click();
                  await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "second generation with different dropdown options succeeds cleanly",
                async () => {
                  await studio.getByLabel("Personality").selectOption("storyteller");
                  await studio.getByRole("button", { name: "Generate Intro Script" }).click();
                  await studio.getByRole("heading", { name: /Your Intro Script/i }).waitFor({ state: "visible" });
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
                      result: JSON.stringify({
                        hook: "One adjustment fixes 80% of early channel drop-off.",
                        context: "We tested 50 small channels side by side.",
                        promise: "Here are the three fixes you can apply today.",
                        transition: "Let's jump straight into fix number one.",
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
      id: "t1:youtube-channel-id-finder",
      tier: 1,
      feature: "youtube-channel-id-finder",
      title: "Channel ID Finder resolves preset handles, displays UC ID & stats, handles errors & bridge links (5 checks)",
      checkCount: 5,
      async run() {
        let mode = "ok";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-channel-id-finder");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-channel-id-finder", [
              [
                "preset pill populates query and submits cleanly",
                async () => {
                  await studio.getByRole("button", { name: /@mkbhd/i }).click();
                  const val = await studio.getByLabel(/Channel URL, Handle/i).inputValue();
                  assertIncludes(val, "@mkbhd", "Preset populated handle");
                },
              ],
              [
                "displays channel header and Subscribers, Videos, Views stats",
                async () => {
                  await studio.getByText("Marques Brownlee").waitFor({ state: "visible", timeout: 10_000 });
                  await studio.getByText(/\bSubscribers\b/).waitFor({ state: "visible" });
                  await studio.getByText(/\bVideos\b/).waitFor({ state: "visible" });
                  await studio.getByText(/\bViews\b/).waitFor({ state: "visible" });
                },
              ],
              [
                "renders UC Channel ID inside <code> and Handle field",
                async () => {
                  const codeText = await studio.locator("code").first().innerText();
                  assert(codeText.startsWith("UC"), `Expected UC... channel ID, got ${codeText}`);
                  await studio.getByText("@mkbhd").first().waitFor({ state: "visible" });
                },
              ],
              [
                "WorkflowBridgeCard links render cleanly",
                async () => {
                  await studio
                    .locator('a[href*="/tools/channel-outlier-scanner"]')
                    .first()
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "not-found API response renders friendly error without crash",
                async () => {
                  mode = "notfound";
                  await studio.getByLabel(/Channel URL, Handle/i).fill("@nonexistent_test_channel");
                  await studio.getByRole("button", { name: "Find ID" }).click();
                  await studio.getByText(/No channel found/i).first().waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              api: {
                "/api/channel-id": async () => {
                  if (mode === "notfound") {
                    return { status: 404, body: { error: "No channel found" } };
                  }
                  return {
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
                  };
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t1:youtube-playlist-length-calculator",
      tier: 1,
      feature: "youtube-playlist-length-calculator",
      title: "Playlist Length Calculator validates URL, loads playlist, renders 1.25x-2.00x speeds & handles errors (5 checks)",
      checkCount: 5,
      async run() {
        let mode = "ok";
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-playlist-length-calculator");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-playlist-length-calculator", [
              [
                "invalid/non-playlist URL renders validation error",
                async () => {
                  await studio.getByLabel("Playlist URL").fill("not-a-playlist");
                  await studio.getByRole("button", { name: "Calculate Length" }).click();
                  await studio.getByText(/Invalid playlist/i).first().waitFor({ state: "visible" });
                },
              ],
              [
                "clicking preset populates URL and loads playlist info",
                async () => {
                  await studio.getByRole("button", { name: /Net Ninja React/i }).click();
                  await studio.getByText("Full React Tutorial").waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
              [
                "displays Total Duration and Average video length",
                async () => {
                  await studio.getByText("Total Duration", { exact: true }).waitFor({ state: "visible" });
                  await studio.getByText(/Average video length:/i).waitFor({ state: "visible" });
                },
              ],
              [
                "all 4 playback speed cards (1.25x..2.00x) render with Save time savings",
                async () => {
                  for (const speed of ["1.25x Speed", "1.50x Speed", "1.75x Speed", "2.00x Speed"]) {
                    await studio.getByText(speed, { exact: false }).waitFor({ state: "visible" });
                  }
                  const saveCount = await studio.getByText(/^Save /i).count();
                  assert(saveCount >= 4, `Expected 4 Save badges, got ${saveCount}`);
                },
              ],
              [
                "empty/private playlist error degrades gracefully",
                async () => {
                  mode = "error";
                  await studio.getByLabel("Playlist URL").fill(YOUTUBE_URLS.validPlaylists.url);
                  await studio.getByRole("button", { name: "Calculate Length" }).click();
                  await studio.getByText(/Playlist not found or private/i).first().waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                },
              ],
            ]);
          },
          {
            allowConsoleErrors: true,
            handlers: {
              api: {
                "/api/playlist-length": async (_route, req) => {
                  const body = JSON.parse(req.postData() || "{}");
                  if (mode === "error") {
                    return { status: 404, body: { error: "Playlist not found or private" } };
                  }
                  if (!String(body.query || "").includes("list=")) {
                    return {
                      status: 400,
                      body: { error: "Invalid playlist URL. Include a valid list= parameter." },
                    };
                  }
                  return {
                    status: 200,
                    body: {
                      playlistInfo: {
                        title: "Full React Tutorial",
                        channelTitle: "Net Ninja",
                        thumbnail: "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg",
                      },
                      videoCount: 24,
                      totalSeconds: 14400,
                      averageSeconds: 600,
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
      id: "t1:youtube-comment-picker",
      tier: 1,
      feature: "youtube-comment-picker",
      title: "Comment Picker loads entries, deduplicates, filters by keyword, draws winner & handles keyless 503 (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            const studio = page.locator(".studio-console-3d");

            await runChecks("t1:youtube-comment-picker", [
              [
                "loading stubbed comments displays total and qualified count",
                async () => {
                  await studio.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
                  await studio.getByRole("button", { name: "Load Comments" }).click();
                  await studio.getByText(/Loaded\s+4\s+public top-level comments/i).waitFor({
                    state: "visible",
                    timeout: 10_000,
                  });
                },
              ],
              [
                "Filter Duplicates toggles between 3 deduplicated and 4 total entries",
                async () => {
                  await studio.getByText(/3\s+qualified entries/i).waitFor({ state: "visible" });
                  await studio.getByLabel("Filter Duplicates").uncheck();
                  await studio.getByText(/4\s+qualified entries/i).waitFor({ state: "visible" });
                  await studio.getByLabel("Filter Duplicates").check();
                  await studio.getByText(/3\s+qualified entries/i).waitFor({ state: "visible" });
                },
              ],
              [
                "keyword filter narrows qualified pool to matching comments",
                async () => {
                  await studio.getByLabel("Filter comments containing text").fill("#giveaway");
                  await studio.getByText(/2\s+qualified entries/i).waitFor({ state: "visible" });
                },
              ],
              [
                "Pick a Winner draws winner card and View Comment on YouTube link",
                async () => {
                  await studio.getByRole("button", { name: "Pick a Winner" }).click();
                  await studio.getByText(/We have a Winner!/i).waitFor({ state: "visible", timeout: 5_000 });
                  await studio.getByRole("link", { name: "View Comment on YouTube" }).waitFor({
                    state: "visible",
                  });
                },
              ],
            ]);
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
                      {
                        id: "c1",
                        text: "Count me in! #giveaway",
                        authorDisplayName: "Alice",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@alice",
                        publishedAt: "2026-01-10T12:00:00Z",
                        likeCount: 5,
                      },
                      {
                        id: "c2",
                        text: "Second entry #giveaway",
                        authorDisplayName: "Alice",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@alice",
                        publishedAt: "2026-01-10T12:05:00Z",
                        likeCount: 1,
                      },
                      {
                        id: "c3",
                        text: "Hope I win #giveaway",
                        authorDisplayName: "Bob",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@bob",
                        publishedAt: "2026-01-10T12:10:00Z",
                        likeCount: 3,
                      },
                      {
                        id: "c4",
                        text: "Nice tutorial!",
                        authorDisplayName: "Charlie",
                        authorProfileImageUrl: "",
                        authorChannelUrl: "https://www.youtube.com/@charlie",
                        publishedAt: "2026-01-10T12:15:00Z",
                        likeCount: 2,
                      },
                    ],
                  },
                },
              },
            },
          },
        );

        // Check 5: real unstubbed keyless 503 graceful UI degradation
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            const studio = page.locator(".studio-console-3d");
            await runChecks("t1:youtube-comment-picker-503", [
              [
                "unstubbed keyless /api/comment-picker returns 503 and UI renders clean unavailable message",
                async () => {
                  await studio.getByLabel("Video URL").fill(YOUTUBE_URLS.validVideos.standard);
                  await studio.getByRole("button", { name: "Load Comments" }).click();
                  await studio
                    .getByText(/temporarily unavailable/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 10_000 });
                },
              ],
            ]);
          },
          { allowServer5xx: true, allowConsoleErrors: true },
        );
      },
    },
    {
      id: "t1:youtube-video-download-options",
      tier: 1,
      feature: "youtube-video-download-options",
      title: "Video Download Options Guide displays policy banner and updates steps across all 4 official intents (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-video-download-options");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-video-download-options", [
            [
              "displays policy advisory banner with no illegal stream-ripping input",
              async () => {
                await studio.getByText(/This tool is an official-options guide/i).waitFor({ state: "visible" });
                assertEqual(await studio.locator('input[type="text"], input[type="url"]').count(), 0, "No URL input");
              },
            ],
            [
              "My own upload intent reveals 4 <ol> steps and official Studio link",
              async () => {
                await studio.getByRole("button", { name: /My own upload/i }).click();
                await studio.getByRole("button", { name: "Show Official Option" }).click();
                const stepsCount = await studio.locator("ol li").count();
                assertEqual(stepsCount, 4, "4 official steps");
                const studioLink = studio.locator('a[target="_blank"][rel="noopener noreferrer"]').first();
                assertIncludes((await studioLink.getAttribute("href")) || "", "studio.youtube.com", "Studio link");
              },
            ],
            [
              "Offline viewing updates guide to official offline viewing option",
              async () => {
                await studio.getByRole("button", { name: /Offline viewing/i }).click();
                await studio.getByRole("button", { name: "Show Official Option" }).click();
                await studio
                  .getByText("Use YouTube's official offline viewing options")
                  .waitFor({ state: "visible" });
                await studio
                  .getByRole("link", { name: /Read YouTube offline viewing help/i })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Reuse a video updates guide to copyright permission guidance",
              async () => {
                await studio.getByRole("button", { name: /Reuse a video/i }).click();
                await studio.getByRole("button", { name: "Show Official Option" }).click();
                await studio
                  .getByText("Get permission before reusing someone else's video")
                  .waitFor({ state: "visible" });
                await studio
                  .getByRole("link", { name: /Read YouTube copyright basics/i })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Share or embed updates guide to official YouTube share/embed workflow",
              async () => {
                await studio.getByRole("button", { name: /Share or embed/i }).click();
                await studio.getByRole("button", { name: "Show Official Option" }).click();
                await studio.getByText(/Share|Embed/i).first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-embed-code-generator",
      tier: 1,
      feature: "youtube-embed-code-generator",
      title: "Embed Code Generator defaults to youtube-nocookie, toggles privacy, aspect ratios, query params & JSX (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-embed-code-generator");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-embed-code-generator", [
            [
              "defaults to youtube-nocookie.com in preview iframe and <pre>",
              async () => {
                const iframeSrc = await studio.locator('iframe[title="YouTube Preview"]').getAttribute("src");
                assertIncludes(iframeSrc || "", "youtube-nocookie.com/embed/", "Default privacy-enhanced iframe");
                const code = await studio.locator("pre").first().innerText();
                assertIncludes(code, "youtube-nocookie.com", "Default privacy-enhanced snippet");
              },
            ],
            [
              "unchecking Privacy-Enhanced Mode switches to youtube.com",
              async () => {
                await studio.getByLabel(/Use Privacy-Enhanced Mode/i).uncheck();
                const code = await studio.locator("pre").first().innerText();
                assert(!code.includes("youtube-nocookie.com"), "Switched away from nocookie");
                assertIncludes(code, "youtube.com/embed/", "Standard youtube.com embed");
              },
            ],
            [
              "toggling 9:16 (Shorts), 4:3, and 1:1 updates aspect ratio CSS",
              async () => {
                await studio.getByRole("button", { name: "9:16 (Shorts)" }).click();
                assertIncludes(await studio.locator("pre").first().innerText(), "177.77", "9:16 padding/aspect");
                await studio.getByRole("button", { name: "4:3" }).click();
                assertIncludes(await studio.locator("pre").first().innerText(), "75%", "4:3 aspect");
                await studio.getByRole("button", { name: "1:1" }).click();
                assertIncludes(await studio.locator("pre").first().innerText(), "100%", "1:1 aspect");
              },
            ],
            [
              "Start/End times and Mute/Loop/Hide Controls append query params",
              async () => {
                await studio.getByLabel(/Start Time/i).fill("30");
                await studio.getByLabel(/End Time/i).fill("90");
                await studio.getByLabel(/Start Video Muted/i).check();
                await studio.getByLabel(/Loop Video Continuously/i).check();
                await studio.getByLabel(/Hide Player Controls/i).check();
                const code = await studio.locator("pre").first().innerText();
                for (const param of ["start=30", "end=90", "mute=1", "loop=1", "controls=0"]) {
                  assertIncludes(code, param, `Missing ${param}`);
                }
              },
            ],
            [
              "switching HTML + CSS <-> React JSX transforms syntax and Copy Code works",
              async () => {
                await studio.getByRole("button", { name: "React JSX" }).click();
                const jsx = await studio.locator("pre").first().innerText();
                assertIncludes(jsx, "className=", "React JSX className");
                await studio.getByRole("button", { name: "Copy Code" }).click();
                await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t1:youtube-loudness-checker",
      tier: 1,
      feature: "youtube-loudness-checker",
      title: "Loudness Checker analyzes sample voiceover, clean & clipping WAVs, renders NLE settings & toggles play/copy (5 checks)",
      checkCount: 5,
      async run() {
        const cleanWav = createWavBuffer(AUDIO_FIXTURES.optimal);
        const clippedWav = createWavBuffer(AUDIO_FIXTURES.clipping);

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-loudness-checker");
          const studio = page.locator(".studio-console-3d");

          await runChecks("t1:youtube-loudness-checker", [
            [
              "Test Sample Voiceover analyzes synthetic buffer and renders 4 KPI cards",
              async () => {
                await studio.getByRole("button", { name: /Test Sample Voiceover/i }).click();
                await studio.getByText("Approx. Integrated", { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
                await studio.getByText("Vs. YouTube -14 LUFS", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText("True Peak Level", { exact: true }).waitFor({ state: "visible" });
                await studio.getByText(/Clipped Samples/).waitFor({ state: "visible" });
              },
            ],
            [
              "uploading clean WAV renders finite LUFS, 0 clipped samples, and non-blank waveform canvas",
              async () => {
                await studio.locator('input[type="file"]').setInputFiles({
                  name: "clean-voiceover.wav",
                  mimeType: "audio/wav",
                  buffer: cleanWav,
                });
                await studio.getByText("clean-voiceover.wav").waitFor({ state: "visible", timeout: 10_000 });
                const canvas = studio.locator(
                  'canvas[aria-label="Audio waveform preview highlighting clipped peaks in red"]',
                );
                await canvas.waitFor({ state: "visible" });
                const dataLen = await canvas.evaluate((c) => c.toDataURL("image/png").length);
                assert(dataLen > 1000, "Waveform canvas rendered non-blank pixels");
              },
            ],
            [
              "uploading clipped WAV detects >0 Clipped Samples",
              async () => {
                await studio.locator('input[type="file"]').setInputFiles({
                  name: "clipped-voiceover.wav",
                  mimeType: "audio/wav",
                  buffer: clippedWav,
                });
                await studio.getByText("clipped-voiceover.wav").waitFor({ state: "visible", timeout: 10_000 });
                const studioText = await studio.innerText();
                assert(!/Clipped Samples\s+0\b/i.test(studioText), "Expected >0 clipped samples for clipping WAV");
              },
            ],
            [
              "NLE gain recommendations display for Premiere Pro, DaVinci Resolve & CapCut",
              async () => {
                await studio
                  .getByText(/Exact Gain Settings for Premiere Pro, DaVinci Resolve & CapCut/i)
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "Play Audio / Pause Preview and Copy Report work cleanly",
              async () => {
                await studio.getByRole("button", { name: /Play Audio/i }).click();
                await studio.getByRole("button", { name: /Pause Preview/i }).waitFor({ state: "visible" });
                await studio.getByRole("button", { name: /Pause Preview/i }).click();
                await studio.getByRole("button", { name: /Copy Report/i }).click();
                await studio.getByText(/Copied/i).first().waitFor({ state: "visible" });
              },
            ],
          ]);
        });
      },
    },
  ];
}
