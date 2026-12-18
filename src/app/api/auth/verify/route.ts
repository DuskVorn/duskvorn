import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { consumeVerificationToken } from "@/lib/verify-email";

// GET requests are deliberately non-mutating. Mail-security scanners and
// preview services routinely open links before the recipient does.
export async function GET() {
  return NextResponse.json({ confirmationRequired: true });
}

export async function POST(req: NextRequest) {
  const limit = await rateLimit(req, { limit: 20, window: 600, type: "auth-verify" });
  if (!limit.success) return limit.response;

  try {
    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token : null;
    const result = await consumeVerificationToken(token);

    if (!result.ok) {
      const message = result.error === "missing_token" ? "Missing token" : "Invalid or expired token";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Verification error:", error);
    return NextResponse.json({ error: "Failed to verify email" }, { status: 500 });
  }
}
