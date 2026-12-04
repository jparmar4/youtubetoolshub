import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { waitForToolHydration, withPage } from "../lib/browser.mjs";
import {
  REPO_ROOT,
  apiRequest,
  assert,
  assertEqual,
  assertIncludes,
} from "../lib/env.mjs";

export const tier = 2;
export const checkCount = 28;

const require = createRequire(import.meta.url);

function loadToolMetaRegistry() {
  const ts = require(path.join(REPO_ROOT, "node_modules/typescript"));
  const metaPath = path.join(REPO_ROOT, "src/config/tool-meta.ts");
  const source = fs.readFileSync(metaPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: metaPath,
  });

  const mod = { exports: {} };
  const reactIconsMock = new Proxy(
    {},
    {
      get(_target, prop) {
        return function MockIcon() {
          return String(prop);
        };
      },
    },
  );

  vm.runInNewContext(transpiled.outputText, {
    module: mod,
    exports: mod.exports,
    require: (specifier) =>
      specifier === "react-icons" || specifier.startsWith("react-icons/")
        ? reactIconsMock
        : require(specifier),
    __filename: metaPath,
    __dirname: path.dirname(metaPath),
    process,
    console,
  });

  return mod.exports.toolMeta;
}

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

async function readHeadMeta(page) {
  return page.evaluate(() => {
    const robots =
      document.querySelector('meta[name="robots"]')?.getAttribute("content") || "";
    const canonical =
      document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
    return { robots, canonical };
  });
}

