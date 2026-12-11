import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";

function notFoundJson() {
  return NextResponse.json(
    {
      error: "Not found",
      code: "NOT_FOUND",
      status: 404,
      message: "The requested API endpoint does not exist.",
      docs: `${siteConfig.url}/api-docs`,
      openapi: `${siteConfig.url}/openapi.json`,
    },
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}

export async function GET() {
  return notFoundJson();
}

export async function POST() {
  return notFoundJson();
}

export async function PUT() {
  return notFoundJson();
}

export async function PATCH() {
  return notFoundJson();
}

export async function DELETE() {
  return notFoundJson();
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
    },
  });
}
