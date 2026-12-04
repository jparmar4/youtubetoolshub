import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { withPage } from "./lib/browser.mjs";
import {
  REPO_ROOT,
  apiRequest,
  assert,
  assertEqual,
  loadToolsRegistry,
} from "./lib/env.mjs";
import { assertFixturesCoverRegistry } from "./lib/fixtures.mjs";

export const tier = "smoke";

const EXPECTED_CATEGORIES = [
  "thumbnail-media",
  "seo-metadata",
  "channel-growth",
  "analytics-earnings",
  "utilities",
];

async function assertRouteRendersWithH1(browser, baseUrl, routePath) {
  await withPage(browser, baseUrl, async ({ page }) => {
    const response = await page.goto(`${baseUrl}${routePath}`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    assert(response !== null, `No HTTP response returned for ${routePath}`);
    assertEqual(
      response.status(),
      200,
      `Expected HTTP 200 for ${routePath}`,
    );

    const h1 = page.locator("h1").first();
    await h1.waitFor({ state: "visible", timeout: 15_000 });
    const h1Text = ((await h1.textContent()) || "").trim();
    assert(h1Text.length > 0, `Expected non-empty visible <h1> on ${routePath}`);
  });
}

export function getTests(ctx) {
  return [
    {
      id: "smoke:registry",
      tier: "smoke",
      feature: "tools-registry",
      title: "loadToolsRegistry returns 52 tools across 5 canonical categories with 1:1 meta & fixture parity",
      async run() {
        const { tools, toolCategories, toolMeta } = loadToolsRegistry();
        assertEqual(tools.length, 52, "tools.length");
        assertEqual(toolMeta.length, 52, "toolMeta.length");
        assertEqual(toolCategories.length, 5, "toolCategories.length");

        const categoryIds = toolCategories.map((c) => c.id);
        for (const expectedId of EXPECTED_CATEGORIES) {
          assert(
            categoryIds.includes(expectedId),
            `Missing expected category "${expectedId}"`,
          );
        }

        const metaSlugs = new Set(toolMeta.map((m) => m.slug));
        for (const tool of tools) {
          assert(
            metaSlugs.has(tool.slug),
            `tool-meta.ts missing slug "${tool.slug}"`,
          );
        }

        assertFixturesCoverRegistry(tools);
      },
    },
    {
      id: "smoke:health",
      tier: "smoke",
      feature: "api-health",
      title: "Isolated server responds HTTP 200 { status: 'ok' } on /api/health",
      async run() {
        const res = await apiRequest(ctx.baseUrl, "/api/health");
        assertEqual(res.status, 200, "/api/health status");
        assertEqual(res.json?.status, "ok", "/api/health json.status");
      },
    },
    {
      id: "smoke:home",
      tier: "smoke",
      feature: "page-home",
      title: "Chromium loads / with HTTP 200, visible <h1>, and zero console/page/5xx errors",
      async run() {
        await assertRouteRendersWithH1(ctx.browser, ctx.baseUrl, "/");
      },
    },
    {
      id: "smoke:tools",
      tier: "smoke",
      feature: "page-tools",
      title: "Chromium loads /tools with HTTP 200, visible <h1>, and zero console/page/5xx errors",
      async run() {
        await assertRouteRendersWithH1(ctx.browser, ctx.baseUrl, "/tools");
      },
    },
    {
      id: "smoke:earnings-calculator",
      tier: "smoke",
      feature: "youtube-earnings-calculator",
      title: "Chromium loads /tools/youtube-earnings-calculator with HTTP 200, visible <h1>, and zero errors",
      async run() {
        await assertRouteRendersWithH1(
          ctx.browser,
          ctx.baseUrl,
          "/tools/youtube-earnings-calculator",
        );
      },
    },
    {
      id: "smoke:isolation",
      tier: "smoke",
      feature: "server-isolation",
      title: "Isolated dev server does not create .next/dev or modify AGENTS.md in repo root",
      async run() {
        const nextDevDir = path.join(REPO_ROOT, ".next", "dev");
        assert(
          !fs.existsSync(nextDevDir),
          `Expected ${nextDevDir} not to exist after isolated dev server run`,
        );

        const gitAgentsStatus = execFileSync(
          "git",
          ["status", "--porcelain", "AGENTS.md"],
          { cwd: REPO_ROOT, encoding: "utf8" },
        ).trim();
        assertEqual(
          gitAgentsStatus,
          "",
          "AGENTS.md should remain clean in git status",
        );
      },
    },
  ];
}