export function getTests(ctx) {
  const tools = loadToolMetaRegistry();

  return [
    {
      id: "t2:c53:routing-boundaries",
      tier: 2,
      feature: "contract-53",
      title:
        "Contract #53: Programmatic country/state index vs noindex/self-canonical, dynamicParams=false 404s & permanent redirects (7 checks)",
      checkCount: 7,
      async run() {
        await runChecks("t2:c53:routing-boundaries", [
          [
            "/tools/youtube-earnings-calculator/usa is 200 index, follow with US state links",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                const res = await page.goto(
                  `${ctx.baseUrl}/tools/youtube-earnings-calculator/usa`,
                  { waitUntil: "load", timeout: 45_000 },
                );
                assertEqual(res?.status(), 200);
                await waitForToolHydration(page);
                const meta = await readHeadMeta(page);
                assert(/\bindex\b/i.test(meta.robots), `Expected index in robots: ${meta.robots}`);
                assert(/\bfollow\b/i.test(meta.robots), `Expected follow in robots: ${meta.robots}`);
                await page.getByRole("link", { name: /California/i }).first().waitFor({ state: "visible" });
                await page.getByRole("link", { name: /Texas/i }).first().waitFor({ state: "visible" });
              });
            },
          ],
          [
            "/tools/youtube-earnings-calculator/india is 200 noindex, follow with self-canonical",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                const res = await page.goto(
                  `${ctx.baseUrl}/tools/youtube-earnings-calculator/india`,
                  { waitUntil: "load", timeout: 45_000 },
                );
                assertEqual(res?.status(), 200);
                const meta = await readHeadMeta(page);
                assert(/\bnoindex\b/i.test(meta.robots), `Expected noindex in robots: ${meta.robots}`);
                assert(/\bfollow\b/i.test(meta.robots), `Expected follow in robots: ${meta.robots}`);
                assert(
                  meta.canonical.endsWith("/tools/youtube-earnings-calculator/india"),
                  `Expected self-canonical for /india, got ${meta.canonical}`,
                );
              });
            },
          ],
          [
            "unknown country slugs redirect 308 permanently (never soft-404 200) and /us redirects permanently to /usa",
            async () => {
              for (const unknown of ["unknown-country", "zz"]) {
                const res = await apiRequest(
                  ctx.baseUrl,
                  `/tools/youtube-earnings-calculator/${unknown}`,
                  { redirect: "manual" },
                );
                assert(
                  res.status === 308 || res.status === 301 || res.status === 404,
                  `Expected 308/301/404 (never soft-404 200) for /${unknown}, got ${res.status}`,
                );
                if (res.status !== 404) {
                  assert(
                    (res.headers.location || "").endsWith("/tools/youtube-earnings-calculator"),
                    `Unexpected redirect Location for /${unknown}: ${res.headers.location}`,
                  );
                }
              }
              const usAlias = await apiRequest(
                ctx.baseUrl,
                "/tools/youtube-earnings-calculator/us",
                { redirect: "manual" },
              );
              assert(
                usAlias.status === 301 || usAlias.status === 308,
                `Expected 301/308 for /us alias, got ${usAlias.status}`,
              );
              assertIncludes(
                usAlias.headers.location || "",
                "/tools/youtube-earnings-calculator/usa",
              );
            },
          ],
          [
            "retired tool×niche /tools/youtube-earnings-calculator/gaming redirects 301/308 to parent",
            async () => {
              const res = await apiRequest(
                ctx.baseUrl,
                "/tools/youtube-earnings-calculator/gaming",
                { redirect: "manual" },
              );
              assert(
                res.status === 301 || res.status === 308,
                `Expected 301/308 for /gaming, got ${res.status}`,
              );
              assert(
                (res.headers.location || "").endsWith("/tools/youtube-earnings-calculator"),
                `Unexpected redirect Location: ${res.headers.location}`,
              );
            },
          ],
          [
            "US state tax boundary: california (index), alabama (noindex + self-canonical), narnia (308/404, never soft-404 200)",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                const caRes = await page.goto(
                  `${ctx.baseUrl}/tools/creator-tax-calculator/california`,
                  { waitUntil: "load", timeout: 45_000 },
                );
                assertEqual(caRes?.status(), 200);
                await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
                const caMeta = await readHeadMeta(page);
                assert(/\bindex\b/i.test(caMeta.robots), `Expected index on california: ${caMeta.robots}`);

                const alRes = await page.goto(
                  `${ctx.baseUrl}/tools/creator-tax-calculator/alabama`,
                  { waitUntil: "load", timeout: 45_000 },
                );
                assertEqual(alRes?.status(), 200);
                await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
                const alMeta = await readHeadMeta(page);
                assert(/\bnoindex\b/i.test(alMeta.robots), `Expected noindex on alabama: ${alMeta.robots}`);
                assert(
                  alMeta.canonical.endsWith("/tools/creator-tax-calculator/alabama"),
                  `Expected self-canonical on alabama: ${alMeta.canonical}`,
                );
              });

              const narniaRes = await apiRequest(
                ctx.baseUrl,
                "/tools/creator-tax-calculator/narnia",
                { redirect: "manual" },
              );
              assert(
                narniaRes.status === 308 || narniaRes.status === 301 || narniaRes.status === 404,
                `Unknown state /narnia expected 308/301/404 (never soft-404 200), got ${narniaRes.status}`,
              );
              if (narniaRes.status !== 404) {
                const loc = narniaRes.headers.location || "";
                assert(
                  loc.endsWith("/tools") || loc.endsWith("/tools/creator-tax-calculator"),
                  `Unexpected redirect Location for /narnia: ${loc}`,
                );
              }
            },
          ],
          [
            "unknown tool slug /tools/non-existent-tool-xyz returns HTTP 404",
            async () => {
              const res = await apiRequest(
                ctx.baseUrl,
                "/tools/non-existent-tool-xyz",
                { redirect: "manual" },
              );
              assertEqual(res.status, 404, "Unknown tool slug returns 404");
            },
          ],
          [
            "retired legacy /tools/youtube-channel-health-auditor redirects 301/308 to /tools/youtube-channel-audit",
            async () => {
              const res = await apiRequest(
                ctx.baseUrl,
                "/tools/youtube-channel-health-auditor",
                { redirect: "manual" },
              );
              assert(
                res.status === 301 || res.status === 308,
                `Expected 301/308, got ${res.status}`,
              );
              assert(
                (res.headers.location || "").endsWith("/tools/youtube-channel-audit"),
                `Unexpected redirect Location: ${res.headers.location}`,
              );
            },
          ],
        ]);
      },
    },
    {
      id: "t2:c54:directory-and-pricing",
      tier: 2,
      feature: "contract-54",
      title:
        "Contract #54: /tools directory filter/empty-state/sum invariants & /pricing billing/currency/timezone hydration (7 checks)",
      checkCount: 7,
      async run() {
        await runChecks("t2:c54:directory-and-pricing", [
          [
            "zero-match search empty state on /tools and Clear All Filters recovery",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                const search = page.getByLabel("Search YouTube tools");
                await search.fill("zzzznonexistenttool999");
                await page.getByText("Showing 0 matching tools").waitFor({ state: "visible" });
                await page.getByText("No matching tools found").waitFor({ state: "visible" });
                await page.getByRole("button", { name: "Clear All Filters" }).click();
                assertEqual(await page.getByText("No matching tools found").count(), 0);
              });
            },
          ],
          [
            "category tab (thumbnail-media) + AI Tools Only toggle intersection matches tools.ts",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                const expectedCount = tools.filter(
                  (t) => (t.primaryCategory || t.category) === "thumbnail-media" && Boolean(t.isAI),
                ).length;

                await page.getByRole("button", { name: /^Thumbnail & Media \(\d+\)$/i }).click();
                await page.getByRole("button", { name: /AI Tools Only/i }).click();
                await page
                  .getByText(`Showing ${expectedCount} matching ${expectedCount === 1 ? "tool" : "tools"}`)
                  .waitFor({ state: "visible" });
              });
            },
          ],
          [
            "whitespace-only search does not trigger filtered view",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                await page.getByLabel("Search YouTube tools").fill("   ");
                assertEqual(await page.getByText("No matching tools found").count(), 0);
                assertEqual(await page.getByText(/Showing \d+ matching/i).count(), 0);
              });
            },
          ],
          [
            "All Tools (N) equals tools.length and sum of all 5 category pill counts",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                await page.goto(`${ctx.baseUrl}/tools`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                const allBtnText = await page
                  .getByRole("button", { name: /^All Tools \(\d+\)$/i })
                  .innerText();
                const allCount = Number(allBtnText.match(/\((\d+)\)/)?.[1] ?? -1);
                assertEqual(allCount, tools.length, "All Tools count matches tools.length");

                const catPrefixes = [
                  "Analytics & Earnings",
                  "SEO & Metadata",
                  "Thumbnail & Media",
                  "Channel Growth",
                  "Utilities",
                ];
                let sum = 0;
                for (const prefix of catPrefixes) {
                  const text = await page
                    .getByRole("button", { name: new RegExp(`^${prefix} \\(\\d+\\)$`, "i") })
                    .innerText();
                  sum += Number(text.match(/\((\d+)\)/)?.[1] ?? 0);
                }
                assertEqual(sum, tools.length, "Sum of 5 category pills equals tools.length");
              });
            },
          ],
          [
            "hardcoded tool-count regression check on /tools and /pricing",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                for (const route of ["/tools", "/pricing"]) {
                  await page.goto(`${ctx.baseUrl}${route}`, { waitUntil: "load", timeout: 45_000 });
                  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
                  const bodyText = await page.locator("body").innerText();
                  assert(
                    !/\b44\+|\b45\s+(?:free\s+)?(?:youtube\s+)?tools\b/i.test(bodyText),
                    `Found stale hardcoded count on ${route}`,
                  );
                }
                await page.getByText(`All ${tools.length} YouTube tools`).first().waitFor({
                  state: "visible",
                });
              });
            },
          ],
          [
            "Pricing billing cycle (Monthly/Yearly) and currency (USD/INR) toggle cleanly",
            async () => {
              await withPage(ctx.browser, ctx.baseUrl, async ({ page }) => {
                await page.goto(`${ctx.baseUrl}/pricing`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                await page.getByRole("button", { name: "USD ($)" }).click();
                const billingGroup = page.getByRole("group", { name: "Billing cycle" });
                const yearlyToggle = billingGroup.getByRole("button", { name: /Yearly/i });
                await yearlyToggle.click();
                assertEqual(
                  await yearlyToggle.getAttribute("aria-pressed"),
                  "true",
                );
                await page.getByText("$59", { exact: true }).waitFor({ state: "visible" });

                await page.getByRole("button", { name: "INR (₹)" }).click();
                assertEqual(
                  await page.getByRole("button", { name: "INR (₹)" }).getAttribute("aria-pressed"),
                  "true",
                );
                await page.getByText("₹4,999", { exact: true }).waitFor({ state: "visible" });

                await billingGroup.getByRole("button", { name: "Monthly", exact: true }).click();
                await page.getByText("₹499", { exact: true }).waitFor({ state: "visible" });
              });
            },
          ],
          [
            "Pricing timezone hydration defaults USD in America/New_York and switches to INR in Asia/Kolkata",
            async () => {
              const nyCtx = await ctx.browser.newContext({ timezoneId: "America/New_York" });
              try {
                const page = await nyCtx.newPage();
                await page.goto(`${ctx.baseUrl}/pricing`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                assertEqual(
                  await page.getByRole("button", { name: "USD ($)" }).getAttribute("aria-pressed"),
                  "true",
                  "New York defaults to USD",
                );
              } finally {
                await nyCtx.close();
              }

              const inCtx = await ctx.browser.newContext({ timezoneId: "Asia/Kolkata" });
              try {
                const page = await inCtx.newPage();
                await page.goto(`${ctx.baseUrl}/pricing`, { waitUntil: "load", timeout: 45_000 });
                await waitForToolHydration(page);
                await page
                  .locator('button[aria-pressed="true"]', { hasText: "INR (₹)" })
                  .waitFor({ state: "visible", timeout: 5_000 });
              } finally {
                await inCtx.close();
              }
            },
          ],
        ]);
      },
    },
    {
      id: "t2:c55:api-security-and-ratelimits",
      tier: 2,
      feature: "contract-55",
      title:
        "Contract #55: Origin/CSRF, payload 413 caps, JSON null/malformed 400s, SSRF download-image, newsletter bounds, auth fail-closed & 429 rate-limit exhaustion (8 checks)",
      checkCount: 8,
      async run() {
        await runChecks("t2:c55:api-security-and-ratelimits", [
          [
            "cross-origin / null / missing / malformed Origin rejected 403 on protected endpoints",
            async () => {
              const badHeaderVariants = [
                { label: "missing", opts: { omitOrigin: true, headers: {} } },
                { label: "null", opts: { omitOrigin: true, headers: { Origin: "null" } } },
                { label: "evil", opts: { omitOrigin: true, headers: { Origin: "https://evil.com" } } },
                { label: "malformed", opts: { omitOrigin: true, headers: { Origin: "not-a-url" } } },
              ];
              for (let i = 0; i < badHeaderVariants.length; i++) {
                const variant = badHeaderVariants[i];
                const genRes = await apiRequest(ctx.baseUrl, "/api/generate", {
                  method: "POST",
                  omitOrigin: variant.opts.omitOrigin,
                  headers: {
                    ...variant.opts.headers,
                    "X-Forwarded-For": `10.22.55.${31 + i * 2}`,
                  },
                  body: { tool: "title-generator", topic: "Test" },
                });
                assertEqual(genRes.status, 403, `POST /api/generate (${variant.label}) -> 403`);

                const dlRes = await apiRequest(
                  ctx.baseUrl,
                  "/api/download-image?url=https%3A%2F%2Fi.ytimg.com%2Fvi%2FdQw4w9WgXcQ%2Fhqdefault.jpg",
                  {
                    method: "GET",
                    omitOrigin: variant.opts.omitOrigin,
                    headers: {
                      ...variant.opts.headers,
                      "X-Forwarded-For": `10.22.55.${32 + i * 2}`,
                    },
                  },
                );
                assertEqual(dlRes.status, 403, `GET /api/download-image (${variant.label}) -> 403`);
              }
            },
          ],
          [
            "payload byte-cap boundaries (24000 vs 24001 on /api/generate, 2000 vs 2001 on /api/generate-image, >1.8MB on /api/thumbnail-critique)",
            async () => {
              const genPrefix = '{"tool":"title-generator","topic":"';
              const genSuffix = '"}';
              const body24000 = `${genPrefix}${"a".repeat(24000 - genPrefix.length - genSuffix.length)}${genSuffix}`;
              assertEqual(body24000.length, 24000);
              const ok24k = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.1", "Content-Type": "application/json" },
                body: body24000,
              });
              assert(ok24k.status !== 413, `24000 bytes must not return 413, got ${ok24k.status}`);

              const body24001 = `${genPrefix}${"a".repeat(24001 - genPrefix.length - genSuffix.length)}${genSuffix}`;
              const over24k = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.2", "Content-Type": "application/json" },
                body: body24001,
              });
              assertEqual(over24k.status, 413, "24001 bytes -> 413");

              const img2k = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.3" },
                body: { prompt: "a".repeat(2000) },
              });
              assert(img2k.status !== 413 && img2k.status !== 400, `2000-char prompt allowed, got ${img2k.status}`);

              const img2001 = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.4" },
                body: { prompt: "a".repeat(2001) },
              });
              assertEqual(img2001.status, 413, "2001-char prompt -> 413");

              const hugeCritique = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.5", "Content-Type": "application/json" },
                body: `{"imageDataUrl":"${"A".repeat(1_800_100)}"}`,
              });
              assertEqual(hugeCritique.status, 413, ">1.8MB thumbnail-critique -> 413");

              const historyUnauth = await apiRequest(ctx.baseUrl, "/api/history", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.6" },
                body: { toolSlug: "youtube-title-generator", content: "x".repeat(85_000) },
              });
              assertEqual(historyUnauth.status, 401, "Unauthenticated oversized /api/history -> 401");
            },
          ],
          [
            "JSON null & invalid JSON bodies return strict 400 (never 500)",
            async () => {
              const imgNull = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.7", "Content-Type": "application/json" },
                body: "null",
              });
              assertEqual(imgNull.status, 400, "POST /api/generate-image JSON null -> 400");

              const genMalformed = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.7", "Content-Type": "application/json" },
                body: "{",
              });
              assertEqual(genMalformed.status, 400, "POST /api/generate malformed JSON -> 400");

              const genNull = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.7", "Content-Type": "application/json" },
                body: "null",
              });
              assertEqual(genNull.status, 400, "POST /api/generate JSON null -> 400");

              const critiqueMalformed = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.17", "Content-Type": "application/json" },
                body: "{",
              });
              assertEqual(critiqueMalformed.status, 400, "POST /api/thumbnail-critique malformed -> 400");

              const critiqueNull = await apiRequest(ctx.baseUrl, "/api/thumbnail-critique", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.17", "Content-Type": "application/json" },
                body: "null",
              });
              assertEqual(critiqueNull.status, 400, "POST /api/thumbnail-critique JSON null -> 400");
            },
          ],
          [
            "GET /api/download-image rejects SSRF, non-https, missing url & subdomain spoofing with 400",
            async () => {
              const blockedUrls = [
                "/api/download-image",
                "/api/download-image?url=http%3A%2F%2Fi.ytimg.com%2Fvi%2FdQw4w9WgXcQ%2Fhqdefault.jpg",
                "/api/download-image?url=file%3A%2F%2F%2Fetc%2Fpasswd",
                "/api/download-image?url=http%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data",
                "/api/download-image?url=https%3A%2F%2Fi.ytimg.com.evil.com%2Fa.jpg",
                "/api/download-image?url=https%3A%2F%2F127.0.0.1%2Fa.png",
              ];
              for (const reqPath of blockedUrls) {
                const res = await apiRequest(ctx.baseUrl, reqPath, {
                  headers: { "X-Forwarded-For": "10.22.55.8" },
                });
                assertEqual(res.status, 400, `Expected 400 for ${reqPath}`);
              }
            },
          ],
          [
            "POST /api/newsletter enforces email 254 vs 255 length, slices >255 Referer safely & rate-limits after 5/hr",
            async () => {
              const badFormat = await apiRequest(ctx.baseUrl, "/api/newsletter", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.9" },
                body: { email: "notanemail" },
              });
              assertEqual(badFormat.status, 400);

              const email255 = `${"a".repeat(243)}@example.com`;
              assertEqual(email255.length, 255);
              const tooLong = await apiRequest(ctx.baseUrl, "/api/newsletter", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.9" },
                body: { email: email255 },
              });
              assertEqual(tooLong.status, 400, "255-char email -> 400");

              const email254 = `${"a".repeat(242)}@example.com`;
              assertEqual(email254.length, 254);
              const longReferer = `${ctx.baseUrl}/tools?utm=${"x".repeat(280)}`;
              const ok254 = await apiRequest(ctx.baseUrl, "/api/newsletter", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.10", Referer: longReferer },
                body: { email: email254 },
              });
              assert(
                [200, 201, 503].includes(ok254.status),
                `254-char email + >255 Referer returned unexpected ${ok254.status}`,
              );

              for (let i = 0; i < 5; i++) {
                const r = await apiRequest(ctx.baseUrl, "/api/newsletter", {
                  method: "POST",
                  headers: { "X-Forwarded-For": "10.22.55.12" },
                  body: { email: `creator${i}@example.com` },
                });
                assert(r.status !== 429, `Attempt ${i + 1}/5 should not rate-limit`);
              }
              const sixth = await apiRequest(ctx.baseUrl, "/api/newsletter", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.12" },
                body: { email: "creator6@example.com" },
              });
              assertEqual(sixth.status, 429, "6th newsletter attempt -> 429");
            },
          ],
          [
            "/api/usage and /api/history degrade gracefully on GET and fail closed 401 on unauthenticated POST",
            async () => {
              const usageGet = await apiRequest(ctx.baseUrl, "/api/usage", {
                headers: { "X-Forwarded-For": "10.22.55.11" },
              });
              assertEqual(usageGet.status, 200);
              assertEqual(usageGet.json?.usage, null);

              const histGet = await apiRequest(ctx.baseUrl, "/api/history", {
                headers: { "X-Forwarded-For": "10.22.55.11" },
              });
              assertEqual(histGet.status, 200);
              assertEqual(histGet.json?.authenticated, false);

              for (const badSlug of ["a".repeat(81), "UPPER", "../etc"]) {
                const usagePost = await apiRequest(ctx.baseUrl, "/api/usage", {
                  method: "POST",
                  headers: { "X-Forwarded-For": "10.22.55.11" },
                  body: { toolSlug: badSlug },
                });
                assertEqual(usagePost.status, 401, `Unauth POST /api/usage (${badSlug}) -> 401`);
              }
              const histPost = await apiRequest(ctx.baseUrl, "/api/history", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.11" },
                body: { toolSlug: "a".repeat(101), content: { ok: true } },
              });
              assertEqual(histPost.status, 401, "Unauth POST /api/history -> 401");
            },
          ],
          [
            "AI per-tool daily (2), hourly (8) & /api/generate-image IP (20/10m) rate limits enforce 429 with isolated X-Forwarded-For",
            async () => {
              // Per-tool daily cap = 2
              for (let i = 0; i < 2; i++) {
                const r = await apiRequest(ctx.baseUrl, "/api/generate", {
                  method: "POST",
                  headers: { "X-Forwarded-For": "10.22.55.201" },
                  body: { tool: "title-generator", topic: `Topic ${i}` },
                });
                assert(r.status !== 429, `Tool call ${i + 1}/2 must not 429`);
              }
              const thirdTool = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.201" },
                body: { tool: "title-generator", topic: "Topic 3" },
              });
              assertEqual(thirdTool.status, 429, "3rd call for same tool -> 429");
              assertEqual(thirdTool.json?.code, "TOOL_DAILY_LIMIT");

              // Hourly global cap = 8 across distinct tools
              const distinctTools = [
                "title-generator",
                "description-generator",
                "tag-generator",
                "video-ideas",
                "trend-helper",
                "calendar-generator",
                "thumbnail-text",
                "channel-name",
              ];
              for (const t of distinctTools) {
                const r = await apiRequest(ctx.baseUrl, "/api/generate", {
                  method: "POST",
                  headers: { "X-Forwarded-For": "10.22.55.202" },
                  body: { tool: t, topic: "Creator growth", niche: "Creator growth" },
                });
                assert(r.status !== 429, `Hourly call for ${t} must not 429`);
              }
              const ninthHourly = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.202" },
                body: { tool: "hashtag-generator", topic: "Creator growth" },
              });
              assertEqual(ninthHourly.status, 429, "9th hourly AI request -> 429");

              // IP rate limit = 20 / 10 min on /api/generate-image
              for (let i = 0; i < 20; i++) {
                const r = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                  method: "POST",
                  headers: { "X-Forwarded-For": "10.22.55.203" },
                  body: { prompt: `Studio thumbnail ${i}` },
                });
                assertEqual(r.status, 200, `Image demo call ${i + 1}/20 -> 200`);
              }
              const twentyFirst = await apiRequest(ctx.baseUrl, "/api/generate-image", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.203" },
                body: { prompt: "Studio thumbnail 21" },
              });
              assertEqual(twentyFirst.status, 429, "21st image request -> 429");
            },
          ],
          [
            "POST /api/generate with masked keys returns 503 (prod) or mock 200 (dev) without leaking env vars or stack traces",
            async () => {
              const res = await apiRequest(ctx.baseUrl, "/api/generate", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.55.204" },
                body: { tool: "title-generator", topic: "YouTube SEO basics" },
              });
              if (ctx.mode === "prod") {
                assertEqual(res.status, 503, "Masked prod /api/generate -> 503");
              } else {
                assert(res.status === 200 || res.status === 503, `Unexpected status ${res.status}`);
              }
              assert(
                !/GEMINI|OPENAI|AI_API_KEY|\.env\.local|at\s+\w+\s+\(/i.test(res.text),
                "Response must not leak API key names or stack traces",
              );
            },
          ],
        ]);
      },
    },
    {
      id: "t2:c56:discovery-mcp-subscription",
      tier: 2,
      feature: "contract-56",
      title:
        "Contract #56: /api/tools, /api/ai-context, /api/mcp JSON-RPC errors & views=0 edge, /api/subscription fail-safe & .well-known endpoints (6 checks)",
      checkCount: 6,
      async run() {
        await runChecks("t2:c56:discovery-mcp-subscription", [
          [
            "GET /api/tools returns total_tools=tools.length with CORS * and /api/tools/nonexistent-slug returns 404 + noindex",
            async () => {
              const listRes = await apiRequest(ctx.baseUrl, "/api/tools", {
                headers: { "X-Forwarded-For": "10.22.56.2" },
              });
              assertEqual(listRes.status, 200);
              assertEqual(listRes.json?._meta?.total_tools, tools.length);
              assertEqual(listRes.headers["access-control-allow-origin"], "*");

              const missingRes = await apiRequest(ctx.baseUrl, "/api/tools/nonexistent-slug", {
                headers: { "X-Forwarded-For": "10.22.56.2" },
              });
              assertEqual(missingRes.status, 404);
              assertEqual(missingRes.json?.error, "Tool not found");
              assertIncludes(missingRes.headers["x-robots-tag"] || "", "noindex");
            },
          ],
          [
            "GET /api/ai-context matches tools.length and contains zero hardcoded '44+' strings",
            async () => {
              const res = await apiRequest(ctx.baseUrl, "/api/ai-context", {
                headers: { "X-Forwarded-For": "10.22.56.3" },
              });
              assertEqual(res.status, 200);
              assertEqual(res.json?.trust_signals?.tools_available, tools.length);
              assertEqual(res.json?.structured_data?.tool_entities?.length, tools.length);
              assert(!res.text.includes("44+"), "No stale 44+ string in /api/ai-context");
            },
          ],
          [
            "POST /api/mcp returns -32700 on invalid JSON and 404 / -32601 on unknown method & tool",
            async () => {
              const badJson = await apiRequest(ctx.baseUrl, "/api/mcp", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.56.1", "Content-Type": "application/json" },
                body: "{",
              });
              assertEqual(badJson.status, 400);
              assertEqual(badJson.json?.error?.code, -32700);

              const badMethod = await apiRequest(ctx.baseUrl, "/api/mcp", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.56.1" },
                body: { jsonrpc: "2.0", id: 2, method: "foo/bar", params: {} },
              });
              assertEqual(badMethod.status, 404);
              assertEqual(badMethod.json?.error?.code, -32601);

              const badTool = await apiRequest(ctx.baseUrl, "/api/mcp", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.56.1" },
                body: {
                  jsonrpc: "2.0",
                  id: 3,
                  method: "tools/call",
                  params: { name: "hack_tool", arguments: {} },
                },
              });
              assertEqual(badTool.status, 404);
              assertEqual(badTool.json?.error?.code, -32601);
            },
          ],
          [
            "POST /api/mcp estimate_youtube_earnings clamps negative views and enforces views: 0 -> $0",
            async () => {
              const negRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.56.1" },
                body: {
                  jsonrpc: "2.0",
                  id: 4,
                  method: "tools/call",
                  params: {
                    name: "estimate_youtube_earnings",
                    arguments: { views: -500, country: "usa" },
                  },
                },
              });
              assertEqual(negRes.status, 200);
              const negPayload = JSON.parse(negRes.json?.result?.content?.[0]?.text || "{}");
              assert(negPayload.views >= 0 && Number.isFinite(negPayload.estimatedEarningsUsd?.avg));

              const zeroRes = await apiRequest(ctx.baseUrl, "/api/mcp", {
                method: "POST",
                headers: { "X-Forwarded-For": "10.22.56.1" },
                body: {
                  jsonrpc: "2.0",
                  id: 5,
                  method: "tools/call",
                  params: {
                    name: "estimate_youtube_earnings",
                    arguments: { views: 0, country: "usa" },
                  },
                },
              });
              assertEqual(zeroRes.status, 200);
              const zeroPayload = JSON.parse(zeroRes.json?.result?.content?.[0]?.text || "{}");
              assertEqual(zeroPayload.views, 0, "views: 0 must not fall back to 10000");
              assertEqual(zeroPayload.estimatedEarningsUsd?.avg, 0, "0 views -> $0 avg earnings");
            },
          ],
          [
            "GET /api/subscription returns 200 { isPro: false } when DB is absent / unauthenticated",
            async () => {
              const res = await apiRequest(ctx.baseUrl, "/api/subscription", {
                headers: { "X-Forwarded-For": "10.22.56.4" },
              });
              assertEqual(res.status, 200);
              assertEqual(res.json?.isPro, false);
            },
          ],
          [
            "/.well-known/ai-plugin.json and /.well-known/security.txt return valid Content-Type & non-empty payloads",
            async () => {
              const pluginRes = await apiRequest(ctx.baseUrl, "/.well-known/ai-plugin.json", {
                headers: { "X-Forwarded-For": "10.22.56.5" },
              });
              assertEqual(pluginRes.status, 200);
              assertIncludes(pluginRes.headers["content-type"] || "", "application/json");
              assert(
                typeof pluginRes.json?.name_for_model === "string" &&
                  pluginRes.json.name_for_model.length > 0,
              );

              const secRes = await apiRequest(ctx.baseUrl, "/.well-known/security.txt", {
                headers: { "X-Forwarded-For": "10.22.56.5" },
              });
              assertEqual(secRes.status, 200);
              assertIncludes(secRes.headers["content-type"] || "", "text/plain");
              assertIncludes(secRes.text, "Contact:");
            },
          ],
        ]);
      },
    },
  ];
}
