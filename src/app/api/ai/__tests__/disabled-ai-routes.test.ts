import { describe, expect, it } from "vitest";
import { POST as postAiChat } from "../chat/route";
import { POST as postPlayGeneration } from "../../play/challenges/generate/route";

describe("third-party AI shutdown", () => {
  it("rejects AI chat without processing or forwarding a prompt", async () => {
    const response = await postAiChat();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringMatching(/temporarily unavailable/i),
    });
  });

  it("rejects automatic PLAY generation while preserving manual challenge creation", async () => {
    const response = await postPlayGeneration();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringMatching(/temporarily unavailable/i),
    });
  });
});
