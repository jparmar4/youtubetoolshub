import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { tools } from "@/config/tools";
import { countryCPMData } from "@/lib/cpm-data";

export const dynamic = "force-static";
export const revalidate = 86400;

export async function GET() {
  const baseUrl = siteConfig.url;

  const spec = {
    openapi: "3.0.3",
    info: {
      title: "YouTube Tools Hub Public API",
      version: "2.4.0",
      description: `Machine-readable REST, Markdown, and Model Context Protocol (MCP) endpoints for YouTube Tools Hub (${tools.length} free browser tools and ${countryCPMData.length}-country CPM/RPM benchmarks; no signup required for core public endpoints).`,
      contact: {
        name: "YouTube Tools Hub Support",
        email: siteConfig.contact.email,
        url: `${baseUrl}/contact`,
      },
      license: {
        name: "Proprietary",
        url: `${baseUrl}/terms-of-use`,
      },
    },
    servers: [
      {
        url: baseUrl,
        description: "Production server",
      },
    ],
    externalDocs: {
      description: "Developer & AI Documentation",
      url: `${baseUrl}/api-docs`,
    },
    paths: {
      "/api/ai-context": {
        get: {
          operationId: "getAiContext",
          summary: "Get structured AI context and CPM dataset",
          responses: {
            "200": {
              description: "Structured JSON knowledge graph and benchmarks",
            },
          },
        },
      },
      "/api/tools": {
        get: {
          operationId: "listTools",
          summary: `List all ${tools.length} creator tools`,
          responses: {
            "200": {
              description: "Tool categories and metadata array",
            },
          },
        },
      },
      "/api/tools/{slug}": {
        get: {
          operationId: "getToolBySlug",
          summary: "Get metadata, guide steps, and FAQs for a tool",
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              schema: { type: "string", example: "youtube-earnings-calculator" },
            },
          ],
          responses: {
            "200": { description: "Detailed tool record" },
            "404": { description: "Tool not found" },
          },
        },
      },
      "/api/faqs": {
        get: {
          operationId: "getFaqs",
          summary: "Get general and per-tool FAQs",
          responses: {
            "200": { description: "Structured FAQ dataset" },
          },
        },
      },
      "/api/markdown": {
        get: {
          operationId: "getMarkdownPage",
          summary: "Fetch token-efficient Markdown representation of any public page",
          parameters: [
            {
              name: "path",
              in: "query",
              required: false,
              schema: {
                type: "string",
                default: "/",
                example: "/tools/youtube-earnings-calculator",
              },
            },
          ],
          responses: {
            "200": {
              description: "Markdown document (text/markdown)",
            },
            "404": {
              description: "Unknown path",
            },
          },
        },
      },
      "/api/mcp": {
        post: {
          operationId: "callMcpServer",
          summary: "Model Context Protocol (MCP) JSON-RPC 2.0 endpoint",
          description:
            "Supports initialize, tools/list, tools/call, resources/list, resources/read, prompts/list, and prompts/get.",
          responses: {
            "200": { description: "JSON-RPC 2.0 response" },
            "400": { description: "Malformed JSON-RPC request" },
          },
        },
      },
      "/api/extract-tags": {
        get: {
          operationId: "extractTagsByQuery",
          summary: "Extract public YouTube video tags by videoId or videoUrl",
          parameters: [
            {
              name: "videoId",
              in: "query",
              required: false,
              schema: { type: "string", example: "dQw4w9WgXcQ" },
            },
            {
              name: "videoUrl",
              in: "query",
              required: false,
              schema: { type: "string", format: "uri" },
            },
          ],
          responses: {
            "200": { description: "Extracted video tags and metadata" },
            "400": { description: "Invalid video ID or URL" },
          },
        },
        post: {
          operationId: "extractTags",
          summary: "Extract public YouTube video tags via JSON body",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    videoId: { type: "string" },
                    videoUrl: { type: "string", format: "uri" },
                    url: { type: "string", format: "uri" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Extracted video tags and metadata" },
            "400": { description: "Invalid request body" },
          },
        },
      },
      "/api/channel-id": {
        get: {
          operationId: "getChannelId",
          summary: "Resolve a YouTube channel handle, URL, or query to UC... channel ID",
          parameters: [
            {
              name: "query",
              in: "query",
              required: false,
              schema: { type: "string", example: "@YouTubeCreators" },
            },
            {
              name: "url",
              in: "query",
              required: false,
              schema: { type: "string", format: "uri" },
            },
          ],
          responses: {
            "200": { description: "Channel ID and public stats" },
            "400": { description: "Missing or invalid channel query" },
          },
        },
      },
      "/api/trending": {
        get: {
          operationId: "getTrendingTopics",
          summary: "Get trending YouTube videos by region and category",
          parameters: [
            {
              name: "region",
              in: "query",
              required: false,
              schema: { type: "string", default: "US" },
            },
            {
              name: "category",
              in: "query",
              required: false,
              schema: { type: "string", example: "20" },
            },
          ],
          responses: {
            "200": { description: "Trending topics list" },
          },
        },
      },
    },
  };

  return NextResponse.json(spec, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control":
        "public, max-age=3600, s-maxage=7200, stale-while-revalidate=43200",
      "X-Robots-Tag": "noindex, follow",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
    },
  });
}
