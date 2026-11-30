import { createContext, useContext, useSyncExternalStore } from 'react';
import { registerAuthBridge } from '@/core/api';
import { authSessionStore, tabSessionStore, type KeyValueStore } from '@/core/storage';
import {
  createIamAccessContextResolver,
  type AccessContextResolver,
  type ScopeCandidateSource,
} from './accessContext';
import { AuthSession } from './authSession';
import { createAuthTabCoordinator, type AuthTabCoordinator } from './authTabCoordinator';
import { iamSessionApi, type IamSessionApi } from './iamSessionApi';
import { PERSISTED_SESSION_KEY, TokenStore } from './tokenStore';
import type { AuthSnapshot } from './types';

export const AuthSessionContext = createContext<AuthSession | null>(null);
const SIGNED_OUT_SNAPSHOT: AuthSnapshot = {
  status: 'unauthenticated',
  account: null,
  accessContext: { status: 'unresolved' },
  pendingChallenge: null,
  recoveryCodes: null,
  signedOutReason: null,
};
const noAuthSubscription = () => () => {};
const signedOutSnapshot = () => SIGNED_OUT_SNAPSHOT;

export interface CreateAuthSessionOptions {
  storage?: KeyValueStore;
  coordinator?: AuthTabCoordinator;
  api?: IamSessionApi;
  /** Overrides access-context resolution (tests inject authoritative contexts here). */
  resolveAccessContext?: AccessContextResolver;
  /** Feature-provided scope references that IAM evaluates when PLATFORM does not resolve. */
  scopeCandidateSources?: readonly ScopeCandidateSource[];
}

/**
 * Creates the session and wires it into the HTTP client before any component renders, so no request
 * can run without the token bridge in place.
 */
export function createAuthSession(options: CreateAuthSessionOptions = {}): AuthSession {
  const api = options.api ?? iamSessionApi;
  // Old tab-local refresh tokens may already have been rotated by another tab. Do not migrate them.
  if (!options.storage) tabSessionStore.remove(PERSISTED_SESSION_KEY);
  const session = new AuthSession(
    new TokenStore(options.storage ?? authSessionStore),
    api,
    options.resolveAccessContext ??
      createIamAccessContextResolver(api, options.scopeCandidateSources),
    options.coordinator ?? createAuthTabCoordinator(),
  );
  registerAuthBridge(session);
  return session;
}

export function useAuthSession(): AuthSession {
  const session = useContext(AuthSessionContext);
  if (!session) throw new Error('useAuthSession must be used inside AuthSessionProvider.');
  return session;
}

/** Current authentication snapshot; re-renders on every session change. */
export function useAuth(): AuthSnapshot {
  const session = useAuthSession();
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}

/** Public association pages may render without creating or bootstrapping an account session. */
export function useOptionalAuth(): AuthSnapshot {
  const session = useContext(AuthSessionContext);
  return useSyncExternalStore(
    session?.subscribe ?? noAuthSubscription,
    session?.getSnapshot ?? signedOutSnapshot,
    session?.getSnapshot ?? signedOutSnapshot,
  );
}
