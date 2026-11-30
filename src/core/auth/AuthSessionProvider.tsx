import { useEffect, type ReactNode } from 'react';
import { AuthSessionContext } from './authContext';
import type { AuthSession } from './authSession';

export interface AuthSessionProviderProps {
  session: AuthSession;
  children: ReactNode;
}

export function AuthSessionProvider({ session, children }: AuthSessionProviderProps) {
  useEffect(() => {
    const unsubscribe = session.synchronizeTabs();
    void session.bootstrap();
    return unsubscribe;
  }, [session]);

  return <AuthSessionContext.Provider value={session}>{children}</AuthSessionContext.Provider>;
}
