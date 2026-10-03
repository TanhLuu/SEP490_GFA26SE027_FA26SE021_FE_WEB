# BizConnect Web Frontend — Role and Permission Matrix

| Attribute | Value |
|-----------|-------|
| **Product actor baseline** | FROZEN |
| **Frontend IAM integration status** | NOT YET IMPLEMENTED |

> This document is the canonical owner of: Web product actor model, SYSTEM vs
> CUSTOM role distinction, Web product surface mapping, and frontend permission
> philosophy.
>
> For authentication flow, see [AUTH-FLOW.md](AUTH-FLOW.md).
> For code organization by feature, see [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md).

---

## 1. System Roles

BizConnect has **exactly three fixed SYSTEM roles**:

| SYSTEM Role | Description | Supported on Web |
|-------------|-------------|------------------|
| `SUPER_ADMIN` | Platform-level administrator | ✅ Yes |
| `ASSOCIATION_ADMIN` | Association-level administrator | ✅ Yes |
| `BUSINESS_OWNER` | Business/company owner in the B2B ecosystem | ✅ Yes |

These are the only SYSTEM roles. The following do **NOT** exist as SYSTEM roles:

- ~~`ASSOCIATION_STAFF`~~ — this is not a SYSTEM role
- ~~`STAFF`~~ — this is not a SYSTEM role
- ~~`MANAGER`~~ — this is not a SYSTEM role
- ~~`MEMBER_EXECUTIVE`~~ — this is not a SYSTEM role

---

## 2. Custom Roles — Association Staff

**Association Staff** is a **product actor group** implemented through
**Custom IAM Roles**. It is NOT a SYSTEM role.

| Property | Value |
|----------|-------|
| Role type | CUSTOM (tenant-owned) |
| Configuration | Per-tenant, configurable |
| Role codes | Arbitrary — tenant-defined |
| Examples | `BAN_SU_KIEN`, `KE_TOAN`, `TRUYEN_THONG` (illustrative only) |
| Web Product Surface | ✅ Yes (shares `AssociationLayout` with permission filtering) |
| Frontend authorization | Based on **effective permissions**, not hard-coded role codes |

**Critical rules for Association Staff:**

- The frontend must NOT maintain a fixed list of Association Staff custom role codes.
- Custom role codes are **opaque tenant configuration data**, not authorization constants.
- Frontend authorization for custom role holders is driven by **effective permissions** evaluated at runtime.
- Custom roles are scoped to the **Association tenant** — there are no custom roles at Company or Platform level.

---

## 3. Web Product Surface Coverage

The Web application is the comprehensive administrative and portal surface
for BizConnect, supporting all four product actor groups:

| Actor Group | Web Product Surface | Layout Shell |
|-------------|---------------------|--------------|
| `SUPER_ADMIN` | ✅ Supported | `SuperAdminLayout` |
| `ASSOCIATION_ADMIN` | ✅ Supported | `AssociationLayout` |
| Association Custom Staff | ✅ Supported | `AssociationLayout` (permission-scoped) |
| `BUSINESS_OWNER` | ✅ Supported | `BusinessLayout` |

---

## 4. One-Active-Role Rule

> **One account may have at most one active role assignment globally at any
> given time.**

This is an IAM-level guarantee with the following implications:

- **Do NOT design a multi-role switcher.** An account does not hold multiple simultaneously active roles.
- **Do NOT document simultaneous active SYSTEM roles** for a single account.
- An account may have **zero** active role in certain lifecycle states (e.g., pending verification).
- When one role is active, frontend routing and navigation use the effective authorization context for that single role.

---

## 5. Concept: Role vs. Permission

| Concept | Definition |
|---------|-----------|
| **SYSTEM role** | Broad product surface assignment (determines layout shell) |
| **Effective permission** | Concrete available action within a product surface |

A user's **effective permissions** determine which specific UI actions
are available. These are evaluated based on:
- The current active SYSTEM role
- (For custom role holders) the permission grants configured for their custom role

**Frontend permission philosophy:**

```
SYSTEM role          → determines which product surface / layout shell is shown
Effective permission → determines which specific actions are available within that surface
Backend              → final and authoritative authorization check
```

---

## 6. Frontend Permission Guards

Frontend permission guards serve UX purposes:

- Navigate the user to the correct product surface
- Show or hide UI elements that require specific permissions
- Prevent obviously unavailable actions from being triggered

**Frontend authorization is NEVER the true security boundary.**

The backend enforces authorization on every request. A hidden button or
restricted route on the frontend does not make an operation secure.

Correct principle:

```
Frontend permission guard (UX)
        +
Backend authorization enforcement (security)
```

Do not document or imply: *"The user cannot do X because the frontend hides the button."*

---

## 7. Web Layout Selection

When a user is authenticated, the frontend determines which layout to render
based on the effective authorization context:

| Context | Layout | Description |
|---------|--------|-------------|
| Unauthenticated | `PublicLayout` | Landing, login, public pages |
| `SUPER_ADMIN` | `SuperAdminLayout` | Platform management, association provisioning, global oversight |
| `ASSOCIATION_ADMIN` | `AssociationLayout` | Association settings, member oversight, event management, custom role definition |
| Association Custom Staff | `AssociationLayout` | Action availability restricted by effective permissions |
| `BUSINESS_OWNER` | `BusinessLayout` | Company profile, event registration, networking, trade promotion |

Layout selection is a presentation concern. The business feature implementations
(in `src/features/`) are shared across actor groups where applicable — layouts and
route guards control access, not duplicate feature code.

---

## 8. Implementation Notes

> **IMPORTANT:** The actual IAM response DTO property names must come from the
> real backend contract. Do NOT invent field names for role, permission, or
> session objects.
>
> Before implementing frontend IAM integration, inspect `contracts/openapi/` or
> the verified backend integration document. If the contract is missing, stop
> and report the missing dependency.

The frontend authentication model (e.g., `AuthUser`, `AuthSession`) is a
**client-side model**. It must NOT be assumed to exactly match the IAM response
DTO shape. A mapper/adapter layer must convert the IAM response into the
frontend model when integration is implemented.

See [AUTH-FLOW.md](AUTH-FLOW.md) for the session and routing flow.
