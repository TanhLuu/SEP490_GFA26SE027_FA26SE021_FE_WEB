import { apiRequest } from '@/core/api';
import { associationPath } from '../model/membershipContracts';
export interface MembershipQuotaUsage {
  tenantId: string;
  code: 'ACTIVE_MEMBERS';
  active: number;
  reserved: number;
  usageValue: number;
  limitValue: number | null;
}
export const membershipQuotaApi = {
  usage: (tenantId: string, signal?: AbortSignal) =>
    apiRequest<MembershipQuotaUsage>(`${associationPath(tenantId)}/memberships/quota-usage`, {
      authenticated: true,
      signal,
    }),
};
