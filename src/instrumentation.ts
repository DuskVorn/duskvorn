/*
 * ============================================================
 * Server startup hooks
 * ============================================================
 *
 * Next.js runs `register()` once when the server boots, including
 * behind the custom server in server.js (which calls app.prepare()).
 *
 * This module's graph is built for the edge runtime as well as Node,
 * so anything that touches Prisma, sockets or timers has to stay
 * behind the NEXT_RUNTIME check below and be reached by a dynamic
 * import - a static one would drag `dns` and `crypto` into the edge
 * bundle and fail the build.
 */

/**
 * Whether this process should periodically reconcile stuck withdrawals
 * (see src/lib/withdrawals.ts and withdrawals-reconcile-runner.ts).
 *
 * On by default everywhere, including `next build` guarded out the same
 * way as the news scheduler: WITHDRAWAL_RECONCILER=off is the kill
 * switch if it's ever needed (e.g. a read-only replica that must not
 * touch financial state), matching LEGACY_PASSWORD_MIGRATION's own
 * pattern in server.js.
 */
function withdrawalReconcilerEnabled(): boolean {
  if (process.env.NEXT_PHASE === "phase-production-build") return false;
  return process.env.WITHDRAWAL_RECONCILER !== "off";
}

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && withdrawalReconcilerEnabled()) {
    const { startWithdrawalReconciliation } = await import("@/lib/withdrawals-reconcile-runner");
    startWithdrawalReconciliation();
  }
}

// Required by @sentry/nextjs so errors thrown in nested React Server
// Components reach Sentry - without it those errors were silently
// dropped instead of going through the scrubbing in sentry.server.config.ts
// / sentry.edge.config.ts. See src/lib/sentry-scrub.ts.
export async function onRequestError(...args: Parameters<typeof import("@sentry/nextjs").captureRequestError>) {
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
}
