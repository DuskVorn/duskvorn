# Administrator MFA rollout

This change adds opt-in TOTP enrollment for administrator accounts and enforces a signed, short-lived step-up cookie on every API route that uses `requireAdmin()` once MFA is enabled for that administrator.

## Required Railway variable

Before enabling enrollment, generate a dedicated 256-bit encryption key:

```sh
openssl rand -base64 32
```

Set the result as `ADMIN_MFA_ENCRYPTION_KEY` in Railway for the production service. It must decode to exactly 32 bytes. Keep it in Railway's secret variable store; never commit it, print it in logs, or reuse `NEXTAUTH_SECRET`. Back it up in the organization's approved secret manager. Losing it makes existing encrypted TOTP seeds unrecoverable.

The application fails closed for MFA enrollment/verification if this key is absent or malformed. Existing administrators who have not enrolled retain their current login and admin access, so the deployment does not lock out the owner before the key and authenticator are ready.

## Enrollment and operations

1. Deploy the schema and API changes after CI is green.
2. Set `ADMIN_MFA_ENCRYPTION_KEY` before using the enrollment endpoint.
3. Authenticate as an administrator and call `GET /api/admin/security/mfa` to inspect enrollment state.
4. Call `POST /api/admin/security/mfa` with `{ "action": "begin" }`; scan the returned provisioning URI immediately. It is not stored in plaintext and is not returned again.
5. Confirm with `{ "action": "confirm", "code": "123456" }`. The endpoint activates MFA only after a valid TOTP and returns ten recovery codes once. Store them securely.
6. A valid `{ "action": "verify", "code": "123456" }` sets an HttpOnly, Secure-in-production, SameSite=Strict step-up cookie for 12 hours. A code/recovery code can be consumed only once.
7. Disabling MFA requires another valid TOTP or unused recovery code.

## Security behavior

- TOTP seeds are encrypted with AES-256-GCM and a unique random IV.
- Recovery codes are individually SHA-256 hashed and atomically consumed.
- Accepted TOTP time steps are stored and cannot be replayed.
- Enrollment and verification are rate limited.
- `requireAdmin()` checks the current database role and, when MFA is enabled, requires the signed step-up cookie.
- Existing password, Google, Apple, and native login token formats are not changed by this rollout.
- Admin APIs that use guards other than `requireAdmin()` must be reviewed separately before claiming universal enforcement.

## Deployment gate

Do not enable MFA for the owner until the encryption key is configured, enrollment and recovery have been tested on the production-like environment, and browser plus Android/iOS cookie handling is verified. Do not run a destructive database reset. The repository's Railway pre-deploy schema synchronization should apply the additive tables.
