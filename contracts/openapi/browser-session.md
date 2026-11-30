# Web browser session

- IAM still returns token pairs as JSON through the Gateway; no backend contract changes.
- Access tokens, MFA challenges and recovery codes stay in page memory. They are never
  written to browser storage or sent in cross-tab messages by the session coordinator.
- `localStorage["bizconnect.iam.session"]` contains only `refreshToken`,
  `refreshTokenExpiresAt` and `sessionId`. New tabs on the same origin restore their
  own in-memory access token and reload profile/permissions from IAM.
- Refresh rotation and shared session writes use one same-origin Web Lock. Concurrent
  tabs read the latest refresh token after acquiring it; no unlocked refresh fallback.
  Run on HTTPS or localhost in a browser supporting Web Locks.
- Storage/focus/pageshow events reconcile sign-out and account changes. A different
  account replaces the shared sign-in; use separate browser profiles for simultaneous
  AA/SA accounts. Subdomains and different ports retain separate sessions.
- Refresh-token persistence survives browser restart, subject to IAM expiry/revocation.
  Legacy tab-local session tokens are discarded, requiring one new sign-in after upgrade.
- UI-only flags (payment attempts, dismissed notices) remain tab-scoped.
