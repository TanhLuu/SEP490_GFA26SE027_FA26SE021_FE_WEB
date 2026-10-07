import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@/styles/global.css';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRouter } from '@/app/router/AppRouter';
import { createAuthSession } from '@/core/auth';
import { approvedRegistrationTenants } from '@/features/associationOnboarding';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root is missing from index.html.');

// Scope references IAM evaluates when the PLATFORM scope does not resolve the account's role.
const session = createAuthSession({ scopeCandidateSources: [approvedRegistrationTenants] });

createRoot(root).render(
  <StrictMode>
    <AppProviders session={session}>
      <AppRouter />
    </AppProviders>
  </StrictMode>,
);
