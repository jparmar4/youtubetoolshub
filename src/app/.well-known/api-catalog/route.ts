import { siteConfig } from "@/config/site";

/**
 * RFC 9727 API Catalog (`/.well-known/api-catalog`) formatted as an RFC 9264
 * Linkset (`application/linkset+json`) for automated API and AI-agent discovery.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9727
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const baseUrl = siteConfig.url;

  const catalog = {
    linkset: [
      {
        anchor: `${baseUrl}/api`,
        "service-desc": [
          {
            href: `${baseUrl}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${baseUrl}/api-docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${baseUrl}/api/health`,
            type: "application/json",
          },
        ],
        describedby: [
          {
            href: `${baseUrl}/api/ai-context`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${baseUrl}/api/tools`,
        "service-desc": [
          {
            href: `${baseUrl}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${baseUrl}/api-docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${baseUrl}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${baseUrl}/api/markdown`,
        "service-desc": [
          {
            href: `${baseUrl}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${baseUrl}/api-docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${baseUrl}/api/health`,
            type: "application/json",
          },
        ],
      },
      {
        anchor: `${baseUrl}/api/mcp`,
        "service-desc": [
          {
            href: `${baseUrl}/.well-known/mcp/server-card.json`,
            type: "application/json",
          },
        ],
        "service-doc": [
          {
            href: `${baseUrl}/api-docs`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${baseUrl}/api/health`,
            type: "application/json",
          },
        ],
      },
    ],
  };

  return new Response(JSON.stringify(catalog, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/linkset+json",
      "Cache-Control":
        "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
