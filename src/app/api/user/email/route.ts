import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { sendVerificationEmail } from "@/lib/email";
import { hashToken } from "@/lib/tokens";

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { currentPassword, newEmail: rawNewEmail } = await req.json();
  if (!currentPassword || !rawNewEmail) {
    return NextResponse.json({ error: "All fields are required" }, { status: 400 });
  }

  const newEmail = String(rawNewEmail).trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(newEmail)) {
    return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email: newEmail } });
  if (existingUser) {
    return NextResponse.json({ error: "Email already in use" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { password: true },
  });
  if (!user || !user.password) {
    return NextResponse.json(
      { error: "This account doesn't have a password set. Please use your sign-in provider to manage your account." },
      { status: 400 }
    );
  }

  const isValid = await bcrypt.compare(currentPassword, user.password);
  if (!isValid) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 400 });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      pendingEmail: newEmail,
      verificationToken: hashToken(token),
      verificationTokenExpiry: expiry,
    },
  });

  // Email changes use the same safe confirmation page as registration.
  // A GET from a mail scanner must never consume this one-time token.
  const baseUrl = (process.env.NEXTAUTH_URL || "https://duskvorn.com").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
  await sendVerificationEmail(newEmail, token, verifyUrl);

  return NextResponse.json({ message: "Verification email sent. Please check your inbox." });
}
