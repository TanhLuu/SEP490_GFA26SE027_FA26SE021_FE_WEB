import { lazy, Suspense } from 'react';
import { appConfig } from './config/env';
import { subdomainOf } from '@/core/tenantSite';
import { PageLoader } from '@/shared/ui';

const ApplicationApp = lazy(() => import('./ApplicationApp'));
const PublicPortalApp = lazy(() => import('./PublicPortalApp'));

/** Public association hosts never bootstrap the account session or application router. */
export function App({
  hostname = window.location.hostname,
  baseDomains = appConfig.tenantBaseDomains,
}: {
  hostname?: string;
  baseDomains?: readonly string[];
}) {
  return (
    <Suspense fallback={<PageLoader />}>
      {subdomainOf(hostname, baseDomains) ? (
        <PublicPortalApp hostname={hostname} baseDomains={baseDomains} />
      ) : (
        <ApplicationApp />
      )}
    </Suspense>
  );
}
