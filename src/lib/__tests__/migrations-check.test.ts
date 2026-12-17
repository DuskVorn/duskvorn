import { describe, it, expect, vi, beforeEach } from "vitest";
import { assertSchemaReady } from "../../../migrations-check";

function fakePrisma(queryRaw: ReturnType<typeof vi.fn>) {
  return {
    $queryRaw: queryRaw,
    $disconnect: vi.fn().mockResolvedValue(undefined),
  } as any;
}

describe("assertSchemaReady", () => {
  let log: {
    info: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
  let exit: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    exit = vi.fn();
  });

  it("accepts a fresh DuskVorn database when the required tables exist", async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ users: 'public."User"', posts: 'public."Post"' }]);
    const prisma = fakePrisma(queryRaw);

    await expect(
      assertSchemaReady(prisma, { log, exit, retryDelayMs: 0 } as any)
    ).resolves.toBe(true);

    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(exit).not.toHaveBeenCalled();
    expect(prisma.$disconnect).not.toHaveBeenCalled();
  });

  it("retries transient database connection failures and succeeds within budget", async () => {
    const queryRaw = vi
      .fn()
      .mockRejectedValueOnce(new Error("Connection terminated unexpectedly"))
      .mockRejectedValueOnce(new Error("Connection terminated due to connection timeout"))
      .mockResolvedValueOnce([{ users: 'public."User"', posts: 'public."Post"' }]);
    const prisma = fakePrisma(queryRaw);

    await expect(
      assertSchemaReady(prisma, { log, exit, maxAttempts: 3, retryDelayMs: 0 } as any)
    ).resolves.toBe(true);

    expect(queryRaw).toHaveBeenCalledTimes(3);
    expect(exit).not.toHaveBeenCalled();
    expect(log.info).toHaveBeenCalledWith(expect.stringContaining("recovered"));
  });

  it("disconnects and exits after exhausting retries on a persistent connection failure", async () => {
    const queryRaw = vi.fn().mockRejectedValue(new Error("Connection terminated unexpectedly"));
    const prisma = fakePrisma(queryRaw);

    await assertSchemaReady(prisma, { log, exit, maxAttempts: 3, retryDelayMs: 0 } as any);

    expect(queryRaw).toHaveBeenCalledTimes(3);
    expect(prisma.$disconnect).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("fails immediately when the required DuskVorn tables are missing", async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ users: null, posts: null }]);
    const prisma = fakePrisma(queryRaw);

    await assertSchemaReady(prisma, { log, exit, maxAttempts: 5, retryDelayMs: 0 } as any);

    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$disconnect).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.error).toHaveBeenCalledWith(
      expect.stringContaining("database schema check failed"),
      expect.any(Error)
    );
  });
});
