import { waitForToolHydration, withPage } from "../lib/browser.mjs";
import { apiRequest, assert, assertEqual, assertIncludes, loadToolsRegistry } from "../lib/env.mjs";
import { API_FIXTURES } from "../lib/fixtures.mjs";

export const tier = 3;
export const checkCount = 10;

async function extractSeoSnapshot(page) {
  return page.evaluate(() => {
    const h1Els = Array.from(document.querySelectorAll("h1"));
    const description =
      document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() || "";
    const robots =
      document.querySelector('meta[name="robots"]')?.getAttribute("content")?.trim() || "";
    const canonical =
      document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || "";
    const jsonLdNodes = [];
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const parsed = JSON.parse((s.textContent || "").trim());
        if (Array.isArray(parsed["@graph"])) jsonLdNodes.push(...parsed["@graph"]);
        else if (Array.isArray(parsed)) jsonLdNodes.push(...parsed);
        else if (parsed && typeof parsed === "object") jsonLdNodes.push(parsed);
      } catch {
        // Ignore parse errors; verified below
      }
    }
    const faqQuestions = Array.from(document.querySelectorAll("details > summary"))
      .map((el) => (el.textContent || "").trim())
      .filter(Boolean);
    return {
      h1Count: h1Els.length,
      h1Text: (h1Els[0]?.textContent || "").trim(),
      description,
      robots,
      canonical,
      jsonLdNodes,
      faqQuestions,
    };
  });
}

function hasJsonLdType(nodes, typeName) {
  return nodes.some((n) => {
    const t = n?.["@type"];
    return Array.isArray(t) ? t.includes(typeName) : t === typeName;
  });
}

