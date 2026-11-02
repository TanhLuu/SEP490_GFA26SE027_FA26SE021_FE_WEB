# Anonymous association subdomains

Association subdomains are public introduction and news sites. The main BizConnect
host owns account authentication, onboarding and all protected workspaces.

`App` selects the host before importing either application. `PublicPortalApp` owns
only the index, public news list/detail and an unavailable/not-found page. It mounts
`TenantSiteProvider` and `PortalColorScope`, without an auth session/provider,
account bootstrap, refresh, MFA recovery notice or protected routes.
`ApplicationApp` retains the existing main-host session and application router.

Public calls omit credentials and Authorization. Public tenant identity is display
data only. Unknown association hosts cannot fall back to the main login page.
Private paths on a portal show the public not-found page. Return actions use
`tenantHomeHref(null)` and ordinary anchors to preserve the configured base domain,
scheme and port while discarding route/query/hash. No session or account context is
transferred between origins.

Portal login/register/apply branches, sticky signup CTA, main-host portal notices,
portal-based association preselection and workspace host-color branches are removed.
Main workspaces retain default platform colors. Association branding remains visible
on the public site and in the saved public-page preview.

Tenant resolution and article-image effects defer dispatch by one microtask and
check cancellation before sending. React development StrictMode can clean up its
first setup without producing an extra canceled request. Active requests still abort
on cleanup; image MIME validation and blob URL cleanup remain enforced.

No backend endpoint, authorization contract or database schema changes are needed.
Regression evidence: `tests/landing/publicPortal.test.tsx`,
`tests/landing/publicImage.test.tsx`, `tests/shared/portalColors.test.tsx` and the
existing main-host authentication suite. Browser screenshot verification must be
reported separately from jsdom and anonymous HTTP probes.
