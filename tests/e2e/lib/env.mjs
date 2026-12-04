import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, "../../..");

const require = createRequire(import.meta.url);

const MASKED_CREDENTIAL_KEYS = [
  "AI_API_KEY",
  "GEMINI_API_KEY",
  "GEMINIFREEAI_API_KEY",
  "OPENAI_API_KEY",
  "REPLICATE_API_TOKEN",
  "YOUTUBE_API_KEY",
  "YOUTUBE_API_KEYS",
  "MYSQL_HOST",
  "MYSQL_DATABASE",
  "MYSQL_USER",
  "MYSQL_PASSWORD",
  "MYSQL_PORT",
  "MYSQL_URL",
  "DB_HOST",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
  "DB_PORT",
  "DATABASE_URL",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "EMAIL_USER",
  "EMAIL_PASS",
];

function resolveLocalModulePath(fromFile, specifier) {
  const basePath = specifier.startsWith("@/")
    ? path.join(REPO_ROOT, "src", specifier.slice(2))
    : path.resolve(path.dirname(fromFile), specifier);

  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.mts`,
    `${basePath}.js`,
    `${basePath}.mjs`,
    `${basePath}.json`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
    path.join(basePath, "index.mts"),
    path.join(basePath, "index.js"),
    path.join(basePath, "index.mjs"),
    path.join(basePath, "index.json"),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return path.resolve(candidate);
      }
    } catch {
      // Ignore stat errors on invalid paths
    }
  }
  return null;
}

function createIconProxy() {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "__esModule") return true;
        if (prop === "default") return createIconProxy();
        return function MockIcon() {
          return String(prop);
        };
      },
    },
  );
}

function transpileAndRunTs(tsPath, moduleCache = new Map()) {
  const resolvedPath = path.resolve(tsPath);
  if (moduleCache.has(resolvedPath)) {
    return moduleCache.get(resolvedPath).exports;
  }

  if (resolvedPath.endsWith(".json")) {
    const parsed = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
    const jsonMod = { exports: parsed };
    moduleCache.set(resolvedPath, jsonMod);
    return parsed;
  }

  const ts = require(path.join(REPO_ROOT, "node_modules/typescript"));
  const source = fs.readFileSync(resolvedPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: resolvedPath,
  });

  const mod = { exports: {} };
  moduleCache.set(resolvedPath, mod);

  const iconProxy = createIconProxy();
  const assetExtRe = /\.(css|scss|sass|less|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot)$/i;

  const customRequire = (specifier) => {
    if (
      specifier === "react-icons" ||
      specifier.startsWith("react-icons/") ||
      specifier === "lucide-react"
    ) {
      return iconProxy;
    }
    if (specifier === "server-only" || specifier === "client-only" || assetExtRe.test(specifier)) {
      return {};
    }
    if (specifier.startsWith("@/") || specifier.startsWith("./") || specifier.startsWith("../")) {
      const targetPath = resolveLocalModulePath(resolvedPath, specifier);
      if (!targetPath) {
        throw new Error(`Cannot find module '${specifier}' required from '${resolvedPath}'`);
      }
      return transpileAndRunTs(targetPath, moduleCache);
    }
    return require(specifier);
  };

  vm.runInNewContext(transpiled.outputText, {
    module: mod,
    exports: mod.exports,
    require: customRequire,
    __filename: resolvedPath,
    __dirname: path.dirname(resolvedPath),
    process,
    console,
  });

  return mod.exports;
}

export function loadToolsRegistry() {
  const moduleCache = new Map();
  const toolsMod = transpileAndRunTs(path.join(REPO_ROOT, "src/config/tools.ts"), moduleCache);
  const metaMod = transpileAndRunTs(path.join(REPO_ROOT, "src/config/tool-meta.ts"), moduleCache);

  return {
    tools: toolsMod.tools,
    toolCategories: toolsMod.toolCategories,
    normalizeCategoryId: toolsMod.normalizeCategoryId,
    getToolBySlug: toolsMod.getToolBySlug,
    getToolsByCategory: toolsMod.getToolsByCategory,
    getFeaturedTools: toolsMod.getFeaturedTools,
    toolMeta: metaMod.toolMeta,
    getToolMetaBySlug: metaMod.getToolMetaBySlug,
  };
}

export function findFreePort(host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, host, () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close((closeErr) => {
        if (closeErr) {
          reject(closeErr);
        } else if (!port) {
          reject(new Error("Failed to allocate an ephemeral port"));
        } else {
          resolve(port);
        }
      });
    });
  });
}

function buildIsolatedEnv(baseUrl, maskCredentials) {
  const env = { ...process.env };
  if (maskCredentials !== false) {
    for (const key of MASKED_CREDENTIAL_KEYS) {
      env[key] = "";
    }
  }
  env.NEXT_TELEMETRY_DISABLED = "1";
  env.AUTH_SECRET = "e2e-test-auth-secret-do-not-use-in-prod";
  env.AUTH_URL = baseUrl;
  env.NEXTAUTH_URL = baseUrl;
  env.AUTO_INDEXNOW = "0";
  return env;
}

function createDirLink(targetDir, linkPath) {
  if (process.platform === "win32") {
    execFileSync("cmd", ["/c", "mklink", "/J", linkPath, targetDir], {
      stdio: "ignore",
      windowsHide: true,
    });
  } else {
    fs.symlinkSync(targetDir, linkPath, "dir");
  }
}

function removeDirLink(linkPath) {
  if (!fs.existsSync(linkPath)) return;
  try {
    fs.rmdirSync(linkPath);
  } catch {
    if (process.platform === "win32") {
      execFileSync("cmd", ["/c", "rmdir", linkPath], {
        stdio: "ignore",
        windowsHide: true,
      });
    } else {
      fs.unlinkSync(linkPath);
    }
  }
}

function killProcessTree(child) {
  if (!child || child.pid == null) return;
  if (child.exitCode !== null || child.signalCode !== null) return;

  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/T", "/F", "/PID", String(child.pid)], {
        stdio: "ignore",
        windowsHide: true,
      });
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        // Ignore already-exited child errors
      }
    }
  } else {
    try {
      child.kill("SIGKILL");
    } catch {
      // Ignore already-exited child errors
    }
  }
}

function appendRing(buf, chunk, maxChars = 12_000) {
  const next = buf + chunk;
  return next.length > maxChars ? next.slice(next.length - maxChars) : next;
}

export async function startIsolatedServer({
  mode = "dev",
  maskCredentials = true,
  port,
  keepTmp = false,
  timeoutMs = 60_000,
} = {}) {
  const chosenPort = port ?? (await findFreePort("127.0.0.1"));
  const baseUrl = `http://127.0.0.1:${chosenPort}`;
  const env = buildIsolatedEnv(baseUrl, maskCredentials);

  let tmpDir = null;
  const junctions = [];
  let child = null;
  let stdout = "";
  let stderr = "";
  let stopped = false;

  const stop = async () => {
    if (stopped) return;
    stopped = true;
    killProcessTree(child);

    if (process.platform === "win32") {
      await delay(300);
    }

    if (tmpDir && !keepTmp) {
      for (const junctionPath of junctions) {
        removeDirLink(junctionPath);
        if (fs.existsSync(junctionPath)) {
          throw new Error(`Refusing to delete tmpDir while link remains: ${junctionPath}`);
        }
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };

  try {
    if (mode === "prod") {
      const standaloneServer = path.join(REPO_ROOT, ".next/standalone/server.js");
      if (!fs.existsSync(standaloneServer)) {
        throw new Error(
          `Cannot start server in prod mode: ${standaloneServer} does not exist. Run a production build first.`,
        );
      }

      env.PORT = String(chosenPort);
      env.BIND_HOST = "127.0.0.1";
      env.HOSTNAME = "127.0.0.1";
      env.NODE_ENV = "production";

      child = spawn(process.execPath, [path.join(REPO_ROOT, "server.js")], {
        cwd: REPO_ROOT,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });
    } else if (mode === "dev") {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "yth-e2e-"));

      // Copy src & public (small dirs) so Next.js recursiveReadDir & watchpack
      // do not stall on top-level Windows NTFS junctions, while junctioning
      // heavy/shared dirs (data, lib, node_modules).
      for (const dirName of ["src", "public"]) {
        const srcDir = path.join(REPO_ROOT, dirName);
        if (fs.existsSync(srcDir)) {
          fs.cpSync(srcDir, path.join(tmpDir, dirName), { recursive: true });
        }
      }

      for (const dirName of ["data", "lib", "node_modules"]) {
        const srcDir = path.join(REPO_ROOT, dirName);
        if (fs.existsSync(srcDir)) {
          const destDir = path.join(tmpDir, dirName);
          createDirLink(srcDir, destDir);
          junctions.push(destDir);
        }
      }

      const filesToCopy = ["package.json", "tsconfig.json", "postcss.config.mjs"];
      if (fs.existsSync(path.join(REPO_ROOT, "next-env.d.ts"))) {
        filesToCopy.push("next-env.d.ts");
      }
      if (maskCredentials === false && fs.existsSync(path.join(REPO_ROOT, ".env.local"))) {
        filesToCopy.push(".env.local");
      }
      for (const fileName of filesToCopy) {
        const srcFile = path.join(REPO_ROOT, fileName);
        if (fs.existsSync(srcFile)) {
          fs.copyFileSync(srcFile, path.join(tmpDir, fileName));
        }
      }

      fs.copyFileSync(
        path.join(REPO_ROOT, "next.config.mjs"),
        path.join(tmpDir, "base-next.config.mjs"),
      );

      const wrapperConfig = [
        `import baseConfig from "./base-next.config.mjs";`,
        `const resolved = typeof baseConfig === "function" ? await baseConfig("phase-development-server", {}) : baseConfig;`,
        `function normalizeEntryValue(val) {`,
        `  if (typeof val === "string") return val.replace(/^\\.\\/([A-Za-z]:\\/)/, "$1");`,
        `  if (Array.isArray(val)) return val.map(normalizeEntryValue);`,
        `  if (val && typeof val === "object" && typeof val.import !== "undefined") {`,
        `    return { ...val, import: normalizeEntryValue(val.import) };`,
        `  }`,
        `  return val;`,
        `}`,
        `function normalizeEntries(entries) {`,
        `  if (!entries || typeof entries !== "object") return entries;`,
        `  const out = {};`,
        `  for (const [k, v] of Object.entries(entries)) out[k] = normalizeEntryValue(v);`,
        `  return out;`,
        `}`,
        `export default {`,
        `  ...resolved,`,
        `  distDir: ".next-e2e",`,
        `  webpack(config, ctx) {`,
        `    const nextCfg = typeof resolved.webpack === "function" ? resolved.webpack(config, ctx) : config;`,
        `    const origEntry = nextCfg.entry;`,
        `    if (typeof origEntry === "function") {`,
        `      nextCfg.entry = async (...args) => normalizeEntries(await origEntry(...args));`,
        `    } else if (origEntry && typeof origEntry === "object") {`,
        `      nextCfg.entry = normalizeEntries(origEntry);`,
        `    }`,
        `    return nextCfg;`,
        `  },`,
        `};`,
        "",
      ].join("\n");
      fs.writeFileSync(path.join(tmpDir, "next.config.mjs"), wrapperConfig, "utf8");

      env.NODE_ENV = "development";
      const nextBin = path.join(REPO_ROOT, "node_modules/next/dist/bin/next");
      child = spawn(
        process.execPath,
        [nextBin, "dev", "--webpack", "-p", String(chosenPort), "-H", "127.0.0.1"],
        {
          cwd: tmpDir,
          env,
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        },
      );
    } else {
      throw new Error(`Unsupported server mode: ${mode}`);
    }

    child.stdout?.on("data", (chunk) => {
      stdout = appendRing(stdout, chunk.toString("utf8"));
    });
    child.stderr?.on("data", (chunk) => {
      stderr = appendRing(stderr, chunk.toString("utf8"));
    });

    let earlyExitInfo = null;
    child.on("exit", (code, signal) => {
      earlyExitInfo = { code, signal };
    });

    const deadline = Date.now() + timeoutMs;
    let ready = false;
    let lastProbeError = "";

    while (Date.now() < deadline) {
      if (earlyExitInfo) {
        throw new Error(
          `Isolated Next server exited prematurely (code=${earlyExitInfo.code}, signal=${earlyExitInfo.signal}).\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`,
        );
      }

      try {
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0) break;
        const probeTimeoutMs = Math.max(1000, Math.min(20_000, remainingMs));
        const res = await fetch(`${baseUrl}/api/health`, {
          headers: { "User-Agent": "YouTubeToolsHub-E2E/1.0" },
          signal: AbortSignal.timeout(probeTimeoutMs),
        });
        if (res.status === 200) {
          const data = await res.json().catch(() => null);
          if (data?.status === "ok") {
            ready = true;
            break;
          }
        }
        lastProbeError = `HTTP ${res.status}`;
      } catch (err) {
        lastProbeError = err instanceof Error ? err.message : String(err);
      }

      await delay(500);
    }

    if (!ready) {
      throw new Error(
        `Timed out after ${timeoutMs}ms waiting for ${baseUrl}/api/health (last error: ${lastProbeError}).\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`,
      );
    }

    return {
      baseUrl,
      port: chosenPort,
      mode,
      tmpDir,
      stop,
      getLogs: () => ({ stdout, stderr }),
    };
  } catch (err) {
    await stop();
    throw err;
  }
}

