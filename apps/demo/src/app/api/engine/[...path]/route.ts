import { NextRequest, NextResponse } from "next/server";

const MAX_PROXY_BODY_BYTES = 262_144;
const DEFAULT_API_URL = "https://api.loc8d.example/api/v1";

function getApiBaseUrl(): string {
  const raw =
    process.env.BEAVLE_API_URL?.trim() ||
    process.env.HOMES_WAVES_API_URL?.trim() ||
    DEFAULT_API_URL;
  return raw.replace(/\/$/, "");
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  return NextResponse.json({
    ok: true,
    upstream: `${getApiBaseUrl()}/${path.join("/")}`,
    maxProxyBodyBytes: MAX_PROXY_BODY_BYTES,
  });
}
