import { NextResponse } from "next/server";

// AI-assisted challenge generation is disabled until DuskVorn runs its own
// model. Manual challenge creation remains available and unchanged.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    { error: "Automatic challenge generation is temporarily unavailable. You can still create challenges manually." },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}
