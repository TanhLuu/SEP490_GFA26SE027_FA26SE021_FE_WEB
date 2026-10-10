# BizConnect Web Frontend — Authentication Flow

| Attribute | Value |
|-----------|-------|
| **Auth product flow** | DEFINED |
| **Frontend IAM integration** | PHASE 1 IMPLEMENTED (Identity & Access) — see §9 |

> This document is the canonical owner of: Web client-side authentication and
> session workflow, token lifecycle, route restoration after login, and layout
> routing.
>
> For product surfaces and role definitions, see [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md).
> For API communication conventions, see [API-CONVENTIONS.md](API-CONVENTIONS.md).

---

## 1. Conceptual Authentication Flow

```
User submits credentials (Login Page in PublicLayout)
         ↓
  IAM service validates via API Gateway
         ↓
 MFA required? ──Yes──→ MFA challenge / verification
         │                       ↓
         No              MFA passes?
         │                  │
         └──────────────────┘
                   ↓
     Token / session established
    (access token + refresh token)
                   ↓
     Fetch current account profile
                   ↓
  Resolve effective authorization context
  (SYSTEM role or custom role + effective permissions)
                   ↓
  Route user to appropriate product surface
  (or restore pre-login route if applicable)
```

---

## 2. Token Lifecycle

| Token | Purpose | Usage Rule |
|-------|---------|------------|
| Access token | Authenticates API requests | Short-lived. Sent as `Authorization: Bearer <token>` header. |
| Refresh token | Obtains a new access token | Used only for token refresh. Must NOT be sent as a Bearer token on regular API requests. |

### Access Token Expiry and Silent Refresh

When the access token expires:

```
API request returns 401
        ↓
src/core/api/ detects token expiry
        ↓
Attempt silent refresh using refresh token (via src/core/auth/)
        ↓
Refresh succeeds? ──Yes──→ Retry original request with new access token
        │
        No
        ↓
Clear session state in src/core/auth/
        ↓
Redirect to login (preserving target route for restoration)
```

---

## 3. Session State

The Web frontend maintains a **client-side session model** in `src/core/auth/`:

- Authentication status (`authenticated` | `unauthenticated` | `loading`)
- Current account information
- Effective authorization context (active SYSTEM role / custom role indicators)
- Effective permissions (evaluated against the active role)

> **The frontend authentication model (`AuthUser` / `AuthSession`) is a
> CLIENT MODEL. It must NOT be assumed to directly match the IAM response DTO
> shape.**

When IAM integration is implemented:

```
IAM response DTO (API Gateway)
              ↓
Adapter / Mapper (src/core/auth/)
              ↓
Frontend authentication model (AuthUser / AuthSession)
```

Do NOT invent IAM response DTO property names. Inspect the real backend
contract from `contracts/openapi/` before implementing.

---

## 4. Web Route Protection and Restoration

### Public Routes

Accessible without authentication. The landing page (`/`) has its own full-width header and
footer; login, registration and the other auth pages use `PublicLayout`.

### Protected Routes

Require authentication. If an unauthenticated user accesses a protected route:

```
Unauthenticated user → protected route
        ↓
Redirect to login
        ↓
Preserve target route in router state
        ↓
After successful login → restore target route
```

### Role-Specific Route Guards

If an authenticated user navigates to a route outside their authorized product surface:

```
Authenticated user → route outside their product surface
        ↓
Show 403 / unauthorized state
        ↓
Offer navigation back to their valid product surface
```

Frontend route guards serve UX purposes only. Backend authorization remains
authoritative. See [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md) for
the product surface matrix.

---

## 5. Web Layout Selection After Login

After successful authentication and session establishment, the router directs the
user to the appropriate layout shell:

| Effective Context | Destination Shell | Main Features |
|-------------------|-------------------|---------------|
| `SUPER_ADMIN` | `SuperAdminLayout` | Platform oversight, association provisioning, global configuration |
| `ASSOCIATION_ADMIN` | `AssociationLayout` | Association settings, member oversight, event management, custom roles |
| Association Custom Staff | `AssociationLayout` | Scoped association features filtered by effective permissions |
| `BUSINESS_OWNER` | `BusinessLayout` | Company profile, event registration, B2B networking |
| No active role | `PublicLayout` | Account onboarding / pending verification state |

---

## 6. MFA (Multi-Factor Authentication)

MFA support is conceptually included in the authentication flow. The specific
MFA methods, challenge states, and verification steps are defined by the real
backend IAM contract.

Conceptual MFA states:
- `mfa_required` — user must complete MFA challenge
- `mfa_verified` — MFA challenge passed, proceed with session establishment
- MFA error states (incorrect code, expired code, max attempts reached)

Do NOT invent MFA field names. These come from the real IAM contract.

---

## 7. Logout

