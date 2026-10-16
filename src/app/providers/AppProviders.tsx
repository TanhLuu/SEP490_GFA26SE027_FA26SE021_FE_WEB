import type { ReactNode } from 'react';
import { AuthSessionProvider, type AuthSession } from '@/core/auth';
import { RecoveryCodesNotice } from '@/features/auth/components/RecoveryCodesNotice';

export interface AppProvidersProps {
  session: AuthSession;
  children: ReactNode;
}

/** Cross-cutting providers. Only the auth session is app-wide today; add others here deliberately. */
export function AppProviders({ session, children }: AppProvidersProps) {
  return (
    <AuthSessionProvider session={session}>
      {children}
      <RecoveryCodesNotice />
    </AuthSessionProvider>
  );
}