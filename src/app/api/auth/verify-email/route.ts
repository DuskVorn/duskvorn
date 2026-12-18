import { NextRequest, NextResponse } from "next/server";

// Keep previously issued email-change links compatible, but never consume
// a one-time token on GET. The landing page requires an explicit user action.
export async function GET(req: NextRequest) {
  const destination = new URL("/verify-email", process.env.NEXTAUTH_URL || "https://duskvorn.com");
  const token = req.nextUrl.searchParams.get("token");
  if (token) destination.searchParams.set("token", token);
  return NextResponse.redirect(destination);
}
