# BizConnect Web Frontend — Authentication Flow

| Attribute | Value |
|-----------|-------|
| **Auth product flow** | DEFINED |
| **Frontend IAM integration** | NOT YET IMPLEMENTED |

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

Accessible without authentication inside `PublicLayout`. Examples: landing page,
login, registration, public event discovery.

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
