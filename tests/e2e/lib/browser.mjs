import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const require = createRequire(import.meta.url);

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export function createTinyPngBuffer({
  width = 64,
  height = 36,
  rgba = [124, 58, 237, 255],
  twoTone = true,
  minBytes = 1200,
} = {}) {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = 1 + w * 4;
  const raw = Buffer.alloc(h * stride);
  const darkPixel = [15, 23, 42, 255];
  const brightPixel = [250, 204, 21, 255];

  for (let y = 0; y < h; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < w; x++) {
      const pxStart = rowStart + 1 + x * 4;
      const color = twoTone ? (x < w / 2 ? darkPixel : brightPixel) : rgba;
      raw[pxStart] = color[0] ?? 0;
      raw[pxStart + 1] = color[1] ?? 0;
      raw[pxStart + 2] = color[2] ?? 0;
      raw[pxStart + 3] = color[3] ?? 255;
    }
  }

  const compressed = zlib.deflateSync(raw);
  const ihdrChunk = makePngChunk("IHDR", ihdr);
  const idatChunk = makePngChunk("IDAT", compressed);
  const iendChunk = makePngChunk("IEND", Buffer.alloc(0));

  const baseLength =
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length;

  const chunks = [signature, ihdrChunk, idatChunk];

  if (minBytes > baseLength) {
    const needed = minBytes - baseLength;
    const prefix = "Comment\0";
    // Each chunk adds 12 bytes overhead (4 len + 4 type + 4 crc)
    const padChars = Math.max(1, needed - 12 - prefix.length);
    const textPayload = Buffer.from(prefix + "x".repeat(padChars), "latin1");
    chunks.push(makePngChunk("tEXt", textPayload));
  }

  chunks.push(iendChunk);
  return Buffer.concat(chunks);
}

export function createWavBuffer({
  frequencyHz = 440,
  amplitude = 0.25,
  durationSec = 2,
  sampleRate = 48000,
  channels = 1,
  clip = false,
} = {}) {
  const numChannels = Math.max(1, Math.floor(channels));
  const rate = Math.max(8000, Math.floor(sampleRate));
  const numFrames = Math.max(1, Math.round(rate * durationSec));
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = rate * blockAlign;
  const dataSize = numFrames * blockAlign;

  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16); // PCM fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(16, 34); // bitsPerSample
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(dataSize, 40);

  const effectiveAmp = clip ? 1.05 : Math.max(0, Math.min(1, amplitude));

  for (let i = 0; i < numFrames; i++) {
    const raw = Math.sin((2 * Math.PI * frequencyHz * i) / rate) * effectiveAmp;
    const clamped = Math.max(-1, Math.min(1, raw));
    const sample = Math.round(clamped * 32767);
    for (let ch = 0; ch < numChannels; ch++) {
      const offset = 44 + (i * numChannels + ch) * bytesPerSample;
      buf.writeInt16LE(sample, offset);
    }
  }

  return buf;
}

function findPlaywrightPackageDir() {
  const localAppData =
    process.env.LOCALAPPDATA ||
    (process.env.USERPROFILE
      ? path.join(process.env.USERPROFILE, "AppData", "Local")
      : "");

  if (localAppData) {
    const npxRoot = path.join(localAppData, "npm-cache", "_npx");
    if (fs.existsSync(npxRoot)) {
      const entries = fs.readdirSync(npxRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const pwDir = path.join(npxRoot, entry.name, "node_modules", "playwright");
        const pkgJsonPath = path.join(pwDir, "package.json");
        if (!fs.existsSync(pkgJsonPath)) continue;
        try {
          const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
          if (typeof pkg.version === "string" && pkg.version.startsWith("1.49.")) {
            return pwDir;
          }
        } catch {
          // Ignore malformed package.json
        }
      }
    }
  }

  try {
    return path.dirname(require.resolve("playwright/package.json"));
  } catch {
    throw new Error(
      "Could not locate Playwright 1.49.* in %LOCALAPPDATA%\\npm-cache\\_npx or local node_modules.",
    );
  }
}