function hasHeaderCaseInsensitive(headers, targetKey) {
  const lower = targetKey.toLowerCase();
  return Object.keys(headers).some((k) => k.toLowerCase() === lower);
}

export async function apiRequest(
  baseUrl,
  reqPath,
  {
    method = "GET",
    body,
    headers = {},
    includeOrigin = true,
    omitOrigin = false,
    redirect = "follow",
    timeoutMs = 15_000,
  } = {},
) {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const targetUrl = reqPath.startsWith("http")
    ? reqPath
    : `${normalizedBase}${reqPath.startsWith("/") ? "" : "/"}${reqPath}`;

  const mergedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && v !== null) {
      mergedHeaders[k] = String(v);
    }
  }

  if (!hasHeaderCaseInsensitive(mergedHeaders, "user-agent")) {
    mergedHeaders["User-Agent"] = "YouTubeToolsHub-E2E/1.0";
  }

  const shouldIncludeOrigin = includeOrigin !== false && !omitOrigin;
  if (shouldIncludeOrigin) {
    if (!hasHeaderCaseInsensitive(mergedHeaders, "origin")) {
      mergedHeaders.Origin = normalizedBase;
    }
    if (!hasHeaderCaseInsensitive(mergedHeaders, "referer")) {
      mergedHeaders.Referer = `${normalizedBase}/`;
    }
  }

  let payload = body;
  if (
    body !== undefined &&
    typeof body !== "string" &&
    !(body instanceof Uint8Array)
  ) {
    payload = JSON.stringify(body);
    if (!hasHeaderCaseInsensitive(mergedHeaders, "content-type")) {
      mergedHeaders["Content-Type"] = "application/json";
    }
  }

  const res = await fetch(targetUrl, {
    method,
    headers: mergedHeaders,
    body: payload,
    redirect,
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return {
    status: res.status,
    headers: Object.fromEntries(res.headers.entries()),
    text,
    json,
  };
}

export function assert(condition, message = "Assertion failed") {
  if (!condition) {
    throw new Error(message);
  }
}

export function assertEqual(actual, expected, message) {
  if (!Object.is(actual, expected)) {
    const prefix = message ? `${message}: ` : "";
    throw new Error(
      `${prefix}expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
    );
  }
}

export function assertIncludes(haystack, needle, message) {
  const found =
    typeof haystack === "string"
      ? haystack.includes(needle)
      : Array.isArray(haystack)
        ? haystack.includes(needle)
        : false;
  if (!found) {
    const prefix = message ? `${message}: ` : "";
    throw new Error(
      `${prefix}expected ${JSON.stringify(needle)} to be included in ${JSON.stringify(haystack)}`,
    );
  }
}

export function assertMatch(value, regex, message) {
  if (typeof value !== "string" || !regex.test(value)) {
    const prefix = message ? `${message}: ` : "";
    throw new Error(
      `${prefix}expected ${JSON.stringify(value)} to match ${String(regex)}`,
    );
  }
}
