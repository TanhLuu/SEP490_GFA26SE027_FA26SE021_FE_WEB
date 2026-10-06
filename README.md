# BizConnect Web Frontend

AI-Powered Multi-Tenant Platform for Smart Management, Communication, and B2B
Trade Promotion in Enterprise Associations in Ho Chi Minh City.

---

## Planned Technology Stack

- React
- Vite
- TypeScript
- TailwindCSS

## Product Actors Supported

- `SUPER_ADMIN`
- `ASSOCIATION_ADMIN`
- Association CUSTOM Staff
- `BUSINESS_OWNER`

## Repository Structure

| Directory | Purpose |
|-----------|---------|
| `src/` | Web application source (router, core, features, layouts, shared, assets, styles) |
| `public/` | Static public assets |
| `tests/` | Web test infrastructure (setup, mocks, helpers) |
| `contracts/` | Backend API contract location (`openapi/`) |
| `docs/` | Web frontend governance documentation |
| `scripts/` | Repository helper scripts |

## Current State

**Initialized (React + Vite + TypeScript + TailwindCSS). Identity & Access phase 1 implemented.**

Only authentication/account foundations exist; no other business feature is implemented yet.
See [docs/AUTH-FLOW.md §9](docs/AUTH-FLOW.md) for the IAM integration and configuration.

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server (copy `.env.example` to `.env.local` first) |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | Static checks |
| `npm test` | Vitest suite (no backend calls) |
| `npm run build` | Production build |

---

## AI and Contributor Start Here

> **Before modifying any Web source code, read:**
>
> **[AGENTS.md](AGENTS.md)**
>
> `AGENTS.md` defines the mandatory implementation workflow, required
> reading order, and before/after coding checklists that all agents and
> contributors must follow.

Do not begin any implementation task without reading `AGENTS.md` first.
