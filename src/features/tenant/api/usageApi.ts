import { apiRequest, communityEventPath } from '@/core/api';

export interface MembershipQuotaUsage {
  tenantId: string;
  code: 'ACTIVE_MEMBERS';
  active: number;
  reserved: number;
  usageValue: number;
  limitValue: number | null;
}

export interface EventQuotaUsage {
  tenantId: string;
  code: 'EVENTS_PER_MONTH';
  usageValue: number;
  limitValue: number | null;
  periodStart: string;
  periodEnd: string;
}

const id = encodeURIComponent;

/** Current consumption of the association's quotas, as counted by each owning service. */
export const usageApi = {
  activeMembers: (tenantId: string, signal?: AbortSignal) =>
    apiRequest<MembershipQuotaUsage>(
      `/company-membership/api/association/tenants/${id(tenantId)}/memberships/quota-usage`,
      { authenticated: true, signal },
    ),
  eventsThisMonth: (tenantId: string, signal?: AbortSignal) =>
    apiRequest<EventQuotaUsage>(communityEventPath(tenantId, '/events/quota-usage'), {
      authenticated: true,
      signal,
    }),
};
