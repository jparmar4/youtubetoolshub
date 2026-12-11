const http = require('http');
const path = require('path');
const fs = require('fs');
const { pipeline } = require('stream');

// Set environment to production if not already set
process.env.NODE_ENV = process.env.NODE_ENV || 'production';

// ─── CRITICAL: Set PORT before requiring standalone server ───
if (!process.env.PORT) {
  process.env.PORT = '3000';
}

// Bind the Node port to loopback so it is only reachable through the local
// panel proxy. A publicly reachable Node port would let attackers rotate a
// spoofed `x-real-ip` / `x-forwarded-for` per request and defeat every
// per-IP rate limit. Override with BIND_HOST=0.0.0.0 only if your proxy
// genuinely runs on a different machine.
if (!process.env.BIND_HOST) {
  process.env.BIND_HOST = '127.0.0.1';
}
// Next's standalone server reads HOSTNAME for its bind address.
process.env.HOSTNAME = process.env.BIND_HOST;

console.log(`[server] Starting on ${process.env.BIND_HOST}:${process.env.PORT}`);

// Ensure the current working directory is the root of the project
process.chdir(__dirname);

// Load .env / .env.local without overwriting panel / CLI environment variables.
// Next.js standalone server does not auto-load .env.local on boot.
function loadLocalEnvFiles() {
  const candidates = ['.env', '.env.local'];
  for (const filename of candidates) {
    const filePath = path.join(__dirname, filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || key in process.env) continue;
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        process.env[key] = val;
      }
    } catch (err) {
      console.warn(`[server] Could not load ${filename}:`, err.message);
    }
  }
}

loadLocalEnvFiles();

// ─── Static file directories ───
// We look in multiple possible locations to be absolutely sure we find them
const STATIC_PATHS = [
  path.join(__dirname, '.next', 'static'),
  path.join(__dirname, '.next', 'standalone', '.next', 'static'),
];

const PUBLIC_PATHS = [
  path.join(__dirname, 'public'),
  path.join(__dirname, '.next', 'standalone', 'public'),
];

const MIME_TYPES = {
  '.js':          'application/javascript; charset=utf-8',
  '.mjs':         'application/javascript; charset=utf-8',
  '.css':         'text/css; charset=utf-8',
  '.html':        'text/html; charset=utf-8',
  '.json':        'application/json; charset=utf-8',
  '.jsonld':      'application/ld+json; charset=utf-8',
  '.png':         'image/png',
  '.jpg':         'image/jpeg',
  '.jpeg':        'image/jpeg',
  '.gif':         'image/gif',
  '.svg':         'image/svg+xml',
  '.ico':         'image/x-icon',
  '.webp':        'image/webp',
  '.avif':        'image/avif',
  '.woff':        'font/woff',
  '.woff2':       'font/woff2',
  '.ttf':         'font/ttf',
  '.eot':         'application/vnd.ms-fontobject',
  '.txt':         'text/plain; charset=utf-8',
  '.md':          'text/markdown; charset=utf-8',
  '.yaml':        'application/yaml; charset=utf-8',
  '.yml':         'application/yaml; charset=utf-8',
  '.xml':         'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function serveFile(filePath, res, isImmutable) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;

    const ext = path.extname(filePath).toLowerCase();
    const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
    const etag = '"' + stat.size + '-' + stat.mtimeMs + '"';

    const headers = {
      'Content-Type': mimeType,
      'Content-Length': stat.size,
      'Cache-Control': isImmutable
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=86400',
      'Vary': 'Accept-Encoding',
      'ETag': etag,
      // Static files bypass next.config headers() — set security headers here.
      'X-Content-Type-Options': 'nosniff',
    };
    // SVG can execute script if opened directly — lock it down.
    if (ext === '.svg') {
      headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }

    res.writeHead(200, headers);
    // pipeline destroys both sides on error/abort — a read error (e.g. the file
    // being rotated between stat and stream) must never crash the process, and
    // a client abort must release the file handle.
    pipeline(fs.createReadStream(filePath), res, () => {});
    return true;
  } catch {
    // File doesn't exist or is unreadable
    return false;
  }
}

function serveFileWithCache(req, filePath, res, isImmutable) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;

    const etag = '"' + stat.size + '-' + stat.mtimeMs + '"';
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { 'ETag': etag, 'X-Content-Type-Options': 'nosniff' });
      res.end();
      return true;
    }
    return serveFile(filePath, res, isImmutable);
  } catch {
    return false;
  }
}

