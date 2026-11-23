# BizConnect Web Frontend — Mandatory Agent Instructions

This file is the mandatory AI/agent entry point for the BizConnect Web Frontend
repository. It defines the required workflow, the architecture rules and the
checklist that every coding agent must follow before writing, editing, or
deleting any source code.

---

## Required Agent Workflow

Every implementation task must follow this workflow. Executing a prompt
immediately without inspection is explicitly **prohibited**.

```
Understand request
       ↓
Read the architecture rules (below)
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
- [ ] **Feature ownership** — Which business feature folder does this belong to? (e.g., `src/features/community`, `src/features/membership`)
- [ ] **Existing source** — Have you inspected the current file structure and any existing implementation in the target area?
- [ ] **Actual API contract** — Have you read the real backend contract from `contracts/openapi/` or a verified integration document? Do NOT guess endpoint paths or DTO shapes.
- [ ] **Authorization requirements** — What SYSTEM role (`SUPER_ADMIN`, `ASSOCIATION_ADMIN`, `BUSINESS_OWNER`) or Association Custom Staff effective permission is required?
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

- The rules in this file describe a behavior, but the existing source code does something different.
- The `contracts/openapi/` directory is empty or missing a required service contract.
- An instruction asks you to implement a role or actor not listed under **Roles** below.
- An instruction asks you to add a library or framework without an explicit architecture decision.

---

## Key Web Project Rules

### Architecture
- **Feature-first** architecture. Business logic is organized by business domain, not by role.
- **Selective Clean Architecture** — only introduce domain/application/infrastructure layers where actual complexity justifies it. Do not create empty architectural layers for appearance.
- Role is **not** a feature. Do not create `src/features/super-admin` or `src/features/association-admin`.
- Structure roots directly under `src/` (e.g. `src/app/`, `src/core/`, `src/features/`, `src/layouts/`, `src/shared/`).
- **Layer direction:** `app` → `layouts` → `features` → `shared` / `core` (plus static `styles`, `assets`).
  A lower layer never imports a higher one. `core` = technical infrastructure (HTTP, auth session,
  config, storage); `shared` = generic UI, hooks and utilities with no business rules.
- **Backend calls only in `api/`:** endpoint paths and `apiRequest` / `apiDownload` / `apiStream`
  live in `src/core/api` and `src/features/<name>/api/`. Pages, components, models, hooks, layouts
  and `shared` call those API modules.
- **Feature boundary:** another feature is imported only from its public `@/features/<name>`
  (`index.ts`). Inside a feature use relative paths. The app router additionally imports
  `@/features/<name>/routes`; route modules are never re-exported from `index.ts`.
- **No dependency cycles between features.** A screen that combines several features belongs to the
  higher feature (e.g. `businessHome`, `platformAdmin`) or receives the other part through the router.
- Kernel features used by many others: `platform` (Platform & Tenant API, contracts, labels, billing
  primitives), `directory` (display names), `support` (support requests). The Super Admin console
  is `platformAdmin`.
- **Enforcement:** ESLint `no-restricted-imports` (see `eslint.config.js`) and
  `tests/architecture/featureBoundaries.test.ts` (barrel-only imports, no feature cycles, layer
  direction) fail the build when a rule is broken.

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
