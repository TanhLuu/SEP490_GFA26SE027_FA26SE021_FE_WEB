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

/** AI use of the whole association this month; a figure is null when its service could not be read. */
export interface AiUsage {
  tenantId: string;
  /** Questions of every member; each membership package limits its own members. */
  questionsUsed: number | null;
  analysesUsed: number | null;
  analysesLimit: number | null;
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
  aiThisMonth: (tenantId: string, signal?: AbortSignal) =>
    apiRequest<AiUsage>(`/platform-tenant/api/tenants/${id(tenantId)}/ai-usage`, {
      authenticated: true,
      signal,
    }),
};
