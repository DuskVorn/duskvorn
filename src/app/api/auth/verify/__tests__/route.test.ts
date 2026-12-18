import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  consumeVerificationToken: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/verify-email", () => ({
  consumeVerificationToken: mocks.consumeVerificationToken,
}));

import { GET, POST } from "../route";

describe("email verification endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rateLimit.mockResolvedValue({ success: true });
    mocks.consumeVerificationToken.mockResolvedValue({ ok: true, userId: "user-1" });
  });

  it("does not consume a token when a mail scanner or preview requests the link with GET", async () => {
    const request = new NextRequest("https://duskvorn.com/api/auth/verify?token=one-time-token");
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ confirmationRequired: true });
    expect(mocks.consumeVerificationToken).not.toHaveBeenCalled();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });

  it("consumes the token only after an explicit POST confirmation", async () => {
    const request = new NextRequest("https://duskvorn.com/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "one-time-token" }),
    });
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(mocks.consumeVerificationToken).toHaveBeenCalledWith("one-time-token");
  });

  it("rejects a missing token on explicit confirmation", async () => {
    mocks.consumeVerificationToken.mockResolvedValue({
      ok: false,
      error: "missing_token",
    });
    const request = new NextRequest("https://duskvorn.com/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(mocks.consumeVerificationToken).toHaveBeenCalledWith(null);
  });
});
