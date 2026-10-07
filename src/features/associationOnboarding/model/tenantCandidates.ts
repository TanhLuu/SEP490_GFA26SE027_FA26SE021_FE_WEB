import { apiRequest, platformTenantPath } from '@/core/api';
import type { ScopeCandidate, ScopeCandidateSource } from '@/core/auth';
import type {
  AssociationRegistration,
  AssociationRegistrationListItem,
  PagedResponse,
} from '@/features/platform';

/** Upper bound of approved registrations inspected during sign-in. */
const MAX_APPROVED = 5;

/**
 * The tenant created from the caller's own APPROVED association registration is the only TENANT
 * reference the Web client can discover (an ASSOCIATION_ADMIN is always the original applicant).
 * IAM still decides: the resolver accepts the tenant only when IAM reports ASSOCIATION_ADMIN for it.
 *
 * `replayOnUnauthorized: false`: a Platform authentication failure during discovery must not end
 * the IAM session that was just established.
 */
export const approvedRegistrationTenants: ScopeCandidateSource = async () => {
  const page = await apiRequest<PagedResponse<AssociationRegistrationListItem>>(
    platformTenantPath('/api/association-registrations/mine/page'),
    { authenticated: true, query: { page: 1, pageSize: 50 }, replayOnUnauthorized: false },
  );
  const approved = page.items.filter((item) => item.status === 'APPROVED').slice(0, MAX_APPROVED);
  const candidates: ScopeCandidate[] = [];
  for (const item of approved) {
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
