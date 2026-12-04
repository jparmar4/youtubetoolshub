import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { launchBrowser } from "../../tests/e2e/lib/browser.mjs";
import { REPO_ROOT, startIsolatedServer } from "../../tests/e2e/lib/env.mjs";

function parseArgs(argv) {
  const opts = {
    tier: "smoke",
    filter: "",
    mode: "dev",
    baseUrl: "",
    jsonPath: "",
    keepTmp: false,
    headless: true,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--keep-tmp") {
      opts.keepTmp = true;
    } else if (arg === "--headed") {
      opts.headless = false;
    } else if (arg.startsWith("--tier=")) {
      opts.tier = arg.slice("--tier=".length);
    } else if (arg === "--tier" && i + 1 < argv.length) {
      opts.tier = argv[++i];
    } else if (arg.startsWith("--filter=")) {
      opts.filter = arg.slice("--filter=".length);
    } else if (arg === "--filter" && i + 1 < argv.length) {
      opts.filter = argv[++i];
    } else if (arg.startsWith("--mode=")) {
      opts.mode = arg.slice("--mode=".length);
    } else if (arg === "--mode" && i + 1 < argv.length) {
      opts.mode = argv[++i];
    } else if (arg.startsWith("--base-url=")) {
      opts.baseUrl = arg.slice("--base-url=".length);
    } else if (arg === "--base-url" && i + 1 < argv.length) {
      opts.baseUrl = argv[++i];
    } else if (arg.startsWith("--json=")) {
      opts.jsonPath = arg.slice("--json=".length);
    } else if (arg === "--json" && i + 1 < argv.length) {
      opts.jsonPath = argv[++i];
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  if (!["all", "1", "2", "3", "4", "smoke"].includes(opts.tier)) {
    throw new Error(
      `Invalid --tier="${opts.tier}". Expected one of: all, 1, 2, 3, 4, smoke`,
    );
  }
  if (!["dev", "prod"].includes(opts.mode)) {
    throw new Error(`Invalid --mode="${opts.mode}". Expected dev or prod`);
  }

  return opts;
}

function collectSpecFiles(tier) {
  const e2eRoot = path.join(REPO_ROOT, "tests/e2e");
  const files = [];

  if (tier === "smoke") {
    const smokeFile = path.join(e2eRoot, "smoke.mjs");
    if (fs.existsSync(smokeFile)) {
      files.push(smokeFile);
    }
    return files;
  }

  const tierNumbers = tier === "all" ? ["1", "2", "3", "4"] : [tier];
  for (const num of tierNumbers) {
    const tierDir = path.join(e2eRoot, `tier${num}`);
    if (!fs.existsSync(tierDir)) continue;
    const entries = fs
      .readdirSync(tierDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".mjs"))
      .map((entry) => entry.name)
      .sort();

    for (const name of entries) {
      files.push(path.join(tierDir, name));
    }
  }

  return files;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = new Date().toISOString();
  const runStartMs = Date.now();

  const specFiles = collectSpecFiles(opts.tier);
  if (specFiles.length === 0) {
    console.error(
      `[E2E] No spec files found for --tier=${opts.tier}. Exiting with code 1.`,
    );
    process.exitCode = 1;
    return;
  }

  let server = null;
  let browser = null;
  let cleaningUp = false;

  const cleanup = async () => {
    if (cleaningUp) return;
    cleaningUp = true;
    if (browser) {
      await browser.close().catch(() => {});
      browser = null;
    }
    if (server) {
      await server.stop().catch((err) => {
        console.error("[E2E] Server cleanup error:", err);
      });
      server = null;
    }
  };

  const onSignal = async (signal) => {
    console.error(`\n[E2E] Received ${signal}, shutting down...`);
    await cleanup();
    process.exit(1);
  };

  process.once("SIGINT", () => void onSignal("SIGINT"));
  process.once("SIGTERM", () => void onSignal("SIGTERM"));

  const results = [];
  let baseUrl = opts.baseUrl;

  try {
    if (!baseUrl) {
      console.log(`[E2E] Starting isolated ${opts.mode} server (maskCredentials=true)...`);
      server = await startIsolatedServer({
        mode: opts.mode,
        maskCredentials: true,
        keepTmp: opts.keepTmp,
      });
      baseUrl = server.baseUrl;
      console.log(`[E2E] Isolated server ready at ${baseUrl}`);
    } else {
      baseUrl = baseUrl.replace(/\/+$/, "");
      console.log(`[E2E] Using external server at ${baseUrl}`);
    }

    browser = await launchBrowser({ headless: opts.headless });

    const ctx = {
      baseUrl,
      browser,
      mode: opts.mode,
      maskCredentials: !opts.baseUrl,
      isExternalBaseUrl: Boolean(opts.baseUrl),
      keepTmp: opts.keepTmp,
      startIsolatedServer,
    };

    const allTests = [];
    for (const filePath of specFiles) {
      const mod = await import(pathToFileURL(filePath).href);
      if (typeof mod.getTests !== "function") {
        throw new Error(`Spec ${filePath} does not export getTests(ctx)`);
      }
      const specTests = await mod.getTests(ctx);
      if (!Array.isArray(specTests)) {
        throw new Error(`Spec ${filePath} getTests(ctx) must return an array`);
      }
      for (const testCase of specTests) {
        allTests.push({
          ...testCase,
          tier: testCase.tier ?? mod.tier ?? opts.tier,
          specFile: path.relative(REPO_ROOT, filePath),
        });
      }
    }

    const filterLower = opts.filter.trim().toLowerCase();
    const selectedTests = filterLower
      ? allTests.filter((t) => {
          const haystack = `${t.id ?? ""} ${t.feature ?? ""} ${t.title ?? ""}`.toLowerCase();
          return haystack.includes(filterLower);
        })
      : allTests;

    if (selectedTests.length === 0) {
      console.error(
        `[E2E] 0 tests matched (tier=${opts.tier}, filter=${JSON.stringify(opts.filter)}).`,
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      `[E2E] Executing ${selectedTests.length} test(s) (tier=${opts.tier}, mode=${opts.mode})...`,
    );

    for (const testCase of selectedTests) {
      const testStart = Date.now();
      const label = `${testCase.id} — ${testCase.title}`;
      try {
        await testCase.run(ctx);
        const durationMs = Date.now() - testStart;
        results.push({
          id: testCase.id,
          tier: testCase.tier,
          feature: testCase.feature,
          title: testCase.title,
          specFile: testCase.specFile,
          status: "pass",
          durationMs,
        });
        console.log(`  [PASS] ${label} (${durationMs}ms)`);
      } catch (err) {
        const durationMs = Date.now() - testStart;
        const message = err instanceof Error ? err.message : String(err);
        const stack = err instanceof Error ? err.stack : undefined;
        results.push({
          id: testCase.id,
          tier: testCase.tier,
          feature: testCase.feature,
          title: testCase.title,
          specFile: testCase.specFile,
          status: "fail",
          durationMs,
          error: message,
          stack,
        });
        console.error(`  [FAIL] ${label} (${durationMs}ms)\n${stack || message}`);
      }
    }
  } finally {
    await cleanup();
  }

  const finishedAt = new Date().toISOString();
  const totalDurationMs = Date.now() - runStartMs;
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const total = results.length;

  console.log(
    `\n[E2E] Summary: ${passed}/${total} passed, ${failed} failed (${totalDurationMs}ms)`,
  );

  if (opts.jsonPath) {
    const outPath = path.resolve(process.cwd(), opts.jsonPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          tier: opts.tier,
          mode: opts.mode,
          baseUrl,
          startedAt,
          finishedAt,
          durationMs: totalDurationMs,
          total,
          passed,
          failed,
          results,
        },
        null,
        2,
      ),
      "utf8",
    );
    console.log(`[E2E] Wrote JSON report to ${outPath}`);
  }

  process.exitCode = total > 0 && failed === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error("[E2E] Fatal runner error:", err);
  process.exit(1);
});
