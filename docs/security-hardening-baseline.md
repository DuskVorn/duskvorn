# DuskVorn security hardening baseline

**Baseline commit:** b3a881596a256dd0d70e344da3cc2e8494799572  
**Scope:** six security and reliability pillars. This is a code-reviewed baseline, not an independent penetration test or a security certification.

## Evidence-based findings

### 1. Identity, authentication and authorization
- `src/lib/auth.ts` applies dual IP/account rate limits to credential login and accepts bcrypt hashes only.
- `src/lib/auth-state.ts` and `src/lib/auth-guards.ts` re-check current account state and privileged roles; password changes increment `credentialsVersion`.
- `src/app/api/user/password/route.ts`, `src/app/api/auth/reset-password/route.ts`, and `src/app/api/auth/register/route.ts` currently accept passwords as short as 6 characters. The same policy appears in Android UI strings and validation.
- No MFA implementation was found in the targeted repository search. This is an audit gap to verify, not proof that no external identity provider offers an additional factor.
- Next work: define a consistent password policy and migration/UX plan; implement MFA or phishing-resistant step-up for privileged accounts; review session lifetime, recovery and device/session revocation.

### 2. Infrastructure, secrets and data
- `src/lib/rate-limit.ts` uses Redis atomic INCR/expiry and falls back to an in-process limiter when Redis is unavailable. The fallback is best-effort and per-instance, so it does not provide a globally consistent limit during Redis degradation.
- `prisma/schema.prisma` includes credential-version invalidation. Production backup restoration and secret rotation are operational controls that cannot be verified from source alone.
- Next work: verify Railway environment variables and access policies without exposing secret values; test backup restoration; audit database roles, network exposure, encryption and secret rotation; decide fail-open/fail-closed behaviour per endpoint.

### 3. Child safety and moderation
- The repository contains a public child-safety standards route and reporting/moderation surfaces, but source search alone cannot prove end-to-end detection, staffing, response times, escalation or lawful reporting.
- Next work: trace report intake through triage, evidence handling, account restrictions, appeals and escalation across posts, comments, DMs, media and Live; create abuse-case tests and operational response metrics.

### 4. Performance and availability
- No reproducible production load-test result or SLO evidence was established in this baseline.
- Next work: define latency/error/availability targets; profile high-volume API and database paths; test cache behaviour, queue back-pressure, media processing, autoscaling and recovery under load.

### 5. Messages, uploads and media
- `src/lib/uploadthing.ts` contains authenticated upload middleware; `src/lib/media-url.ts` constrains accepted media hosts; the iOS upload client documents server-side validation.
- Next work: verify ownership checks on every read/download, MIME sniffing and size limits, malware scanning, signed URL expiry, private-media access, WebSocket authorization and message privacy guarantees. Do not describe messages as end-to-end encrypted unless that protocol is implemented and independently reviewed.

### 6. Independent verification and release assurance
- `next.config.js` sets baseline security headers and an enforced CSP. The current CSP still includes `'unsafe-inline'` and `'unsafe-eval'` in `script-src`; evaluate nonce/hash-based hardening against actual Next.js and third-party flows before removing them.
- CI success is not a penetration test. No independent assessment, signed report or certification is established by this repository snapshot.
- Next work: add security-focused CI gates, dependency and secret scanning, SBOM/provenance, mobile static analysis, external penetration testing, remediation retests and a public vulnerability disclosure process.

## Immediate remediation queue

1. Password policy: remove the six-character minimum consistently across registration, password change, reset, web and native clients; add tests before rollout. Coordinate with product UX and password managers; do not silently lock out existing users.
2. MFA/step-up: require a second factor for administrators and privileged actions, with recovery and anti-phishing considerations.
3. Rate-limit resilience: test Redis outage, multi-instance behaviour, proxy-hop configuration and endpoint-specific fail-open/fail-closed decisions.
4. Authorization: enumerate sensitive API routes and prove object-level authorization (IDOR) with negative tests.
5. Child safety: test report-to-action workflows and response escalation with synthetic cases, never real illegal material.
6. Performance: establish baseline load tests and SLOs before optimization.
7. Media: test malicious, oversized, mismatched and cross-account media access.
8. Release assurance: independent penetration test and documented retest of every high/critical finding.

## Acceptance criteria

- No unresolved critical/high exploitable finding at release.
- Every privileged endpoint has server-side authorization and negative tests.
- Authentication recovery, MFA, session invalidation and rate limits are tested under failure conditions.
- Child-safety reporting and escalation are exercised end to end by trained operators.
- Performance SLOs and recovery objectives are measured under representative load.
- Independent testers receive a defined scope and deliver a signed report; fixes are retested.

**Important:** No software platform can honestly be certified as “100% safe”. The defensible goal is measurable risk reduction, no unresolved critical/high findings within the agreed scope, continuous monitoring, and independent retesting.
