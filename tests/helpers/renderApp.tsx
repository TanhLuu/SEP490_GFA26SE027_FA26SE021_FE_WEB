import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/router/routes';
import { createAuthSession, type AccessContext } from '@/core/auth';
import { createMemoryStore, type KeyValueStore } from '@/core/storage';
import { TenantSiteContext, type TenantSiteState } from '@/core/tenantSite/tenantSite';

export const SESSION_STORAGE_KEY = 'bizconnect.iam.session';

/** Persisted refresh-token record, as the Web client writes it after login. */
export function persistedSession(store: KeyValueStore, refreshToken = 'test-refresh-persisted') {
  store.set(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      refreshToken,
      refreshTokenExpiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      sessionId: '7f1c9a52-0000-4000-8000-000000000001',
    }),
  );
}

export interface RenderAppOptions {
  storage?: KeyValueStore;
  /** Authoritative access context to inject instead of the IAM PLATFORM-scope resolver. */
  accessContext?: AccessContext;
  /** Optional resolved portal context, independent of the test runner's hostname. */
  tenantSite?: TenantSiteState;
}

/** Renders the real route tree and providers with an isolated session and in-memory storage. */
export function renderApp(initialPath: string, options: RenderAppOptions = {}) {
  const storage = options.storage ?? createMemoryStore();
  const { accessContext, tenantSite } = options;
  const session = createAuthSession({
    storage,
    resolveAccessContext: accessContext ? async () => accessContext : undefined,
  });
  const router = createMemoryRouter(appRoutes, { initialEntries: [initialPath] });
  const user = userEvent.setup();
  const view = render(
    <AppProviders session={session}>
      {tenantSite ? (
        <TenantSiteContext.Provider value={tenantSite}>
          <RouterProvider router={router} />
        </TenantSiteContext.Provider>
      ) : (
        <RouterProvider router={router} />
      )}
    </AppProviders>,
  );
  return { ...view, user, router, session, storage };
}