function isWithinBase(resolved, base) {
  return resolved === base || resolved.startsWith(base + path.sep);
}

function findExistingPublicFile(relPath) {
  for (const base of PUBLIC_PATHS) {
    const resolved = path.resolve(base, '.' + relPath);
    if (!isWithinBase(resolved, base)) continue;
    try {
      if (fs.statSync(resolved).isFile()) return resolved;
    } catch {}
  }
  return null;
}

function rewriteLegacyImageParam(req, urlObj) {
  if (!urlObj || urlObj.pathname !== '/_next/image') return;
  const imgUrl = urlObj.searchParams.get('url');
  if (!imgUrl || !/^\/images\/(?:blog|tools)\/[a-zA-Z0-9_-]+\.(?:png|jpe?g)$/i.test(imgUrl)) {
    return;
  }
  if (findExistingPublicFile(imgUrl)) return;
  const webpPath = imgUrl.replace(/\.(?:png|jpe?g)$/i, '.webp');
  if (!findExistingPublicFile(webpPath)) return;
  urlObj.searchParams.set('url', webpPath);
  req.url = `${urlObj.pathname}${urlObj.search}`;
}

function handleStaticRequest(req, res, nextHandler) {
  let pathname = '/';
  let urlObj = null;
  try {
    urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    pathname = decodeURIComponent(urlObj.pathname);
  } catch {
    pathname = (req.url || '/').split('?')[0];
  }

  // ── Serve /_next/static/* ──
  if (pathname.startsWith('/_next/static/')) {
    const relative = pathname.slice('/_next/static/'.length);
    let served = false;
    for (const base of STATIC_PATHS) {
      const resolved = path.resolve(base, relative);
      // SECURITY: Prevent path traversal — resolved path must stay within base
      if (!isWithinBase(resolved, base)) continue;
      if (serveFileWithCache(req, resolved, res, true)) {
        served = true;
        break;
      }
    }
    if (!served) {
      // Explicit 404 for missing static chunks instead of falling through to Next.js handler.
      // If Next.js handles it, it returns an HTML 404 which causes strict MIME checking errors in the browser,
      // preventing the Next.js client router from recovering gracefully.
      // text/plain keeps the type honest for non-JS requests (favicon/images too).
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end();
    }
    return;
  }

  // ── Serve public files ──
  if (!pathname.startsWith('/_next/') && !pathname.startsWith('/api/')) {
    const cleanPath = pathname === '/' ? null : pathname;
    if (cleanPath) {
      const existingFile = findExistingPublicFile(cleanPath);
      if (existingFile && serveFileWithCache(req, existingFile, res, false)) return;
    }
  }

  rewriteLegacyImageParam(req, urlObj);

  // ── Fall through to Next.js ──
  nextHandler(req, res);
}

// Intercept server creation
const _createServer = http.createServer.bind(http);
http.createServer = function (opts, handler) {
  const h = typeof opts === 'function' ? opts : handler;
  const o = typeof opts === 'function' ? {} : opts;

  return _createServer(o, (req, res) => {
    // Ensure negotiable HTML pages preserve standalone `Accept` in Vary alongside
    // Next's internal `Vary: rsc, ..., Accept-Encoding` so CDNs separate HTML vs Markdown.
    const reqPath = (req.url || '/').split('?')[0];
    const isNegotiablePage =
      !reqPath.startsWith('/_next/') &&
      !reqPath.startsWith('/api/') &&
      !/\.(?:svg|png|jpe?g|webp|avif|ico|woff2?|css|js|xml|txt|json|yaml|yml|md|webmanifest)$/i.test(reqPath);
    if (isNegotiablePage) {
      const hasAcceptToken = (val) =>
        /(?:^|,\s*)accept(?:\s*,|$)/i.test(Array.isArray(val) ? val.join(', ') : String(val || ''));
      const withAcceptToken = (val) => {
        const s = Array.isArray(val) ? val.join(', ') : String(val || '');
        return hasAcceptToken(s) ? val : (s ? `${s}, Accept` : 'Accept');
      };
      const origSetHeader = res.setHeader.bind(res);
      res.setHeader = function (name, value) {
        if (String(name).toLowerCase() === 'vary') {
          return origSetHeader(name, withAcceptToken(value));
        }
        return origSetHeader(name, value);
      };
    }

    // Trust client-IP headers from local loopback or private container/reverse-proxy
    // networks (Hostinger/LiteSpeed/CloudLinux/Docker RFC1918 & IPv6 local hops).
    // Direct public internet connections cannot use these private source addresses.
    const peer = req.socket.remoteAddress || '';
    const isLocalProxy =
      !peer ||
      peer === '127.0.0.1' ||
      peer === '::1' ||
      peer.startsWith('127.') ||
      peer.startsWith('10.') ||
      peer.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(peer) ||
      peer.startsWith('::ffff:127.') ||
      peer.startsWith('::ffff:10.') ||
      peer.startsWith('::ffff:192.168.') ||
      /^::ffff:172\.(1[6-9]|2\d|3[0-1])\./.test(peer) ||
      peer.startsWith('fc') ||
      peer.startsWith('fd') ||
      peer.startsWith('fe80:');
    if (!isLocalProxy) {
      delete req.headers['x-real-ip'];
      delete req.headers['cf-connecting-ip'];
      delete req.headers['x-forwarded-for'];
    }
    handleStaticRequest(req, res, h);
  });
};