function resolveBrowserExecutable(pw) {
  try {
    const bundled = pw.chromium.executablePath();
    if (bundled && fs.existsSync(bundled)) {
      return bundled;
    }
  } catch {
    // Fall through to system browsers
  }

  const systemCandidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : [
          "/usr/bin/google-chrome",
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        ];

  for (const candidate of systemCandidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("No Chromium, Google Chrome, or Microsoft Edge executable found.");
}

export async function launchBrowser({ headless = true } = {}) {
  const pwDir = findPlaywrightPackageDir();
  const pw = require(pwDir);
  const executablePath = resolveBrowserExecutable(pw);

  return pw.chromium.launch({
    headless,
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
}

const IMAGE_CDN_HOSTS = new Set([
  "i.ytimg.com",
  "i3.ytimg.com",
  "i4.ytimg.com",
  "img.youtube.com",
  "yt3.ggpht.com",
  "yt3.googleusercontent.com",
  "lh3.googleusercontent.com",
  "images.unsplash.com",
  "placehold.co",
  "replicate.delivery",
  "pbxt.replicate.delivery",
  "api.qrserver.com",
]);

const AD_AND_ANALYTICS_HOSTS = new Set([
  "pagead2.googlesyndication.com",
  "www.googletagmanager.com",
  "googletagmanager.com",
  "google-analytics.com",
  "www.google-analytics.com",
  "googleads.g.doubleclick.net",
  "fundingchoicesmessages.google.com",
  "adservice.google.com",
  "clarity.ms",
  "www.clarity.ms",
]);

const EMBED_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

function isLocalHostname(hostname) {
  return (
    hostname === "127.0.0.1" ||
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

export async function installExternalStubs(page, handlers = {}) {
  const imageBuffer =
    handlers.imageBuffer ??
    createTinyPngBuffer({ width: 64, height: 36, twoTone: true, minBytes: 1200 });
  const apiHandlers = handlers.api || {};
  const extraRoutes = Array.isArray(handlers.extraRoutes) ? handlers.extraRoutes : [];
  const blockUnhandledExternal = handlers.blockUnhandledExternal !== false;

  const routeHandler = async (route) => {
    const request = route.request();
    const urlStr = request.url();

    for (const extra of extraRoutes) {
      if (typeof extra.matches === "function" && extra.matches(urlStr, request)) {
        return extra.handler(route, request);
      }
      if (extra.pattern instanceof RegExp && extra.pattern.test(urlStr)) {
        return extra.handler(route, request);
      }
      if (typeof extra.pattern === "string" && urlStr.includes(extra.pattern)) {
        return extra.handler(route, request);
      }
    }

    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch {
      return route.continue();
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return route.continue();
    }

    const hostname = parsed.hostname.toLowerCase();

    if (isLocalHostname(hostname)) {
      if (parsed.pathname.startsWith("/api/")) {
        const directHandler =
          apiHandlers[parsed.pathname] ??
          Object.entries(apiHandlers).find(([prefix]) => {
            const cleanPrefix = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
            return (
              parsed.pathname === cleanPrefix ||
              parsed.pathname.startsWith(`${cleanPrefix}/`)
            );
          })?.[1];

        if (typeof directHandler === "function") {
          const result = await directHandler(route, request);
          if (
            result &&
            typeof result === "object" &&
            ("status" in result || "body" in result)
          ) {
            return route.fulfill({
              status: result.status ?? 200,
              contentType: result.contentType ?? "application/json",
              headers: result.headers,
              body:
                typeof result.body === "string" || Buffer.isBuffer(result.body)
                  ? result.body
                  : JSON.stringify(result.body ?? {}),
            });
          }
          return;
        }
        if (directHandler && typeof directHandler === "object") {
          return route.fulfill({
            status: directHandler.status ?? 200,
            contentType: directHandler.contentType ?? "application/json",
            headers: directHandler.headers,
            body:
              typeof directHandler.body === "string" ||
              Buffer.isBuffer(directHandler.body)
                ? directHandler.body
                : JSON.stringify(directHandler.body ?? {}),
          });
        }
      }
      return route.continue();
    }

    if (IMAGE_CDN_HOSTS.has(hostname)) {
      return route.fulfill({
        status: 200,
        contentType: "image/png",
        body: imageBuffer,
      });
    }

    if (EMBED_HOSTS.has(hostname) && parsed.pathname.startsWith("/embed/")) {
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><html><body>YouTube Embed Stub</body></html>",
      });
    }

    if (AD_AND_ANALYTICS_HOSTS.has(hostname)) {
      const body =
        hostname === "pagead2.googlesyndication.com"
          ? "window.adsbygoogle = window.adsbygoogle || [];"
          : "";
      return route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body,
      });
    }

    if (!blockUnhandledExternal) {
      return route.continue();
    }

    const rType = request.resourceType();
    if (rType === "image") {
      return route.fulfill({
        status: 200,
        contentType: "image/png",
        body: imageBuffer,
      });
    }
    if (rType === "script") {
      return route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "",
      });
    }
    if (rType === "stylesheet") {
      return route.fulfill({
        status: 200,
        contentType: "text/css",
        body: "",
      });
    }
    if (rType === "document") {
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<!doctype html><html><body></body></html>",
      });
    }

    return route.fulfill({
      status: 204,
      body: "",
    });
  };

  await page.route("**/*", routeHandler);

  return async function uninstall() {
    await page.unroute("**/*", routeHandler);
  };
}

