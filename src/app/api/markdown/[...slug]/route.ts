import { NextRequest } from "next/server";
import { GET as getMarkdown } from "../route";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await context.params;
  const targetPath = "/" + (slug || []).join("/");
  const headers = new Headers(request.headers);
  headers.set("x-markdown-path", targetPath);

  const url = new URL(request.url);
  url.pathname = "/api/markdown";
  url.searchParams.set("path", targetPath);

  const forwarded = new NextRequest(url, { headers });
  return getMarkdown(forwarded);
}
