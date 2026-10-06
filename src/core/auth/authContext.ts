import { createContext, useContext, useSyncExternalStore } from 'react';
import { registerAuthBridge } from '@/core/api';
import { tabSessionStore, type KeyValueStore } from '@/core/storage';
import { AuthSession } from './authSession';
import { iamSessionApi, type IamSessionApi } from './iamSessionApi';
import { TokenStore } from './tokenStore';
import type { AuthSnapshot } from './types';

export const AuthSessionContext = createContext<AuthSession | null>(null);

export interface CreateAuthSessionOptions {
  storage?: KeyValueStore;
  api?: IamSessionApi;
}

/**
 * Creates the session and wires it into the HTTP client before any component renders, so no request
 * can run without the token bridge in place.
 */
export function createAuthSession(options: CreateAuthSessionOptions = {}): AuthSession {
  const session = new AuthSession(
    new TokenStore(options.storage ?? tabSessionStore),
    options.api ?? iamSessionApi,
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
