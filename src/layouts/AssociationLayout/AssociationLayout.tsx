import { tenantNavigation } from '@/features/tenant';
import { ApplicationShell } from '../ApplicationShell';

/**
 * ASSOCIATION_ADMIN application area (`/association/*`). Every section operates the tenant IAM
 * resolved for the session; Platform still checks live permission and tenant state per request.
 */
export function AssociationLayout() {
  return <ApplicationShell areaLabel="Hiệp hội" navigation={tenantNavigation} />;
}
