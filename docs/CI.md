# Web continuous integration

`.github/workflows/web-ci.yml` runs on pull requests, pushes to
`feature/integration_FrontendCoreExperiences`, main/develop, and manual dispatch.

Ubuntu 24.04 uses Node 24 and the tracked package-lock.json:
npm ci -> npm run lint -> npm run typecheck -> npm test -- --maxWorkers=2 -> npm run build.

The worker limit applies to the complete Vitest suite; it does not filter, skip,
retry or suppress failures. It bounds parallel UI work on shared runners. Local
validation observed one navigation wait timeout with unrestricted concurrency;
the complete suite passed with two workers. React Router HydrateFallback and
Vite chunk-size warnings remain visible; this task does not change application code.

Tests use controlled backend responses. CI requires no backend credentials.
The workflow uses read-only repository permissions and does not deploy or
publish an image. No Dockerfile/Compose deployment is currently tracked here.
**CD: NOT CONFIGURED**. Production build output is not committed.