```
User initiates logout
        ↓
Call logout API endpoint via src/core/api/ (invalidate server session)
        ↓
Clear local session state in src/core/auth/ (tokens, account data, permissions)
        ↓
Redirect to login or public landing page
```

Logout must:
- Clear all stored tokens and session data.
- Not leave stale authorization state in memory or storage.

---

## 8. Centralized Auth Ownership

> All token storage, session persistence, and auth state management must be
> centralized in:
> `src/core/auth/`
>
> Feature code (`src/features/`) must NOT directly manipulate authentication
> tokens or storage. Features consume auth state via hooks provided by the
> core auth layer.

---

## 9. Implementation — Identity & Access Phase 1

Contract source: IAM controller/DTO source (`services/iam-service`) in the Backend repository,
because `contracts/openapi/` does not yet contain an IAM specification. All calls go through the
API Gateway route `/iam/{everything}` (`gateway/ocelot.json`).

### 9.1 IAM endpoints used

| Flow | Method & path (via Gateway) | Auth | Request → Response |
|------|-----------------------------|------|--------------------|
| Register | `POST /iam/api/auth/register` | Anonymous | `{email, password, displayName, phone?}` → 201 `{accountId, email, displayName, status}` |
| Verify email | `POST /iam/api/auth/verify-email` | Anonymous | `{token}` → 204 |
| Resend verification | `POST /iam/api/auth/resend-verification` | Anonymous | `{email}` → 202 (same answer for any email) |
| Forgot password | `POST /iam/api/auth/forgot-password` | Anonymous | `{email}` → 202 (same answer for any email) |
| Reset password | `POST /iam/api/auth/reset-password` | Anonymous | `{token, newPassword}` → 204; IAM revokes all sessions |
| Login | `POST /iam/api/auth/login` | Anonymous | `{email, password}` → 200 token pair **or** 200 `{authenticationStatus, mfaChallengeToken, challengeExpiresAt, availableMethods}` |
| MFA verify | `POST /iam/api/auth/mfa/verify` | Challenge token | `{challengeToken, code}` → token pair |
| MFA recovery | `POST /iam/api/auth/mfa/recovery` | Challenge token | `{challengeToken, recoveryCode}` → token pair |
| Mandatory MFA enrollment | `POST /iam/api/auth/mfa/enroll/totp/setup`, `…/confirm` | Challenge token | setup `{challengeToken}` → `{factorId, manualKey, otpauthUri, …}`; confirm `{challengeToken, factorId, code}` → `{tokens, recoveryCodes}` |
| Refresh | `POST /iam/api/auth/refresh` | Anonymous | `{refreshToken}` → rotated token pair |
| Logout / logout all | `POST /iam/api/auth/logout`, `…/logout-all` | Bearer | → 204 |
| Current account | `GET /iam/api/accounts/me` | Bearer | → `{accountId, email, displayName, phone, status, emailVerifiedAt, createdAt, updatedAt}` |
| Platform role | `GET /iam/api/accounts/me/permissions?scopeType=PLATFORM` | Bearer | → `{scopeType, scopeId, roles[{code,type}], permissions[], mfaVerified}` |

IAM rejects unknown JSON members, so request bodies contain exactly these fields (the registration
password confirmation is client-only). Token pair = `{accessToken, refreshToken, tokenType,
accessTokenExpiresAt, refreshTokenExpiresAt, sessionId}`; the access token lives 15 minutes and
refresh tokens rotate on every use (reuse revokes the whole session).

### 9.2 Session and storage policy (Web)

IAM returns both tokens in JSON; there is no HttpOnly-cookie flow.

| Material | Storage | Reason |
|----------|---------|--------|
| Access token | Memory only (`core/auth/tokenStore.ts`) | Never persisted; expires in 15 minutes |
| Refresh token + expiry + session ID | `sessionStorage` key `bizconnect.iam.session` | Tab-scoped, cleared when the tab closes, never in `localStorage`; enables reload restoration |
| MFA challenge token, TOTP seed, recovery codes | Component/session memory only | Never stored, logged or put in a URL |
| Password | Never stored | Cleared from the form after a failed login |

Session restoration: on start, `AuthSession.bootstrap()` performs one refresh with the stored token,
then loads `/accounts/me` and the PLATFORM-scope roles. Refresh is single-flight because concurrent
refreshes would trip IAM reuse detection. A rejected refresh clears the session; a network failure
keeps the token for a later retry. Known limitation: duplicating a browser tab copies
`sessionStorage`, and the two tabs' refreshes then revoke each other's session.

### 9.3 Route guards and surface resolution

