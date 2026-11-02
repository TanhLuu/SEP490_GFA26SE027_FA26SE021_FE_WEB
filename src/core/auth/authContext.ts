import { createContext, useContext, useSyncExternalStore } from 'react';
import { registerAuthBridge } from '@/core/api';
import { tabSessionStore, type KeyValueStore } from '@/core/storage';
import {
  createIamAccessContextResolver,
  type AccessContextResolver,
  type ScopeCandidateSource,
} from './accessContext';
import { AuthSession } from './authSession';
import { iamSessionApi, type IamSessionApi } from './iamSessionApi';
import { TokenStore } from './tokenStore';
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
  const session = new AuthSession(
    new TokenStore(options.storage ?? tabSessionStore),
    api,
    options.resolveAccessContext ??
      createIamAccessContextResolver(api, options.scopeCandidateSources),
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