// Start Next.js
try {
  require('./.next/standalone/server.js');
} catch (e) {
  console.error('[server] Failed to load standalone server:', e.message);
  console.log('[server] Attempting fallback to build directory...');
  // If standalone is missing, this is likely local dev or a broken build
  process.exit(1);
}

// Keep-alive ping — use localhost to avoid unnecessary external DNS resolution
const KEEP_ALIVE_URL = `http://localhost:${process.env.PORT}/api/health`;
setInterval(() => {
  try {
    http.get(KEEP_ALIVE_URL, (r) => r.resume()).on('error', () => {});
  } catch {}
}, 5 * 60 * 1000);

// ─── Optional: IndexNow only after successful health (host deploy) ───
// Enable on Hostinger with AUTO_INDEXNOW=1 in environment.
// Uses a lock file so restarts within INDEXNOW_MIN_HOURS do not re-submit.
function maybeRunIndexNowOnBoot() {
  if (process.env.AUTO_INDEXNOW !== '1' && process.env.AUTO_INDEXNOW !== 'true') {
    return;
  }

  const minHours = Number(process.env.INDEXNOW_MIN_HOURS || 20);
  const lockPath = path.join(__dirname, '.indexnow-last-run');
  const fullSitemap =
    process.env.AUTO_INDEXNOW_FULL === '1' ||
    process.env.AUTO_INDEXNOW_FULL === 'true';

  try {
    if (fs.existsSync(lockPath)) {
      const last = Number(fs.readFileSync(lockPath, 'utf8').trim());
      if (last && Date.now() - last < minHours * 60 * 60 * 1000) {
        console.log(
          `[server] AUTO_INDEXNOW skipped (last run < ${minHours}h ago)`,
        );
        return;
      }
    }
  } catch {
    // ignore lock read errors
  }

  const maxAttempts = Number(process.env.INDEXNOW_BOOT_RETRIES || 12);
  const delayMs = Number(process.env.INDEXNOW_BOOT_DELAY_MS || 5000);
  let attempt = 0;

  const tryHealthThenIndex = () => {
    attempt += 1;
    http
      .get(KEEP_ALIVE_URL, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          console.log(
            `[server] Health OK — running post-deploy IndexNow (attempt ${attempt})`,
          );
          const { spawn } = require('child_process');
          const script = path.join(__dirname, 'scripts', 'post-deploy.mjs');
          const args = fullSitemap
            ? [script, '--full', '--skip-check']
            : [script, '--skip-check'];
          const child = spawn(process.execPath, args, {
            cwd: __dirname,
            env: process.env,
            stdio: 'inherit',
            detached: true,
          });
          child.unref();
          try {
            fs.writeFileSync(lockPath, String(Date.now()), 'utf8');
          } catch (e) {
            console.warn('[server] Could not write IndexNow lock:', e.message);
          }
          return;
        }
        scheduleRetry();
      })
      .on('error', scheduleRetry);
  };

  const scheduleRetry = () => {
    if (attempt >= maxAttempts) {
      console.warn(
        `[server] AUTO_INDEXNOW aborted: health never OK after ${maxAttempts} tries`,
      );
      return;
    }
    setTimeout(tryHealthThenIndex, delayMs);
  };

  // First attempt after short settle so standalone can finish boot
  setTimeout(tryHealthThenIndex, delayMs);
}

maybeRunIndexNowOnBoot();
