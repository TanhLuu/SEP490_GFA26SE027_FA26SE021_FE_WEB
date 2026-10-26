import { apiRequest, platformTenantPath } from '@/core/api';
import type {
  SupportCategoryOption,
  SupportHandlerContext,
  SupportTargetPage,
} from '../model/supportRouting';

export type SupportSender = { kind: 'tenant' | 'company'; id: string };
const base = (owner: SupportSender): `/api/${string}` =>
  `/api/${owner.kind === 'tenant' ? 'tenants' : 'companies'}/${encodeURIComponent(owner.id)}/support-requests`;
export const supportRoutingApi = {
  adminOptions: (signal: AbortSignal) =>
    apiRequest<SupportCategoryOption[]>(platformTenantPath('/api/admin/support-requests/options'), {
      authenticated: true,
      signal,
    }),
  options: (owner: SupportSender, signal: AbortSignal) =>
    apiRequest<SupportCategoryOption[]>(platformTenantPath(`${base(owner)}/options`), {
      authenticated: true,
      signal,
    }),
  targets: (
    owner: SupportSender,
    category: string,
    recipientTenantId: string | null,
    page: number,
    signal: AbortSignal,
  ) =>
    apiRequest<SupportTargetPage>(platformTenantPath(`${base(owner)}/targets`), {
      authenticated: true,
      signal,
      query: { category, recipientTenantId: recipientTenantId ?? undefined, page },
    }),
  context: (requestId: string, tenantId: string | undefined, signal: AbortSignal) =>
    apiRequest<SupportHandlerContext>(
      platformTenantPath(
        `/api/${tenantId ? `tenants/${encodeURIComponent(tenantId)}/support-inbox` : 'admin/support-requests'}/${encodeURIComponent(requestId)}/context`,
      ),
      { authenticated: true, signal },
    ),
};
