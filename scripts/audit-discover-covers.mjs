#!/usr/bin/env node

/**
 * audit-discover-covers.mjs
 *
 * Read-only Google Discover readiness audit across all blog post coverImage
 * fields in src/config/blog/data/posts-*.ts against public/images/blog/.
 *
 * Flags any post whose coverImage:
 *   1. Is missing or points to a non-existent file under public/
 *   2. Is narrower than 1200px (Google Discover large-image minimum)
 *   3. Is not landscape with aspect ratio >= 1.5 (width / height < 1.5)
 *   4. Has a container format mismatch (e.g. JPEG bytes saved with .webp extension)
 *
 * Usage:
 *   node scripts/audit-discover-covers.mjs
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const postsDir = join(root, "src", "config", "blog", "data");
const dataFiles = readdirSync(postsDir)
  .filter((file) => /^posts-\d+\.ts$/.test(file))
  .sort();

const MIN_WIDTH = 1200;
const MIN_ASPECT_RATIO = 1.5;

const scannedPosts = [];
for (const file of dataFiles) {
  const source = readFileSync(join(postsDir, file), "utf8");
  const blocks = source.split(/(?=\r?\n\s{2,4}slug:\s*["'])/);
  for (const block of blocks) {
    const slugMatch = block.match(/^\s*slug:\s*["']([^"']+)["']/m);
    if (!slugMatch) continue;
    const coverMatch = block.match(/^\s*coverImage:\s*["']([^"']+)["']/m);
    scannedPosts.push({
      file,
      slug: slugMatch[1],
      coverImage: coverMatch ? coverMatch[1] : null,
    });
  }
}

const imageCache = new Map();
async function inspectImage(coverPath) {
  if (imageCache.has(coverPath)) return imageCache.get(coverPath);

  const relPath = coverPath.replace(/^\//, "");
  const absPath = join(root, "public", relPath);
  if (!existsSync(absPath)) {
    const res = { exists: false };
    imageCache.set(coverPath, res);
    return res;
  }

  const bytes = readFileSync(absPath);
  const meta = await sharp(bytes).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const aspectRatio = height > 0 ? width / height : 0;
  const ext = coverPath.split(".").pop()?.toLowerCase() ?? "";
  const formatMismatch =
    (ext === "webp" && meta.format !== "webp") ||
    (ext === "png" && meta.format !== "png") ||
    ((ext === "jpg" || ext === "jpeg") && meta.format !== "jpeg");

  const res = {
    exists: true,
    width,
    height,
    aspectRatio,
    format: meta.format ?? "unknown",
    formatMismatch,
  };
  imageCache.set(coverPath, res);
  return res;
}

const failures = [];
let compliantCount = 0;

for (const post of scannedPosts) {
  if (!post.coverImage) {
    failures.push({
      file: post.file,
      slug: post.slug,
      coverImage: "(missing)",
      width: 0,
      height: 0,
      aspectRatio: "0.00",
      reason: "MISSING_FIELD",
    });
    continue;
  }

  const info = await inspectImage(post.coverImage);
  if (!info.exists) {
    failures.push({
      file: post.file,
      slug: post.slug,
      coverImage: post.coverImage,
      width: 0,
      height: 0,
      aspectRatio: "0.00",
      reason: "FILE_NOT_FOUND",
    });
    continue;
  }

  const reasons = [];
  if (info.width < MIN_WIDTH) reasons.push(`NARROW (<${MIN_WIDTH}px)`);
  if (info.aspectRatio < MIN_ASPECT_RATIO)
    reasons.push(`ASPECT (<${MIN_ASPECT_RATIO})`);
  if (info.formatMismatch) reasons.push(`MIME_MISMATCH (${info.format})`);

  if (reasons.length > 0) {
    failures.push({
      file: post.file,
      slug: post.slug,
      coverImage: post.coverImage,
      width: info.width,
      height: info.height,
      aspectRatio: info.aspectRatio.toFixed(2),
      reason: reasons.join(", "),
    });
  } else {
    compliantCount++;
  }
}

console.log(
  `[audit-discover-covers] Scanned ${scannedPosts.length} blog post entries (${imageCache.size} distinct files) across ${dataFiles.length} posts-*.ts modules.`,
);
console.log(
  `[audit-discover-covers] Compliant (>=${MIN_WIDTH}px wide, aspect ratio >=${MIN_ASPECT_RATIO}): ${compliantCount}/${scannedPosts.length}`,
);

if (failures.length > 0) {
  console.warn(
    `\n[audit-discover-covers] Non-compliant posts (${failures.length}) — eligible for /api/discover-image 1280x720 fallback:`,
  );
  console.table(failures);
  process.exitCode = 1;
} else {
  console.log(
    "✓ All scanned blog cover images satisfy Google Discover (>=1200px wide & >=1.5 landscape aspect ratio).",
  );
}
