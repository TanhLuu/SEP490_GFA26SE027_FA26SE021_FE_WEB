# BizConnect Web Frontend — Architecture

| Attribute | Value |
|-----------|-------|
| **Architecture status** | FROZEN BASELINE |
| **Runtime implementation status** | NOT YET INITIALIZED |

> This document is the canonical owner of: Web code organization, folder
> responsibilities, dependency direction, simple vs complex feature structure,
> and architecture evolution policy.
>
> For actor/role rules, see [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md).
> For backend communication, see [API-CONVENTIONS.md](API-CONVENTIONS.md).

---

## 1. Repository Overview

BizConnect Web Frontend is a dedicated repository (`SEP490_GFA26SE027_FA26SE021_FE_WEB`)
housing the Web application for the BizConnect platform.

| Application | Technology (Planned) | Status |
|-------------|----------------------|--------|
| Web Application | React + Vite + TypeScript + TailwindCSS | **NOT YET INITIALIZED** |

The Web application is completely independent of the Mobile application.
The repository root itself is the Web application root — there is no `web/`
wrapper directory.

---

## 2. Architectural Approach

### Feature-First Architecture + Selective Clean Architecture

BizConnect Web Frontend uses **feature-first architecture** as the primary
organizing principle, combined with **selective Clean Architecture** applied
only where the complexity of a specific feature genuinely justifies it.

```
Feature-first
+
Clean Architecture only where actual complexity justifies it
+
Centralized technical infrastructure (src/core/)
+
Generic reusable UI (src/shared/)
+
Role-based navigation/layouts (src/layouts/)
+
Backend-authoritative security
```

> **Clean Architecture is a tool, not a folder-count objective.**
>
> Do not create empty architecture layers (`domain/`, `application/`,
> `infrastructure/`) simply to make the project look more architectural.
> Simple features may remain simple. Complex features may later introduce
> layers when genuinely needed.

---

## 3. Web Repository Structure

```
SEP490_GFA26SE027_FA26SE021_FE_WEB/
│
├── AGENTS.md                  ← Mandatory AI/agent entry point
├── README.md                  ← Web repository overview
├── .gitignore
│
├── src/                       ← Web application source root
│   ├── app/                   ← Bootstrap, providers, routing, config
│   │   ├── router/
│   │   ├── providers/
│   │   └── config/
│   │
│   ├── core/                  ← Application-wide technical infrastructure
│   │   ├── api/               ← Central HTTP client, authorization injection
│   │   ├── auth/              ← Session management, token refresh
│   │   ├── permissions/       ← Effective permission evaluation
│   │   ├── storage/           ← Browser storage abstraction
│   │   └── errors/            ← Application error normalization
│   │
│   ├── features/              ← Business domain features (feature-first)
│   │   ├── auth/
│   │   ├── account/
│   │   ├── landing/           ← Public BizConnect introduction at `/`
│   │   ├── platform/          ← Platform administration (SUPER_ADMIN)
│   │   ├── association/       ← Association management
│   │   ├── company/           ← Company profile & settings
│   │   ├── membership/        ← Member lifecycle & applications
│   │   ├── event/             ← Event management & registration
│   │   ├── networking/        ← B2B networking
│   │   ├── payment/           ← Payment processing & history
│   │   ├── notification/      ← Notification center
│   │   ├── ai/                ← AI-powered features
│   │   └── insights/          ← Analytics & insights
│   │
│   ├── layouts/               ← Product surface navigation shells
│   │   ├── PublicLayout/      ← Unauthenticated routes
│   │   ├── SuperAdminLayout/  ← SUPER_ADMIN surface
│   │   ├── AssociationLayout/ ← ASSOCIATION_ADMIN & Custom Staff surface
│   │   └── BusinessLayout/    ← BUSINESS_OWNER surface
│   │
│   ├── shared/                ← Generic reusable UI & utilities (no domain rules)
│   │   ├── ui/                ← Generic UI components
│   │   ├── hooks/             ← Generic reusable hooks
│   │   ├── utils/             ← Utility functions
│   │   ├── validation/        ← Reusable validators
│   │   ├── constants/         ← Shared constants
│   │   ├── types/             ← Shared TypeScript types
│   │   └── design/            ← Token helpers & theme utilities
│   │
│   ├── assets/                ← Static images, icons
│   └── styles/                ← Global CSS & future runtime tokens
│
├── public/                    ← Public static assets
│
├── tests/                     ← Web test suites
│   ├── setup/
│   ├── mocks/
│   └── helpers/
│
├── contracts/
│   └── openapi/               ← Backend API contracts (inspect before integrating)
│
├── docs/                      ← Canonical governance documentation
└── scripts/                   ← Repository helper scripts
```

---

## 4. Folder Responsibilities

### `src/app/`

Application bootstrap, providers, routing configuration, and environment/application config.

