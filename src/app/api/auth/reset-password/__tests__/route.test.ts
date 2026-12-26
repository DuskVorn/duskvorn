import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  hash: vi.fn(),
  rateLimit: vi.fn(),
  invalidateUserAuthState: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: { user: { findFirst: mocks.findFirst, updateMany: mocks.updateMany } },
}));
vi.mock("bcryptjs", () => ({ default: { hash: mocks.hash } }));
vi.mock("@/lib/tokens", () => ({ hashToken: vi.fn(() => "hashed-reset-token") }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/auth-state", () => ({
  invalidateUserAuthState: mocks.invalidateUserAuthState,
}));

import { POST } from "../route";

function request(body: unknown) {
  return new NextRequest("https://duskvorn.com/api/auth/reset-password", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBody = {
  token: "a".repeat(64),
  password: "a-stronger-password",
};

describe("POST /api/auth/reset-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rateLimit.mockResolvedValue({ success: true });
    mocks.findFirst.mockResolvedValue({ id: "user-1" });
    mocks.hash.mockResolvedValue("bcrypt-hash");
    mocks.updateMany.mockResolvedValue({ count: 1 });
  });

  it("consumes the matching, unexpired token in one conditional write", async () => {
    const response = await POST(request(validBody));

    expect(response.status).toBe(200);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: {
        resetToken: "hashed-reset-token",
        resetTokenExpiry: { gt: expect.any(Date) },
      },
      select: { id: true },
    });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: "user-1",
        resetToken: "hashed-reset-token",
        resetTokenExpiry: { gt: expect.any(Date) },
      },
      data: {
        password: "bcrypt-hash",
        resetToken: null,
        resetTokenExpiry: null,
        credentialsVersion: { increment: 1 },
      },
    });
    expect(mocks.invalidateUserAuthState).toHaveBeenCalledWith("user-1");
  });

  it("rejects a concurrent replay when another request already consumed the token", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    const response = await POST(request(validBody));

    expect(response.status).toBe(400);
    expect(mocks.invalidateUserAuthState).not.toHaveBeenCalled();
  });

  it("rejects malformed token formats before querying the database", async () => {
    const response = await POST(request({ ...validBody, token: "not-a-reset-token" }));

    expect(response.status).toBe(400);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a non-object JSON body without a server error", async () => {
    const response = await POST(request(null));

    expect(response.status).toBe(400);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("does not change a password when the reset token is absent or expired", async () => {
    mocks.findFirst.mockResolvedValue(null);

    const response = await POST(request(validBody));

    expect(response.status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
    expect(mocks.invalidateUserAuthState).not.toHaveBeenCalled();
  });
});
