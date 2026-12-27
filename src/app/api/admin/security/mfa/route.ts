import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { requireAuthenticatedUser, getUserAuthState, isAdminState } from "@/lib/auth-guards";
import { rateLimit } from "@/lib/rate-limit";
import { logAdminAction } from "@/lib/audit-log";
import { buildTotpProvisioningUri } from "@/lib/admin-mfa-totp";
import {
  ADMIN_STEP_UP_COOKIE,
  ADMIN_STEP_UP_MAX_AGE,
  createAdminMfaSecret,
  createAdminStepUpToken,
  decryptAdminMfaSecret,
  encryptAdminMfaSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  matchTotpStep,
  verifyAdminStepUpToken,
} from "@/lib/admin-mfa";

function forbidden() {
  return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
}

async function getAdmin() {
  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return { response: auth.response } as const;
  const state = await getUserAuthState(auth.userId, { fresh: true });
  if (!state.exists || state.banned || !isAdminState(state)) return { response: forbidden() } as const;
  return { userId: auth.userId, session: auth.session } as const;
}

function setStepUpCookie(response: NextResponse, userId: string) {
  response.cookies.set(ADMIN_STEP_UP_COOKIE, createAdminStepUpToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_STEP_UP_MAX_AGE,
  });
}

async function verifyAndConsume(adminMfaId: string, encryptedSecret: string, code: string): Promise<boolean> {
  const secret = decryptAdminMfaSecret(encryptedSecret);
  const step = matchTotpStep(secret, code);
  if (step !== null) {
    const consumed = await prisma.adminMfa.updateMany({
      where: {
        id: adminMfaId,
        OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: BigInt(step) } }],
      },
      data: { lastUsedStep: BigInt(step) },
    });
    return consumed.count === 1;
  }

  const normalized = code.trim().toUpperCase();
  if (!/^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(normalized)) return false;
  const consumed = await prisma.adminMfaRecoveryCode.updateMany({
    where: { adminMfaId, codeHash: hashRecoveryCode(normalized), usedAt: null },
    data: { usedAt: new Date() },
  });
  return consumed.count === 1;
}

export async function GET() {
  const admin = await getAdmin();
  if ("response" in admin) return admin.response;
  const record = await prisma.adminMfa.findUnique({
    where: { userId: admin.userId },
    select: { id: true, enabledAt: true, pendingSecret: true },
  });
  const jar = await cookies();
  return NextResponse.json({
    enabled: !!record?.enabledAt,
    enrollmentPending: !!record?.pendingSecret,
    recoveryCodesRemaining: record ? await prisma.adminMfaRecoveryCode.count({ where: { adminMfaId: record.id, usedAt: null } }) : 0,
    stepUpRequired: !!record?.enabledAt && !verifyAdminStepUpToken(jar.get(ADMIN_STEP_UP_COOKIE)?.value, admin.userId),
  });
}

export async function POST(req: NextRequest) {
  const admin = await getAdmin();
  if ("response" in admin) return admin.response;

  const limit = await rateLimit(req, { limit: 8, window: 600, type: "admin-mfa" });
  if (!limit.success) return limit.response;

  let body: { action?: unknown; code?: unknown };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || typeof body.action !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const existing = await prisma.adminMfa.findUnique({ where: { userId: admin.userId } });

  if (body.action === "begin") {
    if (existing?.enabledAt) return NextResponse.json({ error: "MFA is already enabled" }, { status: 409 });
    const secret = createAdminMfaSecret();
    const encrypted = encryptAdminMfaSecret(secret);
    await prisma.adminMfa.upsert({
      where: { userId: admin.userId },
      create: { userId: admin.userId, pendingSecret: encrypted },
      update: { pendingSecret: encrypted },
    });
    return NextResponse.json({
      provisioningUri: buildTotpProvisioningUri(secret, admin.session.user.email ?? admin.userId),
      message: "Scan this URI in an authenticator app, then confirm with its current six-digit code. The URI is shown only once.",
    });
  }

  if (body.action === "confirm") {
    if (existing?.enabledAt || !existing?.pendingSecret || typeof body.code !== "string") {
      return NextResponse.json({ error: "No pending enrollment or invalid request" }, { status: 400 });
    }
    const step = matchTotpStep(decryptAdminMfaSecret(existing.pendingSecret), body.code);
    if (step === null) return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });

    const codes = generateRecoveryCodes();
    await prisma.$transaction(async (tx) => {
      const activated = await tx.adminMfa.updateMany({
        where: { id: existing.id, enabledAt: null, pendingSecret: existing.pendingSecret },
        data: { encryptedSecret: existing.pendingSecret, pendingSecret: null, enabledAt: new Date(), lastUsedStep: BigInt(step) },
      });
      if (activated.count !== 1) throw new Error("MFA enrollment changed concurrently");
      await tx.adminMfaRecoveryCode.deleteMany({ where: { adminMfaId: existing.id } });
      await tx.adminMfaRecoveryCode.createMany({
        data: codes.map((code) => ({ adminMfaId: existing.id, codeHash: hashRecoveryCode(code) })),
      });
    });
    await logAdminAction({ actor: admin.session, action: "ADMIN_MFA_ENABLED", targetType: "User", targetId: admin.userId });
    const response = NextResponse.json({ enabled: true, recoveryCodes: codes, warning: "Save these recovery codes now. They are shown only once." });
    setStepUpCookie(response, admin.userId);
    return response;
  }

  if (body.action === "verify") {
    if (!existing?.enabledAt || !existing.encryptedSecret || typeof body.code !== "string") {
      return NextResponse.json({ error: "MFA is not enabled or code is missing" }, { status: 400 });
    }
    const ok = await verifyAndConsume(existing.id, existing.encryptedSecret, body.code);
    if (!ok) return NextResponse.json({ error: "Invalid or already-used code" }, { status: 401 });
    const response = NextResponse.json({ verified: true, expiresInSeconds: ADMIN_STEP_UP_MAX_AGE });
    setStepUpCookie(response, admin.userId);
    return response;
  }

  if (body.action === "disable") {
    if (!existing?.enabledAt || !existing.encryptedSecret || typeof body.code !== "string") {
      return NextResponse.json({ error: "MFA is not enabled or code is missing" }, { status: 400 });
    }
    const ok = await verifyAndConsume(existing.id, existing.encryptedSecret, body.code);
    if (!ok) return NextResponse.json({ error: "Invalid or already-used code" }, { status: 401 });
    await prisma.adminMfa.delete({ where: { id: existing.id } });
    await logAdminAction({ actor: admin.session, action: "ADMIN_MFA_DISABLED", targetType: "User", targetId: admin.userId });
    const response = NextResponse.json({ enabled: false });
    response.cookies.set(ADMIN_STEP_UP_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
    return response;
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
