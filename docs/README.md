# BizConnect Web Frontend — Documentation Index

This directory contains the canonical governance documentation for the
BizConnect Web Frontend repository (`SEP490_GFA26SE027_FA26SE021_FE_WEB`).
Each document has a single, clearly defined ownership scope.

> **AI Agents and Contributors:** Before modifying any source code, read
> [AGENTS.md](../AGENTS.md) at the repository root. It defines the mandatory
> reading order and implementation workflow.

---

## Canonical Documents

| Document | Ownership |
|----------|-----------|
| [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md) | Web code organization, folder responsibilities (`src/`), dependency direction, simple vs complex feature structure, architecture evolution policy |
| [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md) | Product actor model (`SUPER_ADMIN`, `ASSOCIATION_ADMIN`, Association Custom Staff, `BUSINESS_OWNER`), SYSTEM vs CUSTOM distinction, Web product surfaces, permission philosophy |
| [API-CONVENTIONS.md](API-CONVENTIONS.md) | Backend communication conventions, API Gateway rule, DTO/contract handling, error mapping, pagination |
| [AUTH-FLOW.md](AUTH-FLOW.md) | Client-side authentication and session workflow, token lifecycle, route restoration, layout routing |
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | Visual language, design tokens, color palette, typography, spacing, border radius, component principles, responsive breakpoints, accessibility |
| [UI-UX-GUIDELINES.md](UI-UX-GUIDELINES.md) | Web interface behavior, interaction patterns, desktop data tables, loading/empty/error states, form rules, copy guidelines |
| [FRONTEND-CODING-CONVENTIONS.md](FRONTEND-CODING-CONVENTIONS.md) | TypeScript/React coding style, naming conventions, imports, component responsibilities, comments, dependency governance, testing |

---

## Document Governance Rules

### One Subject, One Document

Each topic has exactly one canonical owner. When you need to add or change a
rule, locate the document that owns that subject and update it there.

**Do not** duplicate a rule across multiple documents. A short cross-reference
with a link is sufficient.

### Conflict Resolution

When documents appear to conflict:

1. Identify which document is the canonical owner of the conflicting rule.
2. Fix or clarify the rule in the canonical owner document.
3. Update any cross-references in other documents if needed.
4. Do **not** create a new document (e.g., `ARCHITECTURE-V2.md`) to override an existing one.

### Forbidden Document Names

Do not create:

- `ARCHITECTURE-V2.md`
- `DESIGN-SYSTEM-FINAL.md`
- `NOTES.md`
- `TEMP.md`
- `NEW-CONVENTIONS.md`
- `SUMMARY.md`

One subject = one canonical document.

---

## Repository Areas

| Area | Purpose |
|------|---------|
| `src/` | Web application source (router, core, features, layouts, shared, assets, styles) |
| `public/` | Static public assets |
| `tests/` | Web test infrastructure (setup, mocks, helpers) |
| `contracts/openapi/` | Backend OpenAPI/service contracts. Inspect before implementing any API integration. |
| `docs/` | This documentation directory |
| `scripts/` | Repository helper scripts |

---

*For the mandatory AI workflow, see [AGENTS.md](../AGENTS.md).*
