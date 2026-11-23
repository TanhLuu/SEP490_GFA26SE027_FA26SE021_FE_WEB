import { AppProviders } from './providers/AppProviders';
import { AppRouter } from './router/AppRouter';
import { createAuthSession } from '@/core/auth';
import { assignedAssociationTenants } from '@/features/associationOnboarding';

const session = createAuthSession({ scopeCandidateSources: [assignedAssociationTenants] });

export default function ApplicationApp() {
  return (
    <AppProviders session={session}>
      <AppRouter />
    </AppProviders>
  );
}
