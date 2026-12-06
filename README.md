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
| `contracts/` | Backend API contract location (`openapi/`) |
| `scripts/` | Repository helper scripts |

## Current State

**Initialized (React + Vite + TypeScript + TailwindCSS). Identity & Access phase 1 implemented.**

Only authentication/account foundations exist; no other business feature is implemented yet.

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server at http://localhost:5173 |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | Static checks |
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

## Public homepage and SEO

`npm run build` also renders the public marketing content into `dist/marketing.html` without
calling APIs or loading an account session. The content and FAQ are shared with the React page.
`dist/index.html` remains the application/association SPA shell.

In the existing Nginx image, `deploy/40-bizconnect-config.sh` uses
`BIZCONNECT_TENANT_BASE_DOMAINS` to select the apex hosts that serve the marketing document at `/`.
The first configured base domain supplies its HTTPS canonical and social-preview origin.
Association subdomains retain their own page and client metadata, never the platform canonical.
Without configured apex domains, the server keeps serving the SPA shell.

Nginx serves real `robots.txt` and `sitemap.xml` responses; the sitemap currently lists the
public homepage on the requested host. It does not enumerate dynamic news articles.
Private routes receive `X-Robots-Tag: noindex, nofollow`; client navigation also updates metadata.
The Vite development server (`scripts/devCrawlerPolicy.ts`) disallows crawling and marks every
response `noindex` deliberately.
The PNG preview is 1200 × 630; its editable source is `public/brand/bizconnect-social.svg`.

## AI and Contributor Start Here

> **Before modifying any Web source code, read:**
>
> **[AGENTS.md](AGENTS.md)**
>
> `AGENTS.md` defines the mandatory implementation workflow, required
> reading order, and before/after coding checklists that all agents and
> contributors must follow.

Do not begin any implementation task without reading `AGENTS.md` first.