let nextPageIpSeq = 0;

function allocatePageIp() {
  nextPageIpSeq += 1;
  let hi = Math.floor(nextPageIpSeq / 250) + 1;
  const lo = (nextPageIpSeq % 250) + 1;
  if (hi === 99) {
    // Keep 10.99.99.* free for dedicated rate-limit tests (e.g. 10.99.99.55)
    hi = 100;
  }
  return `10.99.${hi}.${lo}`;
}

export async function withPage(browser, baseUrl, fn, opts = {}) {
  const {
    allowConsoleErrors = false,
    allowPageErrors = false,
    allowServer5xx = false,
    allowServerErrors = false,
    stubExternal = true,
    stubAds = true,
    stubs,
    handlers,
    viewport = { width: 1280, height: 800 },
    extraHTTPHeaders: customHeaders,
  } = opts;

  const pageIp = allocatePageIp();
  const context = await browser.newContext({
    viewport,
    reducedMotion: "reduce",
    extraHTTPHeaders: {
      "x-forwarded-for": pageIp,
      ...(customHeaders || {}),
    },
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const server5xx = [];
  const failedUrls = [];

  const normalizedBase = baseUrl.replace(/\/+$/, "");

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  page.on("pageerror", (err) => {
    pageErrors.push(err instanceof Error ? err.stack || err.message : String(err));
  });

  page.on("response", (res) => {
    const url = res.url();
    const status = res.status();
    if (status >= 400) {
      failedUrls.push(`${status} ${url}`);
    }
    if (url.startsWith(normalizedBase) && status >= 500) {
      server5xx.push(`${status} ${url}`);
    }
  });

  let uninstallStubs = null;
  if (stubExternal !== false && stubAds !== false) {
    uninstallStubs = await installExternalStubs(page, handlers ?? stubs ?? {});
  }

  let fnError = null;
  let result;
  try {
    result = await fn({
      page,
      consoleErrors,
      pageErrors,
      server5xx,
      failedUrls,
      context,
    });
  } catch (err) {
    fnError = err;
  } finally {
    if (uninstallStubs) {
      await uninstallStubs().catch(() => {});
    }
    await context.close().catch(() => {});
  }

  if (fnError) {
    throw fnError;
  }

  const problems = [];
  if (!allowConsoleErrors && consoleErrors.length > 0) {
    const failedNote =
      failedUrls.length > 0 ? ` | failedUrls(${failedUrls.length}): ${failedUrls.join(", ")}` : "";
    problems.push(
      `console.error(${consoleErrors.length}): ${consoleErrors.join(" | ")}${failedNote}`,
    );
  }
  if (!allowPageErrors && pageErrors.length > 0) {
    problems.push(`pageerror(${pageErrors.length}): ${pageErrors.join(" | ")}`);
  }
  if (!allowServer5xx && !allowServerErrors && server5xx.length > 0) {
    problems.push(`server5xx(${server5xx.length}): ${server5xx.join(" | ")}`);
  }

  if (problems.length > 0) {
    throw new Error(`Browser page errors detected:\n- ${problems.join("\n- ")}`);
  }

  return result;
}

export async function dispatchOversizedFile(page, selector, { name, type, size }) {
  await page.locator(selector).evaluate(
    (input, opts) => {
      const file = new File([new Uint8Array(1024)], opts.name, { type: opts.type });
      Object.defineProperty(file, "size", { configurable: true, value: opts.size });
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

export async function waitForToolHydration(page, timeoutMs = 25_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await page
      .evaluate(() => {
        if (document.readyState !== "complete") return null;
        const hasReactKeys = (el) => {
          const keys = Object.keys(el);
          return (
            keys.some((k) => k.startsWith("__reactProps$")) &&
            keys.some((k) => k.startsWith("__reactFiber$"))
          );
        };
        const hasReactFormSubmit = (form) => {
          const keys = Object.keys(form);
          const propsKey = keys.find((k) => k.startsWith("__reactProps$"));
          const fiberKey = keys.find((k) => k.startsWith("__reactFiber$"));
          if (!propsKey || !fiberKey) return false;
          const hasSubmitControl = Boolean(
            form.querySelector('button[type="submit"], input[type="submit"]'),
          );
          if (hasSubmitControl || !form.hasAttribute("action")) {
            return typeof form[propsKey]?.onSubmit === "function";
          }
          return true;
        };
        const studio = document.querySelector(".studio-console-3d");
        const root = studio || document.querySelector("main") || document.body;
        if (!root) return null;
        const controls = Array.from(root.querySelectorAll("button, input, select, textarea"));
        if (controls.length === 0) return null;
        if (studio) {
          const forms = Array.from(studio.querySelectorAll("form"));
          if (forms.length > 0 && !forms.every(hasReactFormSubmit)) {
            return null;
          }
          if (!controls.every(hasReactKeys)) return null;
          return { hydrated: true, hasStudio: true, hasStudioForms: forms.length > 0 };
        }
        return controls.some(hasReactKeys)
          ? { hydrated: true, hasStudio: false, hasStudioForms: false }
          : null;
      })
      .catch(() => null);
    if (state?.hydrated) {
      if (state.hasStudio) {
        const remainingMs = Math.max(500, Math.min(5_000, deadline - Date.now()));
        await page.waitForLoadState("networkidle", { timeout: remainingMs }).catch(() => {});
        const settleBudgetMs = Math.max(300, Math.min(3_000, deadline - Date.now()));
        await page
          .evaluate((budgetMs) => {
            return new Promise((resolve) => {
              const start = performance.now();
              let prevSnapshot = null;
              let stableFrames = 0;

              const isFiniteStudioAnim = (studio, anim) => {
                const target = anim.effect?.target;
                if (!target || (target !== studio && !studio.contains(target))) {
                  return false;
                }
                const timing = anim.effect?.getComputedTiming?.();
                return timing?.iterations !== Infinity;
              };

              const getBoxSnapshot = (studio) => {
                const els = Array.from(
                  studio.querySelectorAll("button, input, select, textarea"),
                );
                return els
                  .map((el) => {
                    const r = el.getBoundingClientRect();
                    return `${Math.round(r.left * 100)}:${Math.round(r.top * 100)}:${Math.round(r.width * 100)}:${Math.round(r.height * 100)}`;
                  })
                  .join("|");
              };

              const step = () => {
                const studio = document.querySelector(".studio-console-3d");
                if (!studio) {
                  resolve();
                  return;
                }
                const anims =
                  typeof document.getAnimations === "function"
                    ? document.getAnimations()
                    : [];
                const runningFinite = anims.some(
                  (anim) =>
                    isFiniteStudioAnim(studio, anim) && anim.playState !== "finished",
                );
                const snapshot = getBoxSnapshot(studio);
                if (!runningFinite && snapshot.length > 0 && snapshot === prevSnapshot) {
                  stableFrames += 1;
                  if (stableFrames >= 2) {
                    resolve();
                    return;
                  }
                } else {
                  stableFrames = 0;
                  prevSnapshot = snapshot;
                }

                if (performance.now() - start >= budgetMs) {
                  resolve();
                  return;
                }
                requestAnimationFrame(step);
              };

              requestAnimationFrame(step);
            });
          }, settleBudgetMs)
          .catch(() => {});
        return;
      }
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 120))),
          ),
      );
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for React tool hydration`);
}

export async function gotoTool(page, baseUrl, slug, query = "") {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const res = await page.goto(`${normalizedBase}/tools/${slug}${query}`, {
    waitUntil: "load",
    timeout: 45_000,
  });
  if (!res) {
    throw new Error(`No HTTP response for /tools/${slug}`);
  }
  if (res.status() !== 200) {
    throw new Error(`HTTP status for /tools/${slug}: expected 200, received ${res.status()}`);
  }
  await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
  await waitForToolHydration(page, 25_000);
}
