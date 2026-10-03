# BizConnect Web Frontend — Coding Conventions

| Attribute | Value |
|-----------|-------|
| **Coding standard** | FROZEN BASELINE |
| **Application source** | NOT YET INITIALIZED |

> This document is the canonical owner of: Web TypeScript and React coding
> style, naming conventions, imports, component responsibilities, comments,
> dependency governance, and testing conventions.
>
> For folder organization, see [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md).
> For design token usage, see [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).

---

## 1. General Principles

- Write **readable, predictable code over clever code**.
- Functions and modules should be **cohesive** with one clear responsibility.
- Do NOT perform unrelated refactoring during a focused feature task.
- Comments explain **why**, not what.
- No secrets, API keys, tokens, or connection strings in committed code.
- No hard-coded API hosts or direct microservice URLs inside features.
- No random hard-coded hex colors or arbitrary pixel spacings. Use design tokens.
- No invented backend contracts. Always inspect `contracts/openapi/`.

---

## 2. TypeScript and Naming Conventions

### Strict TypeScript

- Strict mode enabled (`"strict": true`).
- Avoid `any`. Prefer `unknown` combined with type narrowing / validation.
- Do not use `@ts-ignore` or `@ts-nocheck` as routine problem solving. Fix the type.

### Naming Table

| Artifact | Convention | Examples |
|----------|------------|---------|
| React Component | PascalCase | `MembershipListPage.tsx`, `MemberStatusBadge.tsx` |
| Custom Hook | `useXxx` (camelCase) | `useMemberships.ts`, `useCurrentAccount.ts` |
| Function / Helper | camelCase | `getMemberships()`, `mapMembershipResponse()` |
| Type / Interface | PascalCase | `Membership`, `MembershipResponseDto`, `MembershipFilter` |
| Global Constant | SCREAMING_SNAKE_CASE | `MAX_RETRY_COUNT`, `DEFAULT_PAGE_SIZE` |
| CSS Class (Tailwind) | kebab-case / Tailwind utilities | `bg-blue-600 text-white rounded-lg` |

---

## 3. Web Component Responsibility

| Level | Folder | Responsibility |
|-------|--------|----------------|
| **Page Component** | `src/features/<feature>/pages/` | Route orchestration: data fetching, loading/empty/error state management, layout composition. |
| **Feature Component** | `src/features/<feature>/components/` | Domain-specific UI: receives data as props or uses feature hooks. |
| **Layout Shell** | `src/layouts/<Layout>/` | Navigation chrome, sidebar, header, role-based container. |
| **Shared UI Component** | `src/shared/ui/` | Generic presentational: buttons, inputs, modals. ZERO domain or API awareness. |

**Rules:**
- Generic presentational components (`src/shared/ui/`) must NEVER call API services or inspect IAM roles.
- Page components coordinate, but complex business logic should be extracted into hooks or service modules.

---

## 4. Imports and Paths

- Avoid deep relative paths (e.g., `../../../../core/api`).
- Use configured root aliases once initialized:
  - `@/app/...`
  - `@/core/...`
  - `@/features/...`
  - `@/layouts/...`
  - `@/shared/...`
  - `@/styles/...`
- Use barrel `index.ts` files **only at major module boundaries** (e.g., `src/features/event/index.ts`). Do NOT create barrel files in every subfolder.

---

## 5. Comments

### Good Comments
```typescript
// Frontend guards improve UX; backend authorization remains authoritative.
// Custom role codes are dynamic tenant data and must not be used as hard-coded authorization flags.
// Debounce search input to prevent saturating the API Gateway during typing.
```

### Bad Comments
```typescript
// Render table
// Call API
// Set state to true
```

---

## 6. UI Framework & Dependency Governance

> **Do NOT add a UI component framework (MUI, Ant Design, Chakra, shadcn/ui,
> Bootstrap, etc.) without an explicit, deliberate architecture decision.**

TailwindCSS is the planned utility CSS framework.

Before adding any new dependency to `package.json` (when initialized), verify:
1. Can the existing stack solve this problem cleanly?
2. Is the library actively maintained and secure?
3. Does it duplicate an existing package?
4. Does it introduce architecture coupling or bundle bloat?
5. Is it justified beyond a single minor convenience?

---

## 7. Testing Conventions

- Test **behavior and important invariants**, not trivial implementation details.
- Unit and integration tests reside in `tests/` or co-located `*.test.tsx` / `*.test.ts`.
- Never call the production backend during automated tests; use mocks (`tests/mocks/`).

---

## 8. Prohibited Practices

| Prohibited Action | Reason |
|-------------------|--------|
| Guessing endpoint paths or DTO shapes | Always inspect real contracts in `contracts/openapi/`. |
| Hard-coding custom role codes for permission checks | Custom roles are tenant-owned data. |
| Implementing a multi-role switcher | One account = at most one active role globally. |
| Organizing features by role (`features/super-admin/`) | Architecture is strictly feature-first. |
| Inventing CSS frameworks | Tailwind is planned; other libraries require explicit approval. |
