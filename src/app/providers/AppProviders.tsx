import type { ReactNode } from 'react';
import { AuthSessionProvider, type AuthSession } from '@/core/auth';
import { RecoveryCodesNotice } from '@/features/auth/components/RecoveryCodesNotice';

export interface AppProvidersProps {
  session: AuthSession;
  children: ReactNode;
}

/** Account/session providers belong only to the main application host. */
export function AppProviders({ session, children }: AppProvidersProps) {
  return (
    <AuthSessionProvider session={session}>
      {children}
      <RecoveryCodesNotice />
    </AuthSessionProvider>
  );
}
