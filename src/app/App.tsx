import { lazy, Suspense } from 'react';
import { appConfig } from '@/core/config/env';
import { subdomainOf } from '@/core/tenantSite/tenantSite';
import { PageLoader } from '@/shared/ui/PageLoader';

const ApplicationApp = lazy(() => import('./ApplicationApp'));
const PublicPortalApp = lazy(() => import('./PublicPortalApp'));

/** Public association hosts never initialize the account session or application routes. */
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