| Guard (`app/router/guards.tsx`) | Behavior |
|-----------------------------------|----------|
| `RequireAuth` | Guest → `/login`, preserving the target route in router state; restored after login (same-app paths only). |
| `GuestOnly` | `/login`, `/login/mfa`, `/register`, `/forgot-password`: an authenticated user continues to the restored target or their surface. |
| Public | `/verify-email`, `/reset-password` (email-link targets) work with or without a session. Their `?token=` is read into memory and removed from the URL. |
| `RequireSystemRole` | Uses only the resolved access context, never the URL. Unresolved context → `/account` (not a denial). Resolved to another role → 403 state with a way back. |

**Access context model** (`core/auth/types.ts`, `core/auth/accessContext.ts`):

```ts
type SystemRole = 'SUPER_ADMIN' | 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER';
type AccessContext =
  | { status: 'resolved'; role: SystemRole; scopeType: ScopeType; scopeId: string | null }
  | { status: 'unresolved' };
```

A context is `resolved` only when IAM reported the SYSTEM role at the scope type IAM allows for it
(`SUPER_ADMIN`↔`PLATFORM`, `ASSOCIATION_ADMIN`↔`TENANT`, `BUSINESS_OWNER`↔`COMPANY`). The resolver
(`AccessContextResolver`) is the single seam where a future IAM discovery contract plugs in. It is
never derived from email, URL, demo-account lists or a user-selected role.

**Route and layout matrix** (`app/router/routes.tsx`, policy in `app/router/landing.ts`):

| Area | Layout | Entered when |
|------|--------|--------------|
| `/` | Own header/footer (`features/landing`) | Always: public BizConnect introduction. Signed out: "Bắt đầu" → `/register`, "Đăng nhập" → `/login`. Signed in: "Vào ứng dụng" → `/app` |
| `/app` | — (`AppEntry`, redirect only) | Always: resolves where to go (below) |
| `/login`, `/register`, `/forgot-password`, `/login/mfa` | `PublicLayout` | Signed out (guest-only) |
| `/verify-email`, `/reset-password` | `PublicLayout` | Always |
| `/account` | `PublicLayout` | Authenticated; neutral self-service and fallback for an unresolved context |
| `/admin/*` | `SuperAdminLayout` | Resolved `SUPER_ADMIN` |
| `/association/*` | `AssociationLayout` | Resolved `ASSOCIATION_ADMIN` |
| `/business/*` | `BusinessLayout` | Resolved `BUSINESS_OWNER` |

`/app` (`AppEntry`): signed out → `/login`; resolved context → its area; unresolved → `/account`,
which states that the application access context is not available yet. Each area currently has
only a data-free home placeholder inside a shared shell (`layouts/ApplicationShell.tsx`).

Resolution order: PLATFORM effective permissions (`SUPER_ADMIN`), then IAM self-only Company
discovery `GET /iam/api/accounts/me/company-access` (`BUSINESS_OWNER`; `204` = no owner context),
then TENANT candidates from the account's own approved association registrations, each confirmed by
IAM (`ASSOCIATION_ADMIN`). Anything else uses the `/account` fallback. `/company-access` re-runs IAM
discovery on request (for example right after a Company approval); it accepts no typed Company ID.

### 9.4 Error handling

`core/api/httpClient.ts` converts every failure to `AppError` (`core/errors`), reading only the
ProblemDetails `code` and `correlationId`. Auth pages map IAM codes (for example
`INVALID_CREDENTIALS`, `EMAIL_VERIFICATION_REQUIRED`, `ACCOUNT_TEMPORARILY_LOCKED`,
`EMAIL_ALREADY_REGISTERED`, `PASSWORD_*`, `INVALID_ACTION_TOKEN`, `MFA_*`, `RATE_LIMITED`) to
Vietnamese copy in `features/auth/model/authErrorMessages.ts`, inline on the field when the code
names one. Raw bodies, status codes and stack traces are never shown.

### 9.5 Implemented and deferred flows

Implemented: registration, email verification (link or pasted token) and resend, login, MFA
verification (TOTP or recovery code), mandatory TOTP enrollment at login (QR rendered locally +
manual key + recovery codes), forgot/reset password, logout and logout-all, session restoration,
read-only current account page, role-aware entry and layout shells for all three SYSTEM roles.

Deferred to the Account capability: profile update (`PATCH /api/accounts/me`), change password,
session/device management, self-service MFA management (`/api/accounts/me/mfa/*`). The optional
login `device` member is now sent by Web: a random browser-profile identifier (non-secret, stored under `bizconnect.iam.browser-device` in localStorage), plus best-effort browser/platform labels. Tokens and recovery codes are never stored there.

### 9.6 Backend contract gaps

- **No TENANT self-discovery.** IAM discovers the Company of a `SYSTEM BUSINESS_OWNER` assignment
  (`GET /api/accounts/me/company-access`), but has no equivalent for TENANT. `ASSOCIATION_ADMIN` is
  resolved only through the account's own approved association registration, confirmed by
  `GET /api/accounts/me/permissions`; the frontend deliberately uses no other heuristics.
