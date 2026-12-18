import { applicationApi } from '@/features/membership';
import { billingApi, legalApi } from '@/features/platform';
import { sentSupportState, supportApi } from '@/features/support';
import { tenantPaths } from '@/features/tenant';

type Loader = (signal: AbortSignal) => Promise<number | boolean>;

/**
 * Association sidebar counts, keyed by menu path: the same sources as the overview's "Việc cần làm".
 * Paying the platform plan and answering the platform's legal request are the Association Admin's,
 * so staff never load them; the layout keeps only the items a person can open.
 */
export function associationNavCounts(tenantId: string, admin: boolean): Record<string, Loader> {
  const counts: Record<string, Loader> = {
    '/association/memberships?tab=applications': async (signal) => {
      const page = await applicationApi.list<{ total?: number; totalCount?: number }>(
        { association: true, scopeId: tenantId },
        { status: 'SUBMITTED', page: 1, pageSize: 1 },
        signal,
      );
      return page.total ?? page.totalCount ?? 0;
    },
    [`${tenantPaths.support}?tab=received`]: async (signal) =>
      (
        await supportApi.associationSupportInbox(tenantId, { page: 1, pageSize: 50 }, signal)
      ).items.filter((request) => request.status !== 'RESOLVED').length,
    // Requests the platform answered: the association's turn to reply.
    [`${tenantPaths.support}?tab=sent`]: async (signal) =>
      (
        await supportApi.tenantSupportRequests(tenantId, { page: 1, pageSize: 50 }, signal)
      ).items.filter((request) => sentSupportState(request) === 'answered').length,
  };
  if (!admin) return counts;
  counts[tenantPaths.subscription] = async (signal) =>
    (
      await billingApi.subscriptionInvoices(
        { iamScopeType: 'TENANT', iamScopeId: tenantId },
        tenantId,
        undefined,
        signal,
      )
    ).items.filter((invoice) => invoice.status === 'ISSUED').length;
  // A dot, not a number: the platform asked for documents and the association has not sent them yet.
  counts[tenantPaths.legalDocuments] = async (signal) => {
    const item = (await legalApi.get({ kind: 'tenant', tenantId }, signal)).current?.verification;
    return (
      item?.kind === 'REVERIFICATION' &&
      (item.status === 'DRAFT' || item.status === 'NEED_MORE_INFO')
    );
  };
  return counts;
}
