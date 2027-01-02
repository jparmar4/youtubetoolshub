# YouTube Tools Hub auth.md

This document is the canonical agent registration and access discovery guide for **YouTube Tools Hub** (`https://www.youtubetoolshub.com`).

## Agent Audience

This guide is intended for automated AI agents, Model Context Protocol (MCP) clients, LLM retrieval systems, developer scripts, and search/research crawlers interacting with YouTube Tools Hub's public APIs, structured datasets, and browser-first creator tools.

## Authentication & OAuth Availability

YouTube Tools Hub does **not** operate an OAuth 2.0 Authorization Server for external agents and does **not** publish OAuth Protected Resource Metadata or Authorization Server Metadata for agent token minting. All public APIs, discovery manifests, and MCP tools operate with **anonymous, zero-login access**.

## Supported Access Methods

| Method | Status | Audience | Credentials Required |
| --- | --- | --- | --- |
| **Anonymous (`anonymous`)** | **Supported (Primary)** | AI agents, MCP clients, crawlers, scripts | None — no signup, API key, or bearer token |
| **Optional Pro Developer & MCP API Key** | **Supported (Optional)** | Pro subscribers automating MCP requests | `Authorization: Bearer yth_live_...` or `X-API-Key: yth_live_...` (created in `/dashboard/settings`) |
| **Human Browser Session** | Optional (UI only) | Human creators using `/dashboard`, saved history, or Pro plans | NextAuth browser session cookie via `/sign-in` |
| **Automated Agent Registration (`POST /agent/auth`)** | Not implemented | N/A | Do not probe or call |
| **OAuth 2.0 / ID-JAG / Verified Email Token Exchange** | Not implemented | N/A | Not required for public endpoints |

## Public Endpoints & Provisioning

No registration or credential provisioning request is required to read or invoke YouTube Tools Hub's public machine-readable interfaces:

- **API Catalog (RFC 9727):** `GET https://www.youtubetoolshub.com/.well-known/api-catalog` (`application/linkset+json`)
- **OpenAPI 3.0 Specification:** `GET https://www.youtubetoolshub.com/openapi.json` (`application/json`)
- **MCP Server Card:** `GET https://www.youtubetoolshub.com/.well-known/mcp/server-card.json` (`application/json`)
- **MCP JSON-RPC 2.0 Endpoint:** `POST https://www.youtubetoolshub.com/api/mcp` (`application/json`, CORS `*`, no auth header required)
- **Tools Metadata Read API:** `GET https://www.youtubetoolshub.com/api/tools` and `GET https://www.youtubetoolshub.com/api/tools/{slug}`
- **Structured AI Context & CPM Data:** `GET https://www.youtubetoolshub.com/api/ai-context`
- **FAQs Read API:** `GET https://www.youtubetoolshub.com/api/faqs`
- **Markdown Representation:** `GET https://www.youtubetoolshub.com/api/markdown` (or send `Accept: text/markdown` / append `.md` to public pages)
- **Health / Status Endpoint:** `GET https://www.youtubetoolshub.com/api/health`
- **Human Documentation:** `https://www.youtubetoolshub.com/api-docs`

For human account sign-in (optional Pro features and saved history only), visit:

- **Human Sign-In UI:** `https://www.youtubetoolshub.com/sign-in` (backed by `/api/auth/[...nextauth]` session cookies; not intended for headless agent registration)

For custom commercial integrations, higher rate limits, or dedicated provisioning inquiries, contact:

- **Support / Provisioning Contact:** `support@youtubetoolshub.com` or `https://www.youtubetoolshub.com/contact`

## Credential Use & Rate Limits

- **Public & MCP endpoints:** Send **no** `Authorization` header, bearer token, or API key. Requests are accepted anonymously over HTTPS.
- **Session cookies:** Only human browser sessions signed in through `/sign-in` use `HttpOnly` NextAuth session cookies for account-scoped routes (`/dashboard`, `/history`, `/api/history`, `/api/usage`, `/api/subscription`). Agents must not attempt to reuse or scrape browser cookies.
- **IP Rate Limits:** Public discovery files (`/.well-known/*`, `/llms.txt`, `/auth.md`, `/openapi.json`) and public read APIs remain open for automated clients under standard IP fairness caps (`240` GET/min for read APIs, `30` POST/min for mutations, and stricter caps on interactive AI generation routes). Respect `429 Too Many Requests` and `Retry-After` headers.
- **Content Signals:** `search=yes, ai-input=yes, ai-train=yes` (declared in `/robots.txt`, `/llms.txt`, and `/.well-known/ai.txt`).

## Safe Scanning Note

Do **not** send `POST /agent/auth` requests during automated discovery or security scans. This file and the discovery manifests above are the complete, safe source of truth for agent access.
