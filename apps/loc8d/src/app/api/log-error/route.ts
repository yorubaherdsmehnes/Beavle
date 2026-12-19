import { NextRequest, NextResponse } from "next/server";
import { ERROR_ID_PATTERN } from "@/lib/errors/client";

// Receives error reports from the browser and prints them to the server log (Vercel > Logs), tagged with the same
// Error ID the visitor saw on screen. Always answers 204 so a failing report can never cause another visible error.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 16_384;
const FIELD_LIMITS = { context: 200, name: 100, message: 1_000, code: 100, details: 1_000, hint: 500, stack: 4_000, path: 300 };

function clip(value: unknown, max: number): string | undefined {
  return typeof value === "string" && value ? value.slice(0, max) : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    if (origin && origin !== req.nextUrl.origin) return new NextResponse(null, { status: 204 });

    const raw = await req.text();
    if (raw.length > MAX_BODY) return new NextResponse(null, { status: 204 });

    const body = JSON.parse(raw) as Record<string, unknown>;
    const id = typeof body.id === "string" && ERROR_ID_PATTERN.test(body.id) ? body.id : null;
    if (!id) return new NextResponse(null, { status: 204 });

    const record: Record<string, unknown> = { level: "error", source: "browser", errorId: id };
    for (const [key, max] of Object.entries(FIELD_LIMITS)) record[key] = clip(body[key], max);
    record.userAgent = clip(req.headers.get("user-agent"), 200);

    process.stderr.write(`${JSON.stringify(record)}\n`);
  } catch {
    // Ignore malformed reports.
  }
  return new NextResponse(null, { status: 204 });
}
