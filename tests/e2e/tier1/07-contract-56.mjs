import { waitForToolHydration, withPage } from "../lib/browser.mjs";
import {
  apiRequest,
  assert,
  assertEqual,
  assertIncludes,
  loadToolsRegistry,
} from "../lib/env.mjs";
import { API_FIXTURES, PROGRAMMATIC_ROUTES } from "../lib/fixtures.mjs";

export const tier = 1;
export const checkCount = 6;

async function visitAndCheck(page, url, expectedStatus = 200) {
  const res = await page.goto(url, {
    waitUntil: "load",
    timeout: 45_000,
  });
  assert(Boolean(res), `No HTTP response for ${url}`);
  assertEqual(res.status(), expectedStatus, `HTTP status for ${url}`);
  return res;
}

async function extractSeoSnapshot(page) {
  return page.evaluate(() => {
    const h1Els = Array.from(document.querySelectorAll("h1"));
    const h1Texts = h1Els.map((el) => (el.textContent || "").trim()).filter(Boolean);
    const descEl = document.querySelector('meta[name="description"]');
    const description = descEl ? (descEl.getAttribute("content") || "").trim() : "";
    const robotsEl = document.querySelector('meta[name="robots"]');
    const robots = robotsEl ? (robotsEl.getAttribute("content") || "").trim() : "";
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    const canonical = canonicalEl ? (canonicalEl.getAttribute("href") || "").trim() : "";
    const adsenseMetaEl = document.querySelector('meta[name="google-adsense-account"]');
    const adsenseAccount = adsenseMetaEl
      ? (adsenseMetaEl.getAttribute("content") || "").trim()
      : "";

    const jsonLdNodes = [];
    const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    for (const s of scripts) {
      const raw = (s.textContent || "").trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed["@graph"])) {
          jsonLdNodes.push(...parsed["@graph"]);
        } else if (Array.isArray(parsed)) {
          jsonLdNodes.push(...parsed);
        } else if (parsed && typeof parsed === "object") {
          jsonLdNodes.push(parsed);
        }
      } catch {
        // Invalid JSON-LD is caught by checking expected nodes below
      }
    }

    const faqAccordionQuestions = Array.from(document.querySelectorAll("details > summary"))
      .map((el) => (el.textContent || "").trim())
      .filter(Boolean);

    return {
      h1Count: h1Els.length,
      h1Texts,
      description,
      robots,
      canonical,
      adsenseAccount,
      jsonLdNodes,
      faqAccordionQuestions,
    };
  });
}

function getNodeTypes(node) {
  const t = node?.["@type"];
  return Array.isArray(t) ? t : t ? [t] : [];
}

function findNodeByType(nodes, typeName) {
  return nodes.find((n) => getNodeTypes(n).includes(typeName)) || null;
}

