import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { siteConfig } from "@/config/site";

/**
 * Agent Skills Discovery Index v0.2.0 (`/.well-known/agent-skills/index.json`).
 * Computes the SHA-256 digest of `public/SKILL.md` at build time so the
 * integrity hash always matches the exact bytes served on the host platform.
 *
 * @see https://schemas.agentskills.io/discovery/0.2.0/schema.json
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const baseUrl = siteConfig.url;
  const skillPath = path.join(process.cwd(), "public", "SKILL.md");
  const skillBytes = fs.readFileSync(skillPath);
  const sha256 = createHash("sha256").update(skillBytes).digest("hex");

  const index = {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    version: "0.2.0",
    skills: [
      {
        name: "youtube-tools-hub",
        type: "skill-md",
        description:
          "Fetch free YouTube creator tools metadata, 52-country CPM/RPM earnings estimates, US state creator tax estimates, and clean Markdown documentation from YouTube Tools Hub without authentication or browser extensions.",
        url: `${baseUrl}/SKILL.md`,
        digest: `sha256:${sha256}`,
      },
    ],
  };

  return new Response(JSON.stringify(index, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control":
        "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
