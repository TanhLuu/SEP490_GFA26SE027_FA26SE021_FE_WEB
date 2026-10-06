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
| `npm run dev` | Vite dev server at http://localhost:5173 |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | Static checks |
| `npm test` | Vitest suite (no backend calls) |
| `npm run build` | Production build |

### Run locally

1. Start the Backend: API Gateway on `https://localhost:5000` and IAM on `https://localhost:5100`
   (see the Backend service READMEs). Check `https://localhost:5000/iam/health` returns 200.
   First time on a machine: `dotnet dev-certs https --trust`.
2. `npm install`, then `npm run dev`, and open http://localhost:5173.
   The dev server proxies `/iam` to `https://localhost:5000` by default. To use another Gateway,
   copy `.env.example` to `.env.local`, edit `VITE_DEV_GATEWAY_PROXY_TARGET`, and restart
   `npm run dev`.
3. Running the dev server in Docker instead of a local Node install:

   ```powershell
   docker run --rm -it --name bizconnect-web-dev --add-host=host.docker.internal:host-gateway -p 5173:5173 `
     -e VITE_DEV_GATEWAY_PROXY_TARGET=https://host.docker.internal:5000 `
     -v "${PWD}:/app" -v bizconnect-web-node-modules:/app/node_modules -w /app node:22 `
     sh -c "npm ci && npx vite --host 0.0.0.0 --port 5173 --strictPort"
   ```

Troubleshooting `POST /iam/api/auth/login` in the browser:

| Status | Meaning |
|--------|---------|
| 404 | The dev proxy is off: restart `npm run dev` (Vite only reads env files at start-up) |
| 502 | The proxy cannot reach the Gateway: wrong `http`/`https`, or the Gateway is not running |
| 401 `INVALID_CREDENTIALS` | Connected; wrong email or password |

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