export function getTests(ctx) {
  return [
    {
      id: "t1:c56:tool-shell-seo-jsonld",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.1: Dedicated <ToolShell> & dynamic /tools/[slug] routes render single H1, meta <165 chars, @graph JSON-LD & matching FaqAccordion",
      checkCount: 1,
      async run() {
        const routes = [
          "/tools/youtube-earnings-calculator",
          "/tools/youtube-transcript-downloader",
          "/tools/youtube-title-generator",
          "/tools/youtube-thumbnail-downloader",
        ];

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const routePath of routes) {
            await visitAndCheck(page, `${ctx.baseUrl}${routePath}`, 200);
            await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
            await waitForToolHydration(page, 25_000);

            const snap = await extractSeoSnapshot(page);
            assertEqual(snap.h1Count, 1, `Single H1 on ${routePath}`);
            assert(snap.h1Texts[0]?.length > 3, `Non-empty H1 on ${routePath}`);
            assert(
              snap.description.length > 20 && snap.description.length < 165,
              `Meta description length (${snap.description.length}) on ${routePath} must be 21..164`,
            );
            assert(snap.canonical.length > 0, `Canonical link present on ${routePath}`);

            const breadcrumb = findNodeByType(snap.jsonLdNodes, "BreadcrumbList");
            assert(
              breadcrumb && Array.isArray(breadcrumb.itemListElement) && breadcrumb.itemListElement.length >= 3,
              `BreadcrumbList JSON-LD on ${routePath}`,
            );

            const softwareApp = findNodeByType(snap.jsonLdNodes, "SoftwareApplication");
            assert(
              softwareApp && typeof softwareApp.name === "string" && softwareApp.name.length > 0,
              `SoftwareApplication JSON-LD on ${routePath}`,
            );

            const faqPage = findNodeByType(snap.jsonLdNodes, "FAQPage");
            assert(
              faqPage && Array.isArray(faqPage.mainEntity) && faqPage.mainEntity.length >= 4,
              `FAQPage JSON-LD >= 4 questions on ${routePath}`,
            );

            assertEqual(
              snap.faqAccordionQuestions.length,
              faqPage.mainEntity.length,
              `Visible FaqAccordion count matches FAQPage mainEntity on ${routePath}`,
            );

            for (const entry of faqPage.mainEntity) {
              const q = String(entry?.name || "").trim();
              assert(
                snap.faqAccordionQuestions.includes(q),
                `FAQ question "${q}" rendered in visible FaqAccordion on ${routePath}`,
              );
            }

            // Toggle first FAQ accordion item and verify answer matches JSON-LD
            const firstDetails = page.locator("details").first();
            await firstDetails.locator("summary").scrollIntoViewIfNeeded();
            await firstDetails.locator("summary").click();
            const isOpen = await firstDetails.evaluate((el) => el.hasAttribute("open"));
            assertEqual(isOpen, true, `First FaqAccordion <details> opens on ${routePath}`);
            const firstAnswer = (await firstDetails.locator("p").first().innerText()).trim();
            assertEqual(
              firstAnswer,
              String(faqPage.mainEntity[0]?.acceptedAnswer?.text || "").trim(),
              `First FaqAccordion answer matches JSON-LD on ${routePath}`,
            );
          }
        });
      },
    },
    {
      id: "t1:c56:adsense-zero-cls",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.2: Tool pages & hubs include ca-pub-1328083083403070, reserved min-h-[100px]/[280px] Zero-CLS containers & Advertisement label",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const routePath of [
            "/tools/youtube-earnings-calculator",
            "/tools/youtube-title-generator",
          ]) {
            await visitAndCheck(page, `${ctx.baseUrl}${routePath}`, 200);
            await waitForToolHydration(page, 25_000);

            const adAudit = await page.evaluate(() => {
              const metaClient =
                document
                  .querySelector('meta[name="google-adsense-account"]')
                  ?.getAttribute("content") || "";
              const adScript = Boolean(
                document.querySelector(
                  'script[src*="ca-pub-1328083083403070"]',
                ),
              );
              const insClients = Array.from(document.querySelectorAll("ins.adsbygoogle")).map(
                (el) => el.getAttribute("data-ad-client") || "",
              );
              const containers = Array.from(
                document.querySelectorAll("[data-ad-slot-container]"),
              ).map((el) => {
                const style = window.getComputedStyle(el);
                return {
                  preset: el.getAttribute("data-ad-slot-container"),
                  minHeightPx: parseFloat(style.minHeight) || 0,
                  text: (el.textContent || "").trim(),
                };
              });
              const hasAside = Boolean(document.querySelector("aside"));
              const hasStudioConsole = Boolean(document.querySelector(".studio-console-3d"));
              return {
                metaClient,
                adScript,
                insClients,
                containers,
                hasAside,
                hasStudioConsole,
              };
            });

            assertEqual(
              adAudit.metaClient,
              "ca-pub-1328083083403070",
              `AdSense account meta tag on ${routePath}`,
            );
            assert(
              adAudit.adScript || adAudit.insClients.includes("ca-pub-1328083083403070"),
              `AdSense client ca-pub-1328083083403070 active on ${routePath}`,
            );
            assert(adAudit.hasAside, `Desktop sidebar <aside> rendered on ${routePath}`);
            assert(adAudit.hasStudioConsole, `.studio-console-3d workspace rendered on ${routePath}`);

            const inArticle = adAudit.containers.find((c) => c.preset === "in-article");
            const sidebar = adAudit.containers.find((c) => c.preset === "sidebar");
            assert(Boolean(inArticle), `in-article AdSlot container present on ${routePath}`);
            assert(Boolean(sidebar), `sidebar AdSlot container present on ${routePath}`);
            assert(
              inArticle.minHeightPx >= 280,
              `in-article min-height (${inArticle.minHeightPx}px) >= 280px on ${routePath}`,
            );
            assert(
              sidebar.minHeightPx >= 280,
              `sidebar min-height (${sidebar.minHeightPx}px) >= 280px on ${routePath}`,
            );
            assert(
              adAudit.containers.some((c) => /Advertisement/i.test(c.text)),
              `Visible "Advertisement" micro-label rendered inside AdSlot on ${routePath}`,
            );
          }

          // Verify leaderboard min-h-[100px] on category hub
          await visitAndCheck(page, `${ctx.baseUrl}/tools/thumbnail-tools`, 200);
          const leaderboardInfo = await page.evaluate(() => {
            const el = document.querySelector('[data-ad-slot-container="leaderboard"]');
            if (!el) return null;
            return {
              minHeightPx: parseFloat(window.getComputedStyle(el).minHeight) || 0,
              text: (el.textContent || "").trim(),
            };
          });
          assert(Boolean(leaderboardInfo), "Leaderboard AdSlot present on /tools/thumbnail-tools");
          assert(
            leaderboardInfo.minHeightPx >= 100,
            `Leaderboard min-height (${leaderboardInfo.minHeightPx}px) >= 100px`,
          );
          assertIncludes(
            leaderboardInfo.text,
            "Advertisement",
            "Advertisement label on leaderboard AdSlot",
          );
        });
      },
    },
    {
      id: "t1:c56:programmatic-country-state",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.3: Programmatic country & US state routes (/usa, /india, /us redirect, /california, /texas) render HTTP 200 with <ToolShell> & calculators",
      checkCount: 1,
      async run() {
        // Verify /us shorthand alias redirects cleanly to canonical /usa
        const usRedirect = await apiRequest(
          ctx.baseUrl,
          "/tools/youtube-earnings-calculator/us",
          { redirect: "manual", headers: { "X-Forwarded-For": "10.20.56.10" } },
        );
        assert(
          [301, 302, 307, 308].includes(usRedirect.status),
          `Expected redirect status for /us, got ${usRedirect.status}`,
        );
        assertIncludes(
          usRedirect.headers.location || "",
          "/tools/youtube-earnings-calculator/usa",
          "Redirect target for /us",
        );

        // Verify unknown subpath under /tools/youtube-earnings-calculator/* redirects
        // permanently via /tools/[slug]/[niche] to the canonical parent tool (no soft-404 200)
        const unknownCountry = await apiRequest(
          ctx.baseUrl,
          "/tools/youtube-earnings-calculator/unknown-country",
          { redirect: "manual", headers: { "X-Forwarded-For": "10.20.56.10" } },
        );
        assert(
          [301, 302, 307, 308, 404].includes(unknownCountry.status),
          `Expected redirect or 404 for unknown country slug, got ${unknownCountry.status}`,
        );
        if (unknownCountry.status !== 404) {
          assertIncludes(
            unknownCountry.headers.location || "",
            "/tools/youtube-earnings-calculator",
            "Unknown country subpath redirects to canonical parent tool",
          );
        }

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          const countryCases = [
            { path: "/tools/youtube-earnings-calculator/usa", expectNoindex: false, label: "United States" },
            { path: "/tools/youtube-earnings-calculator/india", expectNoindex: true, label: "India" },
          ];

          for (const item of countryCases) {
            await visitAndCheck(page, `${ctx.baseUrl}${item.path}`, 200);
            await waitForToolHydration(page, 25_000);

            const snap = await extractSeoSnapshot(page);
            assertEqual(snap.h1Count, 1, `Single H1 on ${item.path}`);
            assertIncludes(snap.h1Texts[0], item.label, `H1 mentions ${item.label}`);
            assert(
              snap.description.length > 20 && snap.description.length < 165,
              `Meta description < 165 chars on ${item.path}`,
            );
            assert(snap.canonical.length > 0, `Canonical URL present on ${item.path}`);
            if (item.expectNoindex) {
              assertIncludes(snap.robots.toLowerCase(), "noindex", `Tier-3 noindex on ${item.path}`);
            } else {
              assert(
                !snap.robots.toLowerCase().includes("noindex"),
                `Tier-1 indexable on ${item.path}`,
              );
            }

            // ToolShell chrome + calculator UI
            const studio = page.locator(".studio-console-3d");
            await studio.waitFor({ state: "visible" });
            await page.locator("aside.lg\\:col-span-4").waitFor({ state: "visible" });
            await studio.getByLabel("Monthly Views").fill("100000");
            await studio.getByRole("button", { name: "Calculate Revenue" }).click();
            await studio.getByText(/Monthly/i).first().waitFor({ state: "visible" });
          }

          const stateCases = [
            { path: "/tools/creator-tax-calculator/california", stateName: "California" },
            { path: "/tools/creator-tax-calculator/texas", stateName: "Texas" },
          ];

          for (const item of stateCases) {
            await visitAndCheck(page, `${ctx.baseUrl}${item.path}`, 200);
            await waitForToolHydration(page, 25_000);

            const snap = await extractSeoSnapshot(page);
            assertEqual(snap.h1Count, 1, `Single H1 on ${item.path}`);
            assertIncludes(snap.h1Texts[0], item.stateName, `H1 mentions ${item.stateName}`);
            assert(
              snap.description.length > 20 && snap.description.length < 165,
              `Meta description < 165 chars on ${item.path}`,
            );
            assert(
              !snap.robots.toLowerCase().includes("noindex"),
              `Top-10 state ${item.stateName} is indexable`,
            );
            assert(
              Boolean(findNodeByType(snap.jsonLdNodes, "SoftwareApplication")),
              `SoftwareApplication JSON-LD on ${item.path}`,
            );
            assert(
              Boolean(findNodeByType(snap.jsonLdNodes, "BreadcrumbList")),
              `BreadcrumbList JSON-LD on ${item.path}`,
            );
            assert(
              Boolean(findNodeByType(snap.jsonLdNodes, "FAQPage")),
              `FAQPage JSON-LD on ${item.path}`,
            );

            await page.locator(".studio-console-3d").waitFor({ state: "visible" });
            await page.locator("aside.lg\\:col-span-4").waitFor({ state: "visible" });
            const workspaceText = await page.locator(".studio-console-3d").innerText();
            assert(workspaceText.length > 40, `Calculator workspace rendered on ${item.path}`);
          }
        });
      },
    },
    {
      id: "t1:c56:embed-routes",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.4: /embed/tools/youtube-earnings-calculator renders HTTP 200 with noindex, zero AdSense slots & functional tool UI",
      checkCount: 1,
      async run() {
        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          const embedPath = "/embed/tools/youtube-earnings-calculator";
          await visitAndCheck(page, `${ctx.baseUrl}${embedPath}`, 200);
          await waitForToolHydration(page, 25_000);

          const embedAudit = await page.evaluate(() => {
            const robots =
              document.querySelector('meta[name="robots"]')?.getAttribute("content") || "";
            const canonical =
              document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
            const adSlotCount = document.querySelectorAll("[data-ad-slot-container]").length;
            const insCount = document.querySelectorAll("ins.adsbygoogle").length;
            const footerCount = document.querySelectorAll("footer").length;
            return { robots, canonical, adSlotCount, insCount, footerCount };
          });

          assertIncludes(
            embedAudit.robots.toLowerCase(),
            "noindex",
            "Embed route sets noindex meta robots",
          );
          assertIncludes(
            embedAudit.canonical,
            "/tools/youtube-earnings-calculator",
            "Embed canonical points to parent tool",
          );
          assertEqual(embedAudit.adSlotCount, 0, "No AdSlot containers on embed route");
          assertEqual(embedAudit.insCount, 0, "No ins.adsbygoogle elements on embed route");
          assertEqual(embedAudit.footerCount, 0, "Footer hidden on embed route");

          await page.getByText("Powered by YouTube Tools Hub").waitFor({ state: "visible" });
          await page.getByLabel("Monthly Views").fill("200k");
          await page.getByLabel("Est. RPM ($ USD Base)").fill("5");
          await page.getByRole("button", { name: "Calculate Revenue" }).click();
          await page.getByText("$1,000", { exact: false }).first().waitFor({ state: "visible" });
          await page.getByText("$12,000", { exact: false }).first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t1:c56:category-hubs-and-watch",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.5: All 5 category hubs, /tools directory, and /watch render HTTP 200 without runtime errors",
      checkCount: 1,
      async run() {
        const { tools } = loadToolsRegistry();

        await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
          for (const categorySlug of PROGRAMMATIC_ROUTES.categories) {
            const hubPath = `/tools/${categorySlug}`;
            await visitAndCheck(page, `${ctx.baseUrl}${hubPath}`, 200);
            await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
            await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
            const snap = await extractSeoSnapshot(page);
            assertEqual(snap.h1Count, 1, `Single H1 on ${hubPath}`);
            assert(snap.description.length > 20, `Non-empty description on ${hubPath}`);
            const toolLinksCount = await page.locator('a[href^="/tools/youtube-"]').count();
            assert(toolLinksCount >= 3, `Category hub ${hubPath} lists tool cards`);
          }

          // /tools full directory
          await visitAndCheck(page, `${ctx.baseUrl}/tools`, 200);
          await waitForToolHydration(page, 25_000);
          await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
          const toolsSnap = await extractSeoSnapshot(page);
          assertEqual(toolsSnap.h1Count, 1, "Single H1 on /tools");
          assertIncludes(
            toolsSnap.h1Texts[0],
            String(tools.length),
            `/tools H1 displays live count ${tools.length}`,
          );

          // /watch Video X-Ray Audit
          await visitAndCheck(page, `${ctx.baseUrl}/watch`, 200);
          await waitForToolHydration(page, 25_000);
          await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
          const watchSnap = await extractSeoSnapshot(page);
          assertIncludes(
            watchSnap.robots.toLowerCase(),
            "noindex",
            "/watch sets noindex robots",
          );
          await page.locator("input").first().waitFor({ state: "visible" });
        });
      },
    },
    {
      id: "t1:c56:machine-readable-apis",
      tier: 1,
      feature: "contract-56",
      title:
        "Contract #56.6: /api/tools, /api/tools/[slug], /api/mcp, /llms.txt, and /.well-known/ai.txt return valid schemas & dynamic 52-tool counts",
      checkCount: 1,
      async run() {
        const { tools, toolCategories } = loadToolsRegistry();
        const expectedCount = tools.length;
        assertEqual(expectedCount, 52, "Registry count is 52");

        const ip = { "X-Forwarded-For": "10.20.56.20" };

        // 1. GET /api/tools
        const toolsListRes = await apiRequest(ctx.baseUrl, "/api/tools", { headers: ip });
        assertEqual(toolsListRes.status, 200, "GET /api/tools status");
        assertEqual(toolsListRes.json?._meta?.total_tools, expectedCount, "/api/tools _meta.total_tools");
        assertEqual(
          toolsListRes.json?._meta?.categories,
          toolCategories.length,
          "/api/tools _meta.categories",
        );
        assertEqual(toolsListRes.json?.tools?.length, expectedCount, "/api/tools array length");
        assertEqual(
          toolsListRes.json?.categories?.length,
          toolCategories.length,
          "/api/tools categories array length",
        );
        for (const item of toolsListRes.json.tools) {
          assert(typeof item.slug === "string" && item.slug.length > 0, "Tool entry slug");
          assert(typeof item.name === "string" && item.name.length > 0, "Tool entry name");
          assert(typeof item.url === "string" && item.url.includes(item.slug), "Tool entry url");
          assertEqual(item.is_free, true, `Tool ${item.slug} is_free`);
        }

        // 2. GET /api/tools/[slug] + 404 check
        const singleToolRes = await apiRequest(
          ctx.baseUrl,
          "/api/tools/youtube-earnings-calculator",
          { headers: ip },
        );
        assertEqual(singleToolRes.status, 200, "GET /api/tools/youtube-earnings-calculator status");
        assertEqual(
          singleToolRes.json?.slug,
          "youtube-earnings-calculator",
          "Single tool slug",
        );
        assert(
          Array.isArray(singleToolRes.json?.faqs) && singleToolRes.json.faqs.length >= 4,
          "Single tool FAQs >= 4",
        );
        assert(
          Array.isArray(singleToolRes.json?.how_to?.steps) &&
            singleToolRes.json.how_to.steps.length >= 3,
          "Single tool how_to steps >= 3",
        );

        const missingToolRes = await apiRequest(ctx.baseUrl, "/api/tools/non-existent-slug-c56", {
          headers: ip,
        });
        assertEqual(missingToolRes.status, 404, "Unknown slug returns 404");

        // 3. GET & POST /api/mcp (initialize, tools/list, tools/call)
        const mcpGetRes = await apiRequest(ctx.baseUrl, "/api/mcp", { headers: ip });
        assertEqual(mcpGetRes.status, 200, "GET /api/mcp status");
        assertEqual(mcpGetRes.json?.protocolVersion, "2025-03-26", "MCP protocolVersion");
        assert(Array.isArray(mcpGetRes.json?.tools) && mcpGetRes.json.tools.length === 8, "MCP 8 tools");

        const initRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.56.21" },
          body: API_FIXTURES.mcpPayloads.initialize,
        });
        assertEqual(initRes.status, 200, "MCP initialize status");
        assertEqual(initRes.json?.jsonrpc, "2.0", "MCP initialize jsonrpc");
        assertEqual(initRes.json?.result?.protocolVersion, "2025-03-26", "MCP init protocolVersion");
        assertEqual(
          initRes.json?.result?.serverInfo?.name,
          "youtubetoolshub-mcp",
          "MCP serverInfo.name",
        );

        const listRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.56.22" },
          body: API_FIXTURES.mcpPayloads.toolsList,
        });
        assertEqual(listRes.status, 200, "MCP tools/list status");
        assertEqual(listRes.json?.result?.tools?.length, 8, "MCP tools/list count");
        const listToolDef = listRes.json.result.tools.find(
          (t) => t.name === "list_youtube_tools",
        );
        assertIncludes(
          listToolDef?.description || "",
          String(expectedCount),
          "MCP list_youtube_tools description includes dynamic count",
        );

        const callListRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.56.23" },
          body: API_FIXTURES.mcpPayloads.listTools,
        });
        assertEqual(callListRes.status, 200, "MCP tools/call list_youtube_tools status");
        const parsedListCall = JSON.parse(callListRes.json?.result?.content?.[0]?.text || "{}");
        assertEqual(parsedListCall.count, expectedCount, "MCP list_youtube_tools count");
        assertEqual(parsedListCall.tools?.length, expectedCount, "MCP list_youtube_tools array length");

        const callEarningsRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.56.24" },
          body: API_FIXTURES.mcpPayloads.estimateEarnings,
        });
        assertEqual(callEarningsRes.status, 200, "MCP tools/call estimate_youtube_earnings status");
        const parsedEarnings = JSON.parse(callEarningsRes.json?.result?.content?.[0]?.text || "{}");
        assertEqual(parsedEarnings.views, 100000, "MCP estimate_youtube_earnings views");
        assertEqual(parsedEarnings.countryCode, "US", "MCP estimate_youtube_earnings countryCode");
        assertEqual(
          parsedEarnings.estimatedEarningsUsd?.avg,
          850,
          "MCP estimate_youtube_earnings avg USD for 100k US views",
        );

        const callCpmRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
          method: "POST",
          headers: { "X-Forwarded-For": "10.20.56.25" },
          body: API_FIXTURES.mcpPayloads.getCountryCpmRates,
        });
        assertEqual(callCpmRes.status, 200, "MCP tools/call get_country_cpm_rates status");
        const parsedCpm = JSON.parse(callCpmRes.json?.result?.content?.[0]?.text || "{}");
        assert(parsedCpm.count >= 1, "MCP get_country_cpm_rates returns >= 1 match for US");
        assert(
          Array.isArray(parsedCpm.countries) &&
            parsedCpm.countries.some((c) => c.code === "US"),
          "MCP get_country_cpm_rates includes US entry",
        );

        // 4. GET /llms.txt
        const llmsRes = await apiRequest(ctx.baseUrl, "/llms.txt");
        assertEqual(llmsRes.status, 200, "GET /llms.txt status");
        assertIncludes(
          llmsRes.headers["content-type"] || "",
          "text/plain",
          "/llms.txt Content-Type",
        );
        assertIncludes(
          llmsRes.text,
          `providing ${expectedCount} creator tools`,
          "/llms.txt dynamic tool count in About",
        );
        assertIncludes(
          llmsRes.text,
          `## Tools (${expectedCount} total)`,
          "/llms.txt dynamic tool count heading",
        );
        assertIncludes(
          llmsRes.text,
          "/tools/youtube-earnings-calculator",
          "/llms.txt includes earnings calculator",
        );

        // 5. GET /.well-known/ai.txt
        const aiTxtRes = await apiRequest(ctx.baseUrl, "/.well-known/ai.txt");
        assertEqual(aiTxtRes.status, 200, "GET /.well-known/ai.txt status");
        assertIncludes(
          aiTxtRes.headers["content-type"] || "",
          "text/plain",
          "/.well-known/ai.txt Content-Type",
        );
        assertIncludes(
          aiTxtRes.text,
          `Fact-Tool-Count: ${expectedCount}`,
          "/.well-known/ai.txt Fact-Tool-Count",
        );
        assertIncludes(
          aiTxtRes.text,
          `# CORE PRODUCTS & TOOLS (${expectedCount} total)`,
          "/.well-known/ai.txt core products header",
        );
        assertIncludes(
          aiTxtRes.text,
          `Product-${expectedCount}-Name:`,
          "/.well-known/ai.txt last product index matches dynamic count",
        );
      },
    },
  ];
}
