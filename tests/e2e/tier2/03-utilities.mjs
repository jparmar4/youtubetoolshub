import fs from "node:fs";
import { createWavBuffer, gotoTool, withPage } from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes } from "../lib/env.mjs";
import { AUDIO_FIXTURES, YOUTUBE_URLS } from "../lib/fixtures.mjs";

export const tier = 2;
export const checkCount = 50;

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

async function dispatchOversizedFile(page, selector, { name, type, size }) {
  await page.locator(selector).evaluate(
    (input, opts) => {
      const file = new File([new Uint8Array(1024)], opts.name, { type: opts.type });
      Object.defineProperty(file, "size", { value: opts.size });
      const dt = new DataTransfer();
      dt.items.add(file);
      Object.defineProperty(input, "files", {
        configurable: true,
        writable: true,
        value: dt.files,
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
      delete input.files;
    },
    { name, type, size },
  );
}

async function readDownloadUtf8(download) {
  const filePath = await download.path();
  assert(filePath, "Expected Playwright download path to exist");
  return fs.readFileSync(filePath, "utf8");
}

export function getTests(ctx) {
  return [
    {
      id: "t2:youtube-channel-name-generator",
      tier: 2,
      feature: "youtube-channel-name-generator",
      title: "Channel Name Generator guards whitespace, rejects empty schemas, clamps scores, handles '!!!' Check Tube & 503 (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await page.addInitScript(() => {
              window.__openedUrls = [];
              window.open = (url) => {
                window.__openedUrls.push(String(url));
                return null;
              };
            });

            await gotoTool(page, ctx.baseUrl, "youtube-channel-name-generator");
            const ws = page.locator(".studio-console-3d");
            const nicheInput = ws.getByLabel("Your Niche / Content Topic");
            const submitBtn = ws.getByRole("button", { name: "Generate Brand Names" });

            await runChecks("t2:youtube-channel-name-generator", [
              [
                "whitespace-only niche fails validation with zero fetches",
                async () => {
                  await nicheInput.fill("   ");
                  await submitBtn.click();
                  await ws.getByText("Please enter your niche or topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank niche");
                },
              ],
              [
                "wrong-schema array ([], '[]') and empty object ({}) reject without incrementing usage",
                async () => {
                  await nicheInput.fill("Minimalist desk setups");
                  apiResponse = { status: 200, body: { result: [] } };
                  await submitBtn.click();
                  await ws
                    .getByText("Invalid response format from AI generator. Please try again.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-channel-name-generator"), 0);

                  for (const emptyJson of ["[]", "{}"]) {
                    apiResponse = { status: 200, body: { result: emptyJson } };
                    await submitBtn.click();
                    await ws
                      .getByText("No channel names were returned. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "youtube-channel-name-generator"), 0);
                  }
                },
              ],
              [
                "HTTP 503 renders sanitized unavailable message without incrementing usage",
                async () => {
                  apiResponse = { status: 503, body: {} };
                  await submitBtn.click();
                  await ws
                    .getByText("AI generation is temporarily unavailable. Please try again shortly.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-channel-name-generator"), 0);
                },
              ],
              [
                "score clamping (-5->0, 140->100) renders safely",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        personalBrand: [{ name: "!!!", vibe: "Edgy", score: -5, reason: "Punctuation test" }],
                        creativeCompound: [{ name: "DeskLab", vibe: "Clean", score: 140, reason: "Clamped high" }],
                      }),
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Score: 0").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("Score: 100").waitFor({ state: "visible" });
                },
              ],
              [
                "punctuation-only '!!!' Check Tube button performs safe no-op without opening empty handle URL",
                async () => {
                  const checkBtns = ws.getByRole("button", { name: "Check Tube" });
                  await checkBtns.nth(0).click();
                  const openedAfterBang = await page.evaluate(() => window.__openedUrls.length);
                  assertEqual(openedAfterBang, 0, "Empty sanitized handle does not call window.open");

                  await checkBtns.nth(1).click();
                  const openedUrls = await page.evaluate(() => window.__openedUrls);
                  assertEqual(openedUrls.length, 1, "Valid handle opens YouTube handle URL");
                  assertEqual(openedUrls[0], "https://www.youtube.com/@desklab");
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
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-hashtag-generator",
      tier: 2,
      feature: "youtube-hashtag-generator",
      title: "Hashtag Generator guards whitespace, rejects empty buckets, normalizes # tags, escapes CSV & handles 429/clipboard (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-hashtag-generator");

            const topicInput = page.getByLabel("Video Topic");
            const submitBtn = page.getByRole("button", { name: "Generate Hashtag Strategy" });

            await runChecks("t2:youtube-hashtag-generator", [
              [
                "whitespace-only topic triggers validation with zero fetches",
                async () => {
                  await topicInput.fill("   ");
                  await submitBtn.click();
                  await page.getByText("Please enter a video topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank topic");
                },
              ],
              [
                "invalid/empty buckets ({} / 'not json') error without incrementing usage",
                async () => {
                  await topicInput.fill("YouTube Shorts tips");
                  for (const bad of ["{}", "not json"]) {
                    apiResponse = { status: 200, body: { result: bad } };
                    await submitBtn.click();
                    await page
                      .getByText("Could not parse valid hashtags from the response. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "youtube-hashtag-generator"), 0);
                  }
                },
              ],
              [
                "HTTP 429 rate limit surfaces error without incrementing usage",
                async () => {
                  apiResponse = { status: 429, body: { error: "Too many hashtag requests" } };
                  await submitBtn.click();
                  await page.getByText("Too many hashtag requests").waitFor({ state: "visible" });
                  assertEqual(await getStoredToolUsage(page, "youtube-hashtag-generator"), 0);
                },
              ],
              [
                "normalizes spaced/unprefixed tags (' my tag ' -> '#mytag') and escapes CSV formula payloads",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      result: JSON.stringify({
                        broad: [" my tag ", "#already", "=1+1"],
                        niche: [{ tag: "creator tip", volume: "=CMD|'/C calc'!A0", relevance: "+1+1" }],
                        trending: [{ tag: "@bad" }],
                      }),
                    },
                  };
                  await submitBtn.click();
                  await page.getByText("#mytag").waitFor({ state: "visible", timeout: 8_000 });
                  await page.getByText("#already").waitFor({ state: "visible" });
                  assertEqual(await page.getByText("##already").count(), 0, "No double ## prefix");

                  const [csvDl] = await Promise.all([
                    page.waitForEvent("download"),
                    page.getByRole("button", { name: /^CSV$/i }).click(),
                  ]);
                  const csvText = await readDownloadUtf8(csvDl);
                  assertIncludes(csvText, "'=CMD|'/C calc'!A0", "Neutralizes = formula in CSV");
                  assertIncludes(csvText, "'+1+1", "Neutralizes + formula in CSV");
                },
              ],
              [
                "clipboard rejection on Copy (Space) shows toast error without pageerror",
                async () => {
                  await page.getByRole("button", { name: "Copy (Space)" }).click();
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
            handlers: {
              api: {
                "/api/generate": async () => {
                  genCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-intro-script-generator",
      tier: 2,
      feature: "youtube-intro-script-generator",
      title: "Intro Script Generator guards whitespace, rejects empty {}, renders <pre> prose fallback, handles 503 & clipboard rejection (5 checks)",
      checkCount: 5,
      async run() {
        let genCalls = 0;
        let apiResponse = { status: 200, body: { result: "{}" } };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-intro-script-generator");

            const topicInput = page.getByLabel("Video Topic");
            const submitBtn = page.getByRole("button", { name: "Generate Intro Script" });

            await runChecks("t2:youtube-intro-script-generator", [
              [
                "whitespace-only topic triggers validation with zero fetches",
                async () => {
                  await topicInput.fill("  ");
                  await submitBtn.click();
                  await page.getByText("Please enter your video topic").waitFor({ state: "visible" });
                  assertEqual(genCalls, 0, "Zero API calls on blank topic");
                },
              ],
              [
                "empty JSON {} and empty string '' fail without incrementing usage",
                async () => {
                  await topicInput.fill("How small channels break 1K subs");
                  for (const bad of ["{}", ""]) {
                    apiResponse = { status: 200, body: { result: bad } };
                    await submitBtn.click();
                    await page
                      .getByText("Failed to generate script. Please try again.")
                      .waitFor({ state: "visible", timeout: 8_000 });
                    assertEqual(await getStoredToolUsage(page, "youtube-intro-script-generator"), 0);
                  }
                },
              ],
              [
                "HTTP 503 renders sanitized unavailable message without incrementing usage",
                async () => {
                  apiResponse = { status: 503, body: {} };
                  await submitBtn.click();
                  await page
                    .getByText("AI generation is temporarily unavailable. Please try again shortly.")
                    .waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(await getStoredToolUsage(page, "youtube-intro-script-generator"), 0);
                },
              ],
              [
                "prose fallback renders cleanly inside <pre>",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: { result: "Stop scrolling! Here is the exact 10-second intro script." },
                  };
                  await submitBtn.click();
                  const pre = page.locator("pre").first();
                  await pre.waitFor({ state: "visible", timeout: 8_000 });
                  assertIncludes(await pre.innerText(), "Stop scrolling!");
                },
              ],
              [
                "clipboard rejection on Copy Full Script shows toast error without pageerror",
                async () => {
                  await page.getByRole("button", { name: "Copy Full Script" }).click();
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
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-channel-id-finder",
      tier: 2,
      feature: "youtube-channel-id-finder",
      title: "Channel ID Finder guards blank query, disambiguates 11-char handle, handles hiddenSubscriberCount/null stats, untrusted avatar & 503/clipboard (6 checks)",
      checkCount: 6,
      async run() {
        let lookupCalls = 0;
        let apiResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-channel-id-finder");
            const ws = page.locator(".studio-console-3d");

            const queryInput = ws.getByLabel(/Channel URL, Handle/i);
            const submitBtn = ws.getByRole("button", { name: "Find ID" });

            await runChecks("t2:youtube-channel-id-finder:ui", [
              [
                "whitespace-only query shows validation error with zero /api/channel-id calls",
                async () => {
                  await queryInput.fill("  ");
                  await submitBtn.click();
                  await ws
                    .getByText("Please enter a channel URL or handle")
                    .first()
                    .waitFor({ state: "visible" });
                  assertEqual(lookupCalls, 0, "Zero API calls on blank query");
                },
              ],
              [
                "hiddenSubscriberCount:true renders Hidden and null/non-numeric stats render — (never NaN)",
                async () => {
                  await queryInput.fill("@hidden_subs_test");
                  apiResponse = {
                    status: 200,
                    body: {
                      success: true,
                      id: "UC1234567890123456789012",
                      title: "Hidden Stats Channel",
                      customUrl: "@hidden_subs_test",
                      thumbnails: { high: { url: "https://evil.com/x.png" } },
                      statistics: {
                        hiddenSubscriberCount: true,
                        subscriberCount: "0",
                        viewCount: null,
                        videoCount: "abc",
                      },
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Hidden Stats Channel").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("Hidden", { exact: true }).waitFor({ state: "visible" });
                  assert((await ws.getByText("—", { exact: true }).count()) >= 2, "Missing/NaN stats render —");
                  const mainText = await ws.innerText();
                  assert(!/\bNaN\b/.test(mainText), "Must never render NaN");
                },
              ],
              [
                "untrusted avatar domain (evil.com) falls back to icon and never renders <img src*='evil.com'>",
                async () => {
                  assertEqual(
                    await ws.locator('img[src*="evil.com"]').count(),
                    0,
                    "Untrusted avatar URL blocked",
                  );
                },
              ],
              [
                "clipboard write rejection on Channel ID CopyButton handles error cleanly",
                async () => {
                  await ws.getByRole("button", { name: "Copy to clipboard" }).first().click();
                  await page
                    .getByText(/Copy failed — your browser blocked clipboard access/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 5_000 });
                },
              ],
              [
                "HTTP 503 renders sanitized unavailable message",
                async () => {
                  apiResponse = { status: 503, body: {} };
                  await submitBtn.click();
                  await ws
                    .getByText("Channel lookup is temporarily unavailable. Please try again later.")
                    .first()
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
                "/api/channel-id": async () => {
                  lookupCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );

        await runChecks("t2:youtube-channel-id-finder:disambiguation", [
          [
            "11-char channel name ('MrBeast6000') routes as handle (not video) without HTTP 500",
            async () => {
              const res = await apiRequest(ctx.baseUrl, "/api/channel-id", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.3.21" },
                body: { query: "MrBeast6000" },
              });
              assert(res.status !== 500, `Expected non-500 for 11-char handle, got ${res.status}`);
              assert(
                [200, 404, 503].includes(res.status),
                `Expected 200/404/503, got ${res.status}`,
              );
              if (res.status === 200 && res.json) {
                assert(String(res.json.channelId || "").startsWith("UC"), "Resolved UC channel ID");
              }
            },
          ],
        ]);
      },
    },
    {
      id: "t2:youtube-playlist-length-calculator",
      tier: 2,
      feature: "youtube-playlist-length-calculator",
      title: "Playlist Length Calculator guards blank URL, renders 0s empty playlist, rejects invalid totalSeconds, blocks untrusted thumb, 503 & speed bounds (6 checks)",
      checkCount: 6,
      async run() {
        let playlistCalls = 0;
        let apiResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-playlist-length-calculator");
            const ws = page.locator(".studio-console-3d");

            const urlInput = ws.getByLabel("Playlist URL");
            const submitBtn = ws.getByRole("button", { name: "Calculate Length" });

            await runChecks("t2:youtube-playlist-length-calculator", [
              [
                "whitespace-only URL shows validation error with zero fetches",
                async () => {
                  await urlInput.fill("  ");
                  await submitBtn.click();
                  await ws.getByText("Please enter a playlist URL").first().waitFor({ state: "visible" });
                  assertEqual(playlistCalls, 0, "Zero API calls on blank URL");
                },
              ],
              [
                "empty playlist (totalSeconds:0, videoCount:0) renders '0 seconds' without NaN/Infinity",
                async () => {
                  await urlInput.fill(YOUTUBE_URLS.validPlaylists.url);
                  apiResponse = {
                    status: 200,
                    body: {
                      playlistInfo: { title: "Empty Playlist", channelTitle: "Test" },
                      videoCount: 0,
                      totalSeconds: 0,
                      averageSeconds: 0,
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Empty Playlist").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("0 seconds").first().waitFor({ state: "visible" });
                  const mainText = await ws.innerText();
                  assert(!/\b(NaN|Infinity)\b/.test(mainText), "No NaN or Infinity rendered");
                },
              ],
              [
                "invalid totalSeconds ('bad') displays unexpected response error",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      playlistInfo: { title: "Corrupt Playlist" },
                      videoCount: 5,
                      totalSeconds: "bad",
                    },
                  };
                  await submitBtn.click();
                  await ws
                    .getByText("Unexpected response from playlist service. Please try again.")
                    .first()
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "untrusted thumbnail host (evil.com) falls back to placeholder icon without <img src*='evil.com'>",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      playlistInfo: {
                        title: "Untrusted Thumb Playlist",
                        channelTitle: "Creator",
                        thumbnail: "https://evil.com/t.jpg",
                      },
                      videoCount: 10,
                      totalSeconds: 3600,
                      averageSeconds: 360,
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Untrusted Thumb Playlist").waitFor({ state: "visible", timeout: 8_000 });
                  assertEqual(
                    await ws.locator('img[src*="evil.com"]').count(),
                    0,
                    "Untrusted playlist thumbnail blocked",
                  );
                },
              ],
              [
                "speed multiplier bounds: 2.00x on 3600s yields 30 minutes (Save 30m 0s), odd 1s avoids 0 collapse",
                async () => {
                  await ws.getByText("30 minutes").first().waitFor({ state: "visible" });
                  await ws.getByText("Save 30m 0s").first().waitFor({ state: "visible" });

                  apiResponse = {
                    status: 200,
                    body: {
                      playlistInfo: { title: "Tiny 1s Playlist", channelTitle: "Creator" },
                      videoCount: 1,
                      totalSeconds: 1,
                      averageSeconds: 1,
                    },
                  };
                  await submitBtn.click();
                  await ws.getByText("Tiny 1s Playlist").waitFor({ state: "visible", timeout: 8_000 });
                  await ws.getByText("1 seconds").first().waitFor({ state: "visible" });
                  await ws.getByText("Save 0m 0s").first().waitFor({ state: "visible" });
                },
              ],
              [
                "HTTP 503 displays sanitized unavailable message",
                async () => {
                  apiResponse = { status: 503, body: {} };
                  await submitBtn.click();
                  await ws
                    .getByText("Playlist lookup is temporarily unavailable. Please try again later.")
                    .first()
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
                "/api/playlist-length": async () => {
                  playlistCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-comment-picker",
      tier: 2,
      feature: "youtube-comment-picker",
      title: "Comment Picker guards blank URL, handles empty comments, 0-match keyword disabling, javascript: XSS, bad date & 503/dedup (6 checks)",
      checkCount: 6,
      async run() {
        let commentCalls = 0;
        let apiResponse = { status: 200, body: {} };

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await gotoTool(page, ctx.baseUrl, "youtube-comment-picker");
            const ws = page.locator(".studio-console-3d");

            const urlInput = ws.getByLabel("Video URL");
            const loadBtn = ws.getByRole("button", { name: "Load Comments" });

            await runChecks("t2:youtube-comment-picker", [
              [
                "whitespace-only URL triggers validation with zero fetches",
                async () => {
                  await urlInput.fill("   ");
                  await loadBtn.click();
                  await ws.getByText("Please enter a video URL").first().waitFor({ state: "visible" });
                  assertEqual(commentCalls, 0, "Zero API calls on blank URL");
                },
              ],
              [
                "empty comments array displays No public top-level comments notice",
                async () => {
                  await urlInput.fill(YOUTUBE_URLS.validVideos.standard);
                  apiResponse = {
                    status: 200,
                    body: { videoId: "dQw4w9WgXcQ", comments: [] },
                  };
                  await loadBtn.click();
                  await ws
                    .getByText(/No public top-level comments were found on this video/i)
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "keyword filter matching 0 comments disables Pick a Winner button",
                async () => {
                  apiResponse = {
                    status: 200,
                    body: {
                      videoId: "dQw4w9WgXcQ",
                      comments: [
                        {
                          id: "c1",
                          text: "First entry from Alice",
                          authorDisplayName: "Alice",
                          authorChannelUrl: "javascript:alert(1)",
                          publishedAt: "invalid-date",
                          likeCount: 2,
                        },
                        {
                          id: "c2",
                          text: "Second entry from Alice",
                          authorDisplayName: "Alice",
                          authorChannelUrl: "javascript:alert(1)",
                          publishedAt: "invalid-date",
                          likeCount: 1,
                        },
                      ],
                    },
                  };
                  await loadBtn.click();
                  await ws.getByText(/1 qualified entries/i).waitFor({ state: "visible", timeout: 8_000 });

                  const filterInput = ws.getByLabel("Filter comments containing text");
                  await filterInput.fill("zzzz_nomatch");
                  await ws.getByText(/0 qualified entries/i).waitFor({ state: "visible" });
                  const pickBtn = ws.getByRole("button", { name: "Pick a Winner" });
                  assert(await pickBtn.isDisabled(), "Pick a Winner must be disabled when 0 qualified");
                  await filterInput.fill("");
                },
              ],
              [
                "javascript: authorChannelUrl is blocked from anchor rendering (isSafeHttpUrl)",
                async () => {
                  await ws.getByRole("button", { name: "Pick a Winner" }).click();
                  await ws.getByText(/We have a Winner!/i).waitFor({ state: "visible", timeout: 5_000 });
                  assertEqual(
                    await ws.locator('a[href^="javascript:"]').count(),
                    0,
                    "Zero javascript: href anchors in DOM",
                  );
                  assertEqual(
                    await ws.getByRole("link", { name: "View Channel" }).count(),
                    0,
                    "Unsafe View Channel anchor omitted",
                  );
                },
              ],
              [
                "invalid publishedAt displays Unknown date (never Invalid Date)",
                async () => {
                  await ws.getByText("Unknown date").waitFor({ state: "visible" });
                  const mainText = await ws.innerText();
                  assert(!mainText.includes("Invalid Date"), "Must never display Invalid Date");
                },
              ],
              [
                "deduplicate toggle switches 1<->2 entries and HTTP 503 degrades gracefully",
                async () => {
                  await ws.getByLabel("Filter Duplicates").uncheck();
                  await ws.getByText(/2 qualified entries/i).waitFor({ state: "visible" });
                  await ws.getByLabel("Filter Duplicates").check();
                  await ws.getByText(/1 qualified entries/i).waitFor({ state: "visible" });

                  apiResponse = { status: 503, body: {} };
                  await loadBtn.click();
                  await ws
                    .getByText("YouTube comment lookup is temporarily unavailable. Please try again later.")
                    .first()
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
                "/api/comment-picker": async () => {
                  commentCalls += 1;
                  return apiResponse;
                },
              },
            },
          },
        );
      },
    },
    {
      id: "t2:youtube-video-download-options",
      tier: 2,
      feature: "youtube-video-download-options",
      title: "Video Download Options Guide enforces pre-click state, click-gated intent switch, HTTPS/noopener links, zero scraper inputs & reload reset (5 checks)",
      checkCount: 5,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await gotoTool(page, ctx.baseUrl, "youtube-video-download-options");
          const ws = page.locator(".studio-console-3d");

          await runChecks("t2:youtube-video-download-options", [
            [
              "selecting an intent does not reveal guidance card until Show Official Option is clicked",
              async () => {
                await ws.getByRole("button", { name: /Offline viewing/i }).click();
                assertEqual(await ws.locator("ol li").count(), 0, "Steps hidden before click");
              },
            ],
            [
              "switching intent after reveal keeps previous guidance card until Show Official Option is clicked",
              async () => {
                await ws.getByRole("button", { name: /My own upload/i }).click();
                await ws.getByRole("button", { name: "Show Official Option" }).click();
                await ws
                  .getByRole("heading", { name: "Download your own upload from YouTube Studio" })
                  .waitFor({ state: "visible" });

                await ws.getByRole("button", { name: /Reuse a video/i }).click();
                await ws
                  .getByRole("heading", { name: "Download your own upload from YouTube Studio" })
                  .waitFor({ state: "visible" });

                await ws.getByRole("button", { name: "Show Official Option" }).click();
                await ws
                  .getByRole("heading", { name: "Get permission before reusing someone else's video" })
                  .waitFor({ state: "visible" });
              },
            ],
            [
              "all official external links use https://studio.youtube.com or https://support.google.com with rel=noopener noreferrer",
              async () => {
                for (const intentLabel of [
                  /My own upload/i,
                  /Offline viewing/i,
                  /Reuse a video/i,
                  /Share or embed/i,
                ]) {
                  await ws.getByRole("button", { name: intentLabel }).click();
                  await ws.getByRole("button", { name: "Show Official Option" }).click();
                  const extLink = ws.locator("a[target='_blank']").first();
                  const href = (await extLink.getAttribute("href")) || "";
                  const rel = (await extLink.getAttribute("rel")) || "";
                  assert(
                    href.startsWith("https://studio.youtube.com/") ||
                      href.startsWith("https://support.google.com/"),
                    `Unexpected guidance link: ${href}`,
                  );
                  assertIncludes(rel, "noopener", "External link must include rel=noopener");
                }
              },
            ],
            [
              "zero URL-scraper or third-party ripper inputs exist",
              async () => {
                const inputCount = await ws
                  .locator('input[type="url"], input[type="text"], textarea')
                  .count();
                assertEqual(inputCount, 0, "Zero URL/text inputs in policy guide");
              },
            ],
            [
              "reload resets page cleanly to unrevealed default state",
              async () => {
                await page.reload({ waitUntil: "load" });
                await page.locator("h1").first().waitFor({ state: "visible" });
                assertEqual(await ws.locator("ol li").count(), 0, "Guidance hidden after reload");
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-embed-code-generator",
      tier: 2,
      feature: "youtube-embed-code-generator",
      title: "Embed Code Generator disables Copy on bad URL, pins embed domain, checks start/end 0/1 bounds, autoplay+mute, loop+playlist & clipboard alert (6 checks)",
      checkCount: 6,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await installClipboardRejectMock(page);
          await gotoTool(page, ctx.baseUrl, "youtube-embed-code-generator");
          const ws = page.locator(".studio-console-3d");

          const urlInput = ws.locator("#embed-video-url");
          const copyBtn = ws.getByRole("button", { name: "Copy Code" });

          await runChecks("t2:youtube-embed-code-generator", [
            [
              "whitespace, non-YouTube URL (even with ?v=), and 10-char ID show error and disable Copy Code",
              async () => {
                for (const bad of [
                  "   ",
                  "https://evil.com/page",
                  "https://evil.com/watch?v=dQw4w9WgXcQ",
                  "short10chr",
                ]) {
                  await urlInput.fill(bad);
                  assert(await copyBtn.isDisabled(), `Copy Code disabled for ${bad}`);
                  assertEqual(
                    await ws.locator('iframe[title="YouTube Preview"]').count(),
                    0,
                    `Preview iframe hidden for ${bad}`,
                  );
                  await ws
                    .getByText(/Please enter a YouTube video URL|Invalid YouTube URL or video ID/i)
                    .first()
                    .waitFor({ state: "visible" });
                }
              },
            ],
            [
              "valid m.youtube.com URL pins iframe src strictly to www.youtube-nocookie.com in Privacy Mode",
              async () => {
                await urlInput.fill("https://m.youtube.com/watch?v=dQw4w9WgXcQ");
                const previewIframe = ws.locator('iframe[title="YouTube Preview"]');
                await previewIframe.waitFor({ state: "visible" });
                const iframeSrc = (await previewIframe.getAttribute("src")) || "";
                const parsed = new URL(iframeSrc);
                assertEqual(parsed.hostname, "www.youtube-nocookie.com", "Iframe pinned to YouTube privacy host");
                assertIncludes(parsed.pathname, "/embed/dQw4w9WgXcQ", "Extracted video ID");
              },
            ],
            [
              "startTime/endTime boundary 0/-5/abc omit params while 1 injects start=1 & end=1",
              async () => {
                const startBox = ws.locator("#embed-start-time");
                const endBox = ws.locator("#embed-end-time");

                for (const omitVal of ["0", "-5"]) {
                  await startBox.fill(omitVal);
                  await endBox.fill(omitVal);
                  const code = await ws.locator("pre").first().innerText();
                  assert(!code.includes("start="), `start= omitted for ${omitVal}`);
                  assert(!code.includes("end="), `end= omitted for ${omitVal}`);
                }

                await startBox.fill("1");
                await endBox.fill("1");
                const code = await ws.locator("pre").first().innerText();
                assertIncludes(code, "start=1", "start=1 included");
                assertIncludes(code, "end=1", "end=1 included");
              },
            ],
            [
              "autoplay=true forces mute=1 even when Start Video Muted is unchecked",
              async () => {
                const muteBox = ws.getByLabel("Start Video Muted");
                const autoplayBox = ws.getByLabel(/Autoplay Video/i);
                if (await muteBox.isChecked()) await muteBox.uncheck();
                await autoplayBox.check();
                const code = await ws.locator("pre").first().innerText();
                assertIncludes(code, "autoplay=1", "autoplay=1 present");
                assertIncludes(code, "mute=1", "mute=1 forced by autoplay");
              },
            ],
            [
              "loop=true injects playlist=${videoId}",
              async () => {
                await ws.getByLabel("Loop Video Continuously").check();
                const code = await ws.locator("pre").first().innerText();
                assertIncludes(code, "loop=1", "loop=1 present");
                assertIncludes(code, "playlist=dQw4w9WgXcQ", "playlist=videoId injected for loop");
              },
            ],
            [
              "clipboard write rejection shows inline [role='alert'] error without pageerror",
              async () => {
                await copyBtn.click();
                await ws
                  .locator('[role="alert"]')
                  .filter({ hasText: /Copy failed — your browser blocked clipboard access/i })
                  .waitFor({ state: "visible", timeout: 5_000 });
              },
            ],
          ]);
        });
      },
    },
    {
      id: "t2:youtube-loudness-checker",
      tier: 2,
      feature: "youtube-loudness-checker",
      title: "Loudness Checker rejects 0B/corrupt/non-audio/>250MB files, detects clipping, distinguishes quiet vs loud & handles clipboard error (6 checks)",
      checkCount: 6,
      async run() {
        const quietWav = createWavBuffer(AUDIO_FIXTURES.quiet);
        const loudWav = createWavBuffer(AUDIO_FIXTURES.loud);
        const clippedWav = createWavBuffer(AUDIO_FIXTURES.clipping);

        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await installClipboardRejectMock(page);
            await gotoTool(page, ctx.baseUrl, "youtube-loudness-checker");
            const ws = page.locator(".studio-console-3d");
            const fileInput = ws.locator('input[type="file"]');

            await runChecks("t2:youtube-loudness-checker", [
              [
                "0-byte and corrupt WAV files display decode ErrorNotice",
                async () => {
                  await fileInput.setInputFiles({
                    name: "empty.wav",
                    mimeType: "audio/wav",
                    buffer: Buffer.alloc(0),
                  });
                  await ws
                    .getByText(/Could not decode this audio file|Unable to decode audio data|no audio samples/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 8_000 });

                  await fileInput.setInputFiles({
                    name: "bad.wav",
                    mimeType: "audio/wav",
                    buffer: Buffer.from("not a real wav header"),
                  });
                  await ws
                    .getByText(/Could not decode this audio file|Unable to decode audio data/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                "non-audio MIME upload (document.txt) is rejected cleanly",
                async () => {
                  await fileInput.setInputFiles({
                    name: "document.txt",
                    mimeType: "text/plain",
                    buffer: Buffer.from("plain text file"),
                  });
                  await ws
                    .getByText(/Could not decode this audio file|Unable to decode audio data/i)
                    .first()
                    .waitFor({ state: "visible", timeout: 8_000 });
                },
              ],
              [
                ">250MB synthetic file is rejected immediately by size guard",
                async () => {
                  await dispatchOversizedFile(page, '.studio-console-3d input[type="file"]', {
                    name: "massive.wav",
                    type: "audio/wav",
                    size: 250 * 1024 * 1024 + 1,
                  });
                  await ws
                    .getByText("Please select an audio file under 250 MB for smooth browser decoding.")
                    .waitFor({ state: "visible" });
                },
              ],
              [
                "clipping WAV reports >= 1 Clipped Samples",
                async () => {
                  await fileInput.setInputFiles({
                    name: "clipped.wav",
                    mimeType: "audio/wav",
                    buffer: clippedWav,
                  });
                  await ws.getByText("clipped.wav").waitFor({ state: "visible", timeout: 10_000 });
                  await ws.getByText(/peaks highlighted in red/i).waitFor({ state: "visible" });
                },
              ],
              [
                "quiet (0.25) vs loud (0.55) WAVs cross -14 LUFS boundary with + vs - gain adjustments",
                async () => {
                  await fileInput.setInputFiles({
                    name: "quiet.wav",
                    mimeType: "audio/wav",
                    buffer: quietWav,
                  });
                  await ws.getByText("quiet.wav").waitFor({ state: "visible", timeout: 10_000 });
                  await ws.getByText("Needs gain boost (YT won't turn up)").waitFor({ state: "visible" });
                  await ws.getByText(/\+\d+\.\d+ dB/).first().waitFor({ state: "visible" });

                  await fileInput.setInputFiles({
                    name: "loud.wav",
                    mimeType: "audio/wav",
                    buffer: loudWav,
                  });
                  await ws.getByText("loud.wav").waitFor({ state: "visible", timeout: 10_000 });
                  await ws.getByText(/YouTube normalizes down \d+\.\d+ dB/i).waitFor({ state: "visible" });
                  await ws.getByText(/-\d+\.\d+ dB/).first().waitFor({ state: "visible" });
                },
              ],
              [
                "clipboard write rejection on Copy Report displays inline ErrorNotice without pageerror",
                async () => {
                  await ws.getByRole("button", { name: /Copy Report/i }).click();
                  await ws.getByText("Clipboard unavailable").waitFor({ state: "visible" });
                  await ws
                    .getByText("Copy failed — browser blocked clipboard access.")
                    .waitFor({ state: "visible" });
                },
              ],
            ]);
          },
          { allowConsoleErrors: true },
        );
      },
    },
  ];
}
