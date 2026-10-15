import { useTenantSite } from '@/core/tenantSite';
import { PageLoader } from '@/shared/ui';
import { AssociationLandingPage } from './AssociationLandingPage';
import { LandingPage } from './LandingPage';

/** `/`: the association's own page on its portal subdomain, otherwise the BizConnect introduction. */
export function HomePage() {
  const portal = useTenantSite();
  if (portal.status === 'loading') return <PageLoader />;
  if (portal.status === 'resolved') return <AssociationLandingPage site={portal.site} />;
  return <LandingPage />;
}
