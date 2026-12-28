import { NextResponse } from "next/server";

// External AI providers are intentionally disabled until DuskVorn operates
// its own model and inference infrastructure. Do not forward user content
// to third-party model APIs from this endpoint.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    { error: "DuskVorn AI is temporarily unavailable while its private AI infrastructure is being developed." },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}
