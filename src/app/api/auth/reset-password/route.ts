import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { hashToken } from "@/lib/tokens";
import { rateLimit } from "@/lib/rate-limit";
import { invalidateUserAuthState } from "@/lib/auth-state";

function invalidResetLink() {
  return NextResponse.json({ error: "Invalid or expired reset link" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const limit = await rateLimit(req, { limit: 10, window: 600, type: "auth-reset-password" });
  if (!limit.success) return limit.response;

  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { token, password } = body as Record<string, unknown>;
    // Reset links are generated from 32 random bytes encoded as 64 hex chars.
    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof password !== "string" ||
      password.length < 6
    ) {
      return NextResponse.json(
        { error: "Invalid request. Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const hashedToken = hashToken(token);
    const user = await prisma.user.findFirst({
      where: {
        resetToken: hashedToken,
        resetTokenExpiry: { gt: new Date() },
      },
      select: { id: true },
    });

    if (!user) return invalidResetLink();

    const hashedPassword = await bcrypt.hash(password, 10);

    // Consume the token with a conditional database write. Two requests
    // racing with the same token may both read it above, but only one can
    // match this still-present token and clear it.
    const consumed = await prisma.user.updateMany({
      where: {
        id: user.id,
        resetToken: hashedToken,
        resetTokenExpiry: { gt: new Date() },
      },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
        credentialsVersion: { increment: 1 },
      },
    });

    if (consumed.count !== 1) return invalidResetLink();

    invalidateUserAuthState(user.id);
    return NextResponse.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