- **Email delivery requires Backend operator configuration.** The IAM Notification adapter builds
  `/verify-email?token=…`, `/reset-password?token=…` and `/accept-invitation?token=…` using an external
  Web origin. These public pages read the token into memory and remove it from the URL.
  The invitation page inspects the legitimate token, then calls authenticated `/iam/api/access-invitations/accept`
  for an existing signed-in invitee or anonymous `/accept/register` with `{token,displayName,password}`
  for a new account. Existing-account guests sign in and reopen the original email link;
  the token is never persisted or forwarded in login navigation. SMTP acceptance does not prove mailbox receipt.
- **No CORS on the Gateway.** Local development uses the Vite proxy (`VITE_DEV_GATEWAY_PROXY_TARGET`);
  a deployed Web origin needs same-origin hosting or Gateway CORS.

### 9.7 Configuration

| Variable | Purpose |
|----------|---------|
| `VITE_API_GATEWAY_URL` | Gateway origin; empty = same origin (dev proxy or reverse proxy) |
| `VITE_DEV_GATEWAY_PROXY_TARGET` | Dev only: Vite proxies `/iam`, `/platform-tenant` and `/billing-payment` to this Gateway origin; when unset, `vite dev` uses `https://localhost:5000` |

### 9.8 ASSOCIATION_ADMIN discovery and the association applicant

- IAM still has no "my access contexts" query. `createIamAccessContextResolver` accepts
  feature-provided **scope candidate sources**; a candidate is only a hint. After PLATFORM does not
  resolve, each candidate is evaluated with `GET /iam/api/accounts/me/permissions?scopeType=…&scopeId=…`
  and accepted only when IAM reports the matching SYSTEM role for exactly that scope.
- `features/associationOnboarding` provides the only TENANT candidate source: the `approvedTenantId`
  of the account's own APPROVED association registrations (Platform
  `GET /api/association-registrations/mine/page` + `GET /api/association-registrations/{id}`). An
  ASSOCIATION_ADMIN is always the original applicant (Platform↔IAM contract). Discovery calls use
  `replayOnUnauthorized: false` so a Platform failure cannot end the IAM session.
- An applicant is not a role: registration, review rounds and the initial Platform payment run under
  the authenticated account only (`/association-registration/**`, `/platform-plans/**`). The
  association area opens only after IAM confirms ASSOCIATION_ADMIN for the tenant (IAM revokes
  sessions on that grant, so the applicant signs in again and enrolls MFA).
- Payment authority: the provider redirect never marks anything paid. The Web client reuses one
  `clientRequestId` per logical attempt (tab session storage), polls the authoritative invoice a
  bounded number of times, and never creates a second payment because a response was lost.

### Super Admin managed association onboarding

Super Admin creates an association at `/admin/tenants/new`, providing the association details and
new administrator email/name. Platform returns only IDs and `emailAccepted`; no password is exposed
in Web. IAM generates/hashes the initial password and sends the IAM-only welcome template through
Notification's global SMTP configuration. SENT means SMTP acceptance, not mailbox delivery.

A pending administrator logs in with the emailed password and uses the existing account security
page to change it. `/association-registration` lists only associations owned by that account;
`/association-registration/:registrationId` offers initial plan selection, then the existing invoice
and payment page. The new owner-only API is
`POST /platform-tenant/api/association-registrations/{id}/select-plan` with `{planVersionId}`.
The account-only area works before an ACTIVE AA assignment exists. Billing verifies payment and
Platform provisions Tenant/Subscription before IAM activates AA; a browser payment return never
activates them. The operational workspace gate remains unchanged.

The public association creation/edit routes are unmounted. Legacy registration create/submit APIs
now require Super Admin. These rules replace the earlier self-registration description in this doc.
Staff invitation routes are mounted at `/association/access/invitations`, limited to current AA
permissions in their own Tenant or an authoritative Unit. They are not mounted in Super Admin.
The new welcome template must be seeded/explicitly activated and SMTP/trust configured before
runtime email use. An unconfirmed welcome leaves the created account recoverable through the
existing Forgot Password flow; Web displays the unconfirmed result and never a password/token.

### IAM role management screens

- `/admin/access/roles` and `/:roleId`: Super Admin views immutable SYSTEM definitions only.
- `/association/access/roles` and `/:roleId`: Association Admin lists, creates, edits, activates/deactivates CUSTOM roles and replaces permissions in the IAM-resolved tenant.
- `/association/access/permissions`: reads that tenant's permission catalog. Live IAM SYSTEM AA authority and permissions are rechecked; CUSTOM staff cannot manage role definitions.
- Invitation and assignment administration remains under `/association/access/invitations` and `/association/access/assignments`; all mutations keep their existing version/scope contracts.