- **router/** — Route definitions and route-guard setup (when initialized)
- **providers/** — Application-level React context providers and state setup
- **config/** — Environment variable access, application-wide constants

Business logic must NOT live here.

### `src/core/`

Application-wide **technical infrastructure**. These are generic platform-level concerns, not business features.

| Subfolder | Responsibility |
|-----------|----------------|
| `api/` | Central HTTP client, request configuration, authorization injection |
| `auth/` | Authentication session management, token storage/refresh |
| `permissions/` | Effective permission evaluation, permission-guard utilities |
| `storage/` | Browser storage abstraction |
| `errors/` | Application-wide error types and error normalization |

> `core/` must NOT become a business-logic dumping ground. If functionality is specific to a business feature (e.g., membership status rules), it belongs in `features/`, not `core/`.

### `src/features/`

Business domain features, organized by **business domain** (not by role).

**Feature-First Rule:** Features are organized by business domain. Role affects which UI surfaces and actions are visible, but does NOT create duplicate feature folders.

**Correct:**
```
src/features/event/         ← one event feature for all authorized actors
```

**Incorrect:**
```
src/features/super-admin/event/
src/features/association-admin/event/
src/features/business-owner/event/
```

### `src/layouts/`

Major product surface shells providing navigation chrome and page structure.

| Layout | Used By |
|--------|---------|
| `PublicLayout/` | Unauthenticated routes (landing, login, registration) |
| `SuperAdminLayout/` | `SUPER_ADMIN` product surface |
| `AssociationLayout/` | `ASSOCIATION_ADMIN` and Association Custom Staff |
| `BusinessLayout/` | `BUSINESS_OWNER` product surface |

Layouts control navigation, sidebar, header, and overall page chrome. They do NOT contain business domain logic.

### `src/shared/`

Generic, **reusable UI components and utilities with no business-specific behavior**.

| Subfolder | Responsibility |
|-----------|----------------|
| `ui/` | Generic presentational components (buttons, inputs, cards, tables, etc.) |
| `hooks/` | Generic reusable React hooks |
| `utils/` | Pure utility functions |
| `validation/` | Reusable validation helpers |
| `constants/` | Truly shared application-wide constants |
| `types/` | Shared TypeScript types and interfaces |
| `design/` | Design token references and theme utilities |

> `shared/` must NOT contain business logic. A component that knows about membership status or association rules does not belong in `shared/`.

### `src/styles/`

Global CSS/styling and future runtime design token files.

Planned future token files (NOT YET CREATED):
```
src/styles/
├── tokens.css      ← CSS custom properties from design tokens
├── global.css      ← Global reset and base styles
└── (theme files as needed)
```

---

## 5. Web Dependency Direction

### Complex Feature (When Justified)

When a Web feature is complex enough to warrant Clean Architecture layers, the dependency direction is:

```
presentation
      ↓
application
      ↓
domain
```

```
infrastructure
      ↓
application / domain
```

**Web domain layer rules:**

The domain layer must NOT depend on:
- React or any React hook/API
- React Router
- Any HTTP client library
- Browser storage APIs
- Tailwind or any CSS framework
- Component libraries

Domain contains pure business rules and models only.

### Simple Feature

A simple feature may instead use a smaller, cohesive structure:
```
features/some-simple-feature/
├── api/             ← service calls
├── model/           ← types/interfaces
└── presentation/    ← components & pages
```
Do not create architectural layers purely for appearance.

---

## 6. Role Is Not a Feature

Role affects:
- Route availability
- Navigation display
- Layout selection
- Visible actions and UI elements
- Permission checks

Role does **not** create duplicate implementations of the same business feature. For example, Event is one feature. It does not become multiple features because multiple actor groups interact with events.

Role-specific visibility is handled at the presentation layer through:
- Route guards
- Permission checks
- Conditional rendering based on effective permissions

See [ROLE-PERMISSION-MATRIX.md](ROLE-PERMISSION-MATRIX.md) for the actor model.

---

## 7. `contracts/openapi/`

This directory is the designated location for backend API contracts:
- OpenAPI/Swagger specification files
- Service integration documents

**Rule:** Before implementing any API integration, a coding agent must inspect `contracts/openapi/` for the relevant service contract. If no contract exists for the required service, the agent must stop and report the missing dependency rather than guessing.

---

## 8. Test Placement

| Test Type | Location |
|-----------|----------|
| Unit / Component | Co-located `*.test.tsx` / `*.test.ts` or `tests/` |
| Setup / Test infrastructure | `tests/setup/` |
| Mock data / handlers | `tests/mocks/` |
| Test helpers / utils | `tests/helpers/` |

Tests must NOT call the production backend. See [FRONTEND-CODING-CONVENTIONS.md](FRONTEND-CODING-CONVENTIONS.md) for testing guidelines.

---

## 9. Architecture Evolution Policy

This architecture baseline is frozen. Future agents and contributors may evolve the architecture only under these conditions:

1. The evolution is explicitly requested by the project team.
2. The change is documented in the relevant canonical document before implementation.
3. Existing patterns are not silently replaced without an explicit decision.

**Do not** invent new top-level folders, redesign the feature organization, or introduce competing patterns without an explicit architecture decision.
