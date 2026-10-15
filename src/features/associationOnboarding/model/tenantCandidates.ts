import { apiRequest, platformTenantPath } from '@/core/api';
import type { ScopeCandidate, ScopeCandidateSource } from '@/core/auth';
import type {
  AssociationRegistration,
  AssociationRegistrationListItem,
  PagedResponse,
} from '@/features/platform';

/** Upper bound of assigned registrations inspected during sign-in. */
const MAX_ESTABLISHED = 5;

/**
 * The tenant created from the caller's own ESTABLISHED association registration is the only TENANT
 * reference the Web client can discover (the account is the administrator assigned by Super Admin).
 * IAM still decides: the resolver accepts the tenant only when IAM reports ASSOCIATION_ADMIN for it.
 *
 * `replayOnUnauthorized: false`: a Platform authentication failure during discovery must not end
 * the IAM session that was just established.
 */
export const assignedAssociationTenants: ScopeCandidateSource = async () => {
  const page = await apiRequest<PagedResponse<AssociationRegistrationListItem>>(
    platformTenantPath('/api/association-registrations/mine/page'),
    { authenticated: true, query: { page: 1, pageSize: 50 }, replayOnUnauthorized: false },
  );
  const assigned = page.items
    .filter((item) => item.status === 'ESTABLISHED')
    .slice(0, MAX_ESTABLISHED);
  const candidates: ScopeCandidate[] = [];
  for (const item of assigned) {
    const detail = await apiRequest<AssociationRegistration>(
      platformTenantPath(
        `/api/association-registrations/${encodeURIComponent(item.associationRegistrationId)}`,
      ),
      { authenticated: true, replayOnUnauthorized: false },
    );
    if (detail.approvedTenantId) {
      candidates.push({ scopeType: 'TENANT', scopeId: detail.approvedTenantId });
    }
  }
  return candidates;
};