export function getTests(ctx) {
  return [
    {
      id: "t3:prog:home-to-tools-filter-to-category",
      tier: 3,
      feature: "programmatic-routing",
      title: "Home -> /tools -> ToolsFilterBar ('sponsorship') -> /tools/analytics-tools -> Earnings Calculator",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          const homeRes = await page.goto(ctx.baseUrl, { waitUntil: "load", timeout: 45_000 });
          assertEqual(homeRes?.status(), 200, "Home page 200");

          await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
          await waitForToolHydration(page, 25_000);

          const searchBox = page.getByLabel("Search YouTube tools");
          await searchBox.fill("sponsorship");
          await page.getByText(/matching tool/i).waitFor({ state: "visible" });
          await page.getByText("YouTube Sponsorship Rate Calculator").first().waitFor({ state: "visible" });

          await page.getByRole("button", { name: "Reset filters" }).click();

          await page.goto(`${ctx.baseUrl}/tools/analytics-tools`, { waitUntil: "load", timeout: 45_000 });
          await page.locator("h1").first().waitFor({ state: "visible" });
          await page.locator('a[href="/tools/youtube-earnings-calculator"]').first().click();
          await page.waitForURL((u) => u.pathname === "/tools/youtube-earnings-calculator", {
            timeout: 15_000,
          });
          await waitForToolHydration(page, 25_000);
          await page.getByRole("button", { name: "Calculate Revenue" }).waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:prog:country-redirect-us-to-usa-and-calc",
      tier: 3,
      feature: "programmatic-routing",
      title: "/tools/youtube-earnings-calculator/us 308 redirects to /usa with indexable SEO, $8.50 US RPM & live calc",
      checkCount: 1,
      async run() {
        const redir = await apiRequest(ctx.baseUrl, "/tools/youtube-earnings-calculator/us", {
          redirect: "manual",
        });
        assert([301, 302, 307, 308].includes(redir.status), `Expected redirect for /us, got ${redir.status}`);
        assertIncludes(redir.headers.location || "", "/tools/youtube-earnings-calculator/usa", "Target /usa");

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          const res = await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/usa`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          assertEqual(res?.status(), 200, "/usa page 200");
          await waitForToolHydration(page, 25_000);

          const snap = await extractSeoSnapshot(page);
          assert(!snap.robots.toLowerCase().includes("noindex"), "/usa must be indexable");
          assertEqual(await page.getByLabel("Est. RPM ($ USD Base)").inputValue(), "8.5", "US default $8.50 RPM");

          await page.getByLabel("Monthly Views").fill("200k");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,700", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:prog:country-tier1-vs-tier3-noindex",
      tier: 3,
      feature: "programmatic-routing",
      title: "Country Tier-1 /uk (indexable GBP £) vs Tier-3 /india (noindex, follow, INR ₹, still interactive)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/uk`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const ukSnap = await extractSeoSnapshot(page);
          assert(!ukSnap.robots.toLowerCase().includes("noindex"), "/uk indexable");
          assertEqual(await page.getByLabel("All supported currencies").inputValue(), "GBP", "/uk defaults GBP");
          await page.getByText(/£/, { exact: false }).first().waitFor({ state: "visible" });

          // Clear persisted currency before visiting /india so country default INR takes effect
          await page.evaluate(() => window.localStorage.removeItem("yt_preferred_currency"));
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator/india`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const inSnap = await extractSeoSnapshot(page);
          assertIncludes(inSnap.robots.toLowerCase(), "noindex", "/india sets noindex");
          assertEqual(await page.getByLabel("All supported currencies").inputValue(), "INR", "/india defaults INR");
          await page.getByText(/₹/, { exact: false }).first().waitFor({ state: "visible" });

          await page.getByLabel("Monthly Views").fill("100000");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.locator(".studio-console-3d").getByText("Monthly AdSense", { exact: true }).waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:prog:country-invalid-code-redirect",
      tier: 3,
      feature: "programmatic-routing",
      title: "Invalid country codes (/in, /gb) and retired niche paths (/gaming) redirect 308 (no soft-404 200)",
      checkCount: 1,
      async run() {
        for (const subPath of [
          "/tools/youtube-earnings-calculator/in",
          "/tools/youtube-earnings-calculator/gb",
          "/tools/youtube-earnings-calculator/gaming",
        ]) {
          const res = await apiRequest(ctx.baseUrl, subPath, { redirect: "manual" });
          assert(
            [301, 302, 307, 308, 404].includes(res.status),
            `Expected redirect/404 for ${subPath}, got ${res.status}`,
          );
          if (res.status !== 404) {
            assertIncludes(
              res.headers.location || "",
              "/tools/youtube-earnings-calculator",
              `${subPath} redirects to canonical parent tool`,
            );
          }
        }
      },
    },
    {
      id: "t3:prog:state-tax-california-vs-texas",
      tier: 3,
      feature: "programmatic-routing",
      title: "State creator tax /california (indexable, $250K preset, scorp/writeoffs tabs) vs /texas ($0 tax) vs /wyoming (noindex)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          // California
          await page.goto(`${ctx.baseUrl}/tools/creator-tax-calculator/california`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const caSnap = await extractSeoSnapshot(page);
          assert(!caSnap.robots.toLowerCase().includes("noindex"), "/california indexable");

          await page.getByRole("button", { name: "$250K" }).click();
          await page.getByText(/California Net Creator Profit: \$250,000\/year/i).waitFor({
            state: "visible",
          });
          await page.getByRole("tab", { name: /CA Gear & Studio Write-Offs/i }).click();
          await page.getByLabel(/Gross Annual Creator Revenue/i).waitFor({ state: "visible" });
          await page.getByRole("tab", { name: /CA Custom S-Corp Modeler/i }).click();

          // Texas
          await page.goto(`${ctx.baseUrl}/tools/creator-tax-calculator/texas`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          await page.locator(".studio-console-3d").getByText("0% state income tax", { exact: true }).waitFor({ state: "visible" });
          await page.locator(".studio-console-3d").getByText(/Annual Fee:\s*\$0\/yr/i).waitFor({ state: "visible" });

          // Wyoming (noindex with self-canonical)
          await page.goto(`${ctx.baseUrl}/tools/creator-tax-calculator/wyoming`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          const wySnap = await extractSeoSnapshot(page);
          assertIncludes(wySnap.robots.toLowerCase(), "noindex", "/wyoming sets noindex");
          assertIncludes(wySnap.canonical, "/tools/creator-tax-calculator/wyoming", "/wyoming self-canonical");
        });
      },
    },
    {
      id: "t3:prog:embed-vs-full-tool-parity",
      tier: 3,
      feature: "embed-isolation",
      title: "Full /tools/youtube-earnings-calculator (AdSlot + aside + footer) vs /embed/tools/... (0 ads, noindex, interactive)",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(`${ctx.baseUrl}/tools/youtube-earnings-calculator`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          const fullState = await page.evaluate(() => ({
            ads: document.querySelectorAll("[data-ad-slot-container]").length,
            asides: document.querySelectorAll("aside").length,
            footers: document.querySelectorAll("footer").length,
          }));
          assert(fullState.ads >= 2, "Full tool page renders >=2 AdSlot containers");
          assert(fullState.asides >= 1, "Full tool page renders <aside>");
          assert(fullState.footers >= 1, "Full tool page renders <footer>");

          const embedRes = await page.goto(
            `${ctx.baseUrl}/embed/tools/youtube-earnings-calculator`,
            { waitUntil: "load", timeout: 45_000 },
          );
          assertEqual(embedRes?.status(), 200, "/embed/tools/youtube-earnings-calculator 200");
          const frameAncestors = embedRes?.headers()["content-security-policy"] || "";
          assertIncludes(frameAncestors, "frame-ancestors *", "Embed CSP allows frame-ancestors *");

          await waitForToolHydration(page, 25_000);
          const embedSnap = await extractSeoSnapshot(page);
          assertIncludes(embedSnap.robots.toLowerCase(), "noindex", "Embed sets noindex");
          assertIncludes(embedSnap.canonical, "/tools/youtube-earnings-calculator", "Embed canonical points to parent");

          const embedDom = await page.evaluate(() => ({
            ads: document.querySelectorAll("[data-ad-slot-container], ins.adsbygoogle").length,
            footers: document.querySelectorAll("footer").length,
          }));
          assertEqual(embedDom.ads, 0, "Zero ads in embed widget");
          assertEqual(embedDom.footers, 0, "Zero footer in embed widget");

          await page.getByText("Powered by YouTube Tools Hub").waitFor({ state: "visible" });
          await page.getByLabel("Monthly Views").fill("200000");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:prog:embed-code-generator-to-embed-route",
      tier: 3,
      feature: "embed-isolation",
      title: "Embed Code Generator (youtube-nocookie + JSX) + /embed/tools/youtube-thumbnail-ab-test-calculator hydrates & computes",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          await page.goto(`${ctx.baseUrl}/tools/youtube-embed-code-generator`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          assertIncludes(
            await page.locator("pre").first().innerText(),
            "youtube-nocookie.com/embed/",
            "Default nocookie snippet",
          );
          await page.getByRole("button", { name: "React JSX" }).click();
          assertIncludes(await page.locator("pre").first().innerText(), "className=", "React JSX className");

          await page.goto(`${ctx.baseUrl}/embed/tools/youtube-thumbnail-ab-test-calculator`, {
            waitUntil: "load",
            timeout: 45_000,
          });
          await waitForToolHydration(page, 25_000);
          await page.locator('input[placeholder="24500"]').fill("100000");
          await page.locator('input[placeholder="1180"]').fill("4000");
          await page.locator('input[placeholder="24200"]').fill("100000");
          await page.locator('input[placeholder="1510"]').fill("6500");
          await page.getByText("Statistically Significant Winner").waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t3:prog:toolshell-vs-dynamic-tool-parity",
      tier: 3,
      feature: "toolshell-seo-parity",
      title: "Dedicated <ToolShell> (/youtube-earnings-calculator) & dynamic /tools/[slug] (/youtube-title-generator) share full SEO & CLS invariants",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const routePath of [
            "/tools/youtube-earnings-calculator",
            "/tools/youtube-title-generator",
          ]) {
            await page.goto(`${ctx.baseUrl}${routePath}`, { waitUntil: "load", timeout: 45_000 });
            await waitForToolHydration(page, 25_000);
            const snap = await extractSeoSnapshot(page);
            assertEqual(snap.h1Count, 1, `Single H1 on ${routePath}`);
            assert(
              snap.description.length > 20 && snap.description.length < 165,
              `Meta description <165 chars on ${routePath} (got ${snap.description.length})`,
            );
            assert(hasJsonLdType(snap.jsonLdNodes, "SoftwareApplication"), `SoftwareApplication JSON-LD on ${routePath}`);
            assert(hasJsonLdType(snap.jsonLdNodes, "BreadcrumbList"), `BreadcrumbList JSON-LD on ${routePath}`);
            assert(hasJsonLdType(snap.jsonLdNodes, "FAQPage"), `FAQPage JSON-LD on ${routePath}`);
            assert(snap.faqQuestions.length >= 4, `>=4 visible FAQ accordion items on ${routePath}`);

            const minH = await page.evaluate(() => {
              const el = document.querySelector('[data-ad-slot-container="in-article"]');
              return el ? parseFloat(window.getComputedStyle(el).minHeight) || 0 : 0;
            });
            assert(minH >= 280, `Zero-CLS min-height >=280px on ${routePath} (got ${minH})`);
          }
        });
      },
    },
    {
      id: "t3:prog:api-tools-and-mcp-dynamic-count",
      tier: 3,
      feature: "machine-readable-parity",
      title: "/api/tools, /api/tools/[slug], /api/mcp (all 8 tools), /llms.txt & /.well-known/ai.txt report dynamic 52 count",
      checkCount: 1,
      async run() {
        const { tools } = loadToolsRegistry();
        assertEqual(tools.length, 52, "Registry has 52 tools");

        const apiTools = await apiRequest(ctx.baseUrl, "/api/tools");
        assertEqual(apiTools.status, 200, "/api/tools 200");
        assertEqual(apiTools.json?._meta?.total_tools, 52, "/api/tools dynamic 52 count");

        const singleTool = await apiRequest(ctx.baseUrl, "/api/tools/youtube-earnings-calculator");
        assertEqual(singleTool.status, 200, "/api/tools/youtube-earnings-calculator 200");

        const mcpCalls = [
          API_FIXTURES.mcpPayloads.initialize,
          API_FIXTURES.mcpPayloads.toolsList,
          API_FIXTURES.mcpPayloads.listTools,
          API_FIXTURES.mcpPayloads.estimateEarnings,
          API_FIXTURES.mcpPayloads.getCountryCpmRates,
          API_FIXTURES.mcpPayloads.getThumbnailUrls,
          API_FIXTURES.mcpPayloads.estimateSponsorshipRate,
          API_FIXTURES.mcpPayloads.estimateChannelValuation,
          API_FIXTURES.mcpPayloads.estimateShortsEarnings,
          API_FIXTURES.mcpPayloads.calculateTaxDeductions,
        ];
        for (let idx = 0; idx < mcpCalls.length; idx += 1) {
          const payload = mcpCalls[idx];
          const res = await apiRequest(ctx.baseUrl, "/api/mcp", {
            method: "POST",
            headers: { "X-Forwarded-For": `10.34.4.${idx + 1}` },
            body: payload,
          });
          assertEqual(res.status, 200, `MCP ${payload.params?.name || payload.method} 200`);
        }

        const llms = await apiRequest(ctx.baseUrl, "/llms.txt");
        assertIncludes(llms.text, "providing 52 creator tools", "/llms.txt dynamic 52 count");

        const aiTxt = await apiRequest(ctx.baseUrl, "/.well-known/ai.txt");
        assertIncludes(aiTxt.text, "Fact-Tool-Count: 52", "/.well-known/ai.txt dynamic 52 count");
      },
    },
    {
      id: "t3:prog:watch-xray-to-earnings-and-tools",
      tier: 3,
      feature: "watch-bridge-handoff",
      title: "/watch?v= (250k views X-Ray) 'Model exact RPM ->' -> Earnings Calculator (?views=250000 prefill)",
      checkCount: 1,
      async run() {
        await withPage(
          ctx.browser,
          ctx.baseUrl,
          async ({ page }) => {
            await page.goto(`${ctx.baseUrl}/watch?v=dQw4w9WgXcQ`, {
              waitUntil: "load",
              timeout: 45_000,
            });
            await waitForToolHydration(page, 25_000);
            await page.locator("h1").filter({ hasText: "Packaging Audit Target" }).waitFor({ state: "visible", timeout: 10_000 });

            await page.getByRole("link", { name: /Model exact RPM/i }).click();
            await page.waitForURL((u) => u.pathname === "/tools/youtube-earnings-calculator", {
              timeout: 15_000,
            });
            await waitForToolHydration(page, 25_000);
            assertEqual(await page.getByLabel("Monthly Views").inputValue(), "250000", "250000 views prefilled");
            await page.getByText("$625", { exact: false }).first().waitFor({ state: "visible" });
          },
          {
            handlers: {
              api: {
                "/api/video-xray": {
                  status: 200,
                  body: {
                    success: true,
                    videoId: "dQw4w9WgXcQ",
                    source: "youtube-api",
                    video: {
                      title: "Packaging Audit Target",
                      channelTitle: "Creator Lab",
                      channelId: "UC1234567890123456789012",
                      publishedAt: "2026-01-15T12:00:00Z",
                      daysSincePublished: 30,
                      durationSeconds: 600,
                      durationFormatted: "10:00",
                      views: 250000,
                      likes: 10000,
                      commentsCount: 300,
                      viewsPerDay: 8333,
                      likeRatePct: 4.0,
                      engagementRatePct: 4.12,
                      tags: ["packaging"],
                      tagCharsUsed: 9,
                      descriptionLength: 200,
                      descriptionLinkCount: 1,
                      chapters: [],
                      hasZeroStartChapter: false,
                    },
                    packaging: {
                      score: 85,
                      titleLength: 22,
                      titleStatus: "optimal",
                      mobilePreview: "Packaging Audit Target",
                      checks: [],
                    },
                    revenueBand: {
                      globalMin: 375,
                      globalMax: 1000,
                      tier1Min: 1250,
                      tier1Max: 3000,
                    },
                    comments: {
                      status: "ok",
                      scannedCount: 20,
                      questions: [],
                      topThemes: [],
                    },
                  },
                },
                "/api/transcript": {
                  status: 200,
                  body: {
                    success: true,
                    hasCaptions: false,
                    videoId: "dQw4w9WgXcQ",
                    title: "Packaging Audit Target",
                    channel: "Creator Lab",
                    lines: [],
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
