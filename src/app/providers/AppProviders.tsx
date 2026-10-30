import type { ReactNode } from 'react';
import { AuthSessionProvider, type AuthSession } from '@/core/auth';
import { RecoveryCodesNotice } from '@/features/auth/components/RecoveryCodesNotice';
import { TenantSiteProvider } from '@/core/tenantSite';

export interface AppProvidersProps {
  session: AuthSession;
  children: ReactNode;
}

/** Cross-cutting providers: the auth session and the association portal of the current host. */
export function AppProviders({ session, children }: AppProvidersProps) {
  return (
    <AuthSessionProvider session={session}>
      <TenantSiteProvider>{children}</TenantSiteProvider>
      <RecoveryCodesNotice />
    </AuthSessionProvider>
  );
}
