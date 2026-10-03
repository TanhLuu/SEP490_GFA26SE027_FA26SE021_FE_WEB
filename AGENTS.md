# BizConnect Web Frontend — Mandatory Agent Instructions

> **BEFORE MODIFYING ANY WEB FRONTEND CODE, READ AND FOLLOW THE CANONICAL
> FRONTEND DOCUMENTATION LISTED BELOW.**

This file is the mandatory AI/agent entry point for the BizConnect Web Frontend
repository. It defines the required workflow, reading order, and checklist that
every coding agent must follow before writing, editing, or deleting any source
code.

---

## Mandatory Reading Order

Read these documents **in full** before taking any implementation action:

| # | Document | Primary Responsibility |
|---|----------|------------------------|
| 1 | [docs/FRONTEND-ARCHITECTURE.md](docs/FRONTEND-ARCHITECTURE.md) | Code organization, folder responsibilities, dependency direction |
| 2 | [docs/ROLE-PERMISSION-MATRIX.md](docs/ROLE-PERMISSION-MATRIX.md) | Actor model, product surfaces, permission philosophy |
| 3 | [docs/API-CONVENTIONS.md](docs/API-CONVENTIONS.md) | Backend communication, API Gateway rule, contract handling |
| 4 | [docs/AUTH-FLOW.md](docs/AUTH-FLOW.md) | Client-side authentication and session workflow |
| 5 | [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) | Visual language, tokens, typography, color, spacing |
| 6 | [docs/UI-UX-GUIDELINES.md](docs/UI-UX-GUIDELINES.md) | Interface behavior, interaction rules, copy guidelines |
| 7 | [docs/FRONTEND-CODING-CONVENTIONS.md](docs/FRONTEND-CODING-CONVENTIONS.md) | Naming, imports, component rules, testing conventions |

> **Do not skip this reading order.** The documents are interdependent.
> Rules in later documents reference principles defined in earlier ones.

---

## Required Agent Workflow

Every implementation task must follow this workflow. Executing a prompt
immediately without inspection is explicitly **prohibited**.

```
Understand request
       ↓
Read mandatory docs (above)
       ↓
Confirm Web repository target
       ↓
Identify the business feature
       ↓
Inspect existing source code (src/features/...)
       ↓
Inspect real API contract (contracts/openapi/ or integration doc)
       ↓
Inspect actor + permission requirements
       ↓
Inspect Design System + UX rules
       ↓
Implement the smallest coherent change
       ↓
Format code
       ↓
Lint / static analysis
       ↓
Build / test where applicable
       ↓
Report truthfully
```

**Prohibited shortcut:**

```
Prompt → immediately generate code   ← NEVER DO THIS
```

---

## Before Coding Checklist

Before writing or editing any source code, verify all items below:

- [ ] **Repository verification** — Are you working inside `SEP490_GFA26SE027_FA26SE021_FE_WEB`?
- [ ] **Feature ownership** — Which business feature folder does this belong to? (e.g., `src/features/event`, `src/features/membership`)
- [ ] **Existing source** — Have you inspected the current file structure and any existing implementation in the target area?
- [ ] **Actual API contract** — Have you read the real backend contract from `contracts/openapi/` or a verified integration document? Do NOT guess endpoint paths or DTO shapes.
- [ ] **Authorization requirements** — What SYSTEM role (`SUPER_ADMIN`, `ASSOCIATION_ADMIN`, `BUSINESS_OWNER`) or Association Custom Staff effective permission is required? (See [docs/ROLE-PERMISSION-MATRIX.md](docs/ROLE-PERMISSION-MATRIX.md))
- [ ] **Loading state** — Does the UI correctly handle the loading/pending state?
- [ ] **Empty state** — Does the UI correctly handle an empty result set?
- [ ] **Error state** — Does the UI differentiate validation, authorization, not-found, network, and server errors?
- [ ] **Validation** — Is client-side validation present? Is backend validation treated as authoritative?
- [ ] **Design system usage** — Are tokens, typography, spacing, and radius values from the design system used? No random hex colors or arbitrary spacing values.
- [ ] **Unrelated files** — Have you confirmed you will NOT modify files unrelated to this task?

---

## After Coding Checklist

Before reporting completion, verify all items below:

- [ ] **Formatting** — Code is formatted according to project convention.
- [ ] **Lint/analyze** — No new lint errors or analyzer warnings introduced.
- [ ] **Build** — Build passes if the application is initialized.
- [ ] **Tests** — Relevant tests written or updated where applicable.
- [ ] **No new warnings** — No new compiler, type, or lint warnings.
- [ ] **Documentation** — Documentation updated **only** if backend contract or architecture behavior actually changed. Do not update docs for routine feature additions.
- [ ] **No secrets** — No API keys, tokens, passwords, or connection strings in committed code.
- [ ] **No stage/commit/push** — Do not stage, commit, or push unless explicitly requested by the user.

---

## Conflict Resolution Rule

> **If documentation, implementation, and backend contract appear
> inconsistent — DO NOT silently invent a compromise.**
>
> **Report the conflict clearly and wait for instruction.**

Examples of conflicts that must be reported:

- The canonical docs describe a behavior, but the existing source code does something different.
- The `contracts/openapi/` directory is empty or missing a required service contract.
- An instruction asks you to implement a role or actor not defined in [docs/ROLE-PERMISSION-MATRIX.md](docs/ROLE-PERMISSION-MATRIX.md).
- An instruction asks you to add a library or framework without an explicit architecture decision.

---

## Key Web Project Rules (Summary)

These rules are documented in full in the canonical documents above. This is a
quick-reference summary only — always read the full document for details.

### Architecture
- **Feature-first** architecture. Business logic is organized by business domain, not by role.
- **Selective Clean Architecture** — only introduce domain/application/infrastructure layers where actual complexity justifies it. Do not create empty architectural layers for appearance.
- Role is **not** a feature. Do not create `src/features/super-admin` or `src/features/association-admin`.
- Structure roots directly under `src/` (e.g. `src/app/`, `src/core/`, `src/features/`, `src/layouts/`, `src/shared/`).

### Roles
- Exactly **three SYSTEM roles**: `SUPER_ADMIN`, `ASSOCIATION_ADMIN`, `BUSINESS_OWNER`.
- **Association Staff** is a **CUSTOM role** (tenant-configurable). It is NOT a SYSTEM role.
- Do NOT hard-code custom role codes as frontend authorization constants.
- **One account = at most one active role at any time.** There is no multi-role switcher.

### Product Surfaces (Web)
- **Web**: Supports all product actor groups (`SUPER_ADMIN`, `ASSOCIATION_ADMIN`, Association Custom Staff, `BUSINESS_OWNER`).

### API
- All API calls go through the **API Gateway**. Do not hard-code direct microservice URLs.
- Before integrating any API, **inspect the real backend contract**. If the contract does not exist in `contracts/openapi/`, **stop and report**.
- Do not invent endpoint paths, DTO property names, or pagination structures.

### Security
- Frontend permission guards serve UX purposes only.
- **Backend authorization is the true security boundary.** Never claim security based on a hidden UI element.

### Design
- Use design tokens. Do not hard-code hex values or arbitrary spacing in business components.
- One BizConnect visual identity. Role does not change the brand theme.
- TailwindCSS is planned for Web; however, runtime tokens and config are NOT yet initialized.
- No UI component library (MUI, Ant Design, Chakra, shadcn, etc.) should be introduced without an explicit, deliberate architecture decision.

---

## Document Ownership Reference

| Document | Owns |
|----------|------|
| [FRONTEND-ARCHITECTURE.md](docs/FRONTEND-ARCHITECTURE.md) | Code organization, folder responsibilities, dependency direction |
| [ROLE-PERMISSION-MATRIX.md](docs/ROLE-PERMISSION-MATRIX.md) | Actor model, product surfaces, permission philosophy |
| [API-CONVENTIONS.md](docs/API-CONVENTIONS.md) | Backend communication, DTO handling, error mapping |
| [AUTH-FLOW.md](docs/AUTH-FLOW.md) | Client-side auth/session workflow |
| [DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) | Visual language, tokens, color, typography, spacing |
| [UI-UX-GUIDELINES.md](docs/UI-UX-GUIDELINES.md) | Interface behavior, interaction, copy guidelines |
| [FRONTEND-CODING-CONVENTIONS.md](docs/FRONTEND-CODING-CONVENTIONS.md) | Naming, imports, component rules, testing |
| **AGENTS.md** (this file) | AI workflow, mandatory reading process |

When rules appear to conflict between documents, fix the rule in the
**canonical owner document**. Do not duplicate or override it elsewhere.

---

*See [docs/README.md](docs/README.md) for the full documentation index.*
