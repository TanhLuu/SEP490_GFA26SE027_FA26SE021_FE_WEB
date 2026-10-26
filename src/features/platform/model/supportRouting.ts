export type SupportChannel = 'AA_TO_SA' | 'BUSINESS_TO_AA' | 'BUSINESS_TO_SA';
export interface SupportCategoryOption {
  code: string;
  label: string;
  channel: SupportChannel;
  objectType:
    | 'ACCOUNT'
    | 'TENANT'
    | 'COMPANY'
    | 'SUBSCRIPTION'
    | 'INVOICE'
    | 'MEMBERSHIP_APPLICATION'
    | 'MEMBERSHIP'
    | 'EVENT'
    | 'NONE';
}
export interface SupportTargetPage {
  items: { id: string; label: string }[];
  page: number;
  hasMore: boolean;
}
export interface SupportOpenAction {
  code: string;
  label: string;
  objectId: string;
  tenantId: string | null;
}
export interface SupportHandlerContext {
  channel: SupportChannel;
  categoryLabel: string;
  relatedObjectId: string | null;
  sourceScreen: string | null;
  occurredAt: string | null;
  actions: SupportOpenAction[];
}
export interface CreateSupportInput {
  category: string;
  subject: string;
  description: string;
  recipientTenantId?: string | null;
  relatedObjectId?: string | null;
  sourceScreen?: string | null;
  occurredAt?: string | null;
}

/** Fixed destinations only. The server checks object ownership and the destination API checks live permissions. */
export function supportActionHref(
  action: SupportOpenAction,
  channel: SupportChannel,
  role: 'SA' | 'AA',
) {
  const id = encodeURIComponent(action.objectId);
  if (role === 'AA' && channel === 'BUSINESS_TO_AA') {
    switch (action.code) {
      case 'ASSOCIATION_INVOICE':
        return `/association/billing/invoices/${id}`;
      case 'ASSOCIATION_APPLICATION':
        return `/association/membership-applications/${id}`;
      case 'ASSOCIATION_MEMBERSHIP':
        return `/association/memberships/${id}`;
      case 'ASSOCIATION_EVENT':
        return `/association/community/events/${id}`;
    }
  }
  if (role === 'SA' && channel !== 'BUSINESS_TO_AA') {
    switch (action.code) {
      case 'ADMIN_ACCOUNT':
        return `/admin/accounts/${id}`;
      case 'ADMIN_TENANT':
        return `/admin/tenants/${id}`;
      case 'ADMIN_COMPANY':
        return `/admin/companies/${id}`;
      case 'ADMIN_COMPANY_REGISTRATION':
        return channel === 'BUSINESS_TO_SA'
          ? `/admin/companies/${id}?tab=associations#registration`
          : null;
      case 'ADMIN_INVOICE':
        return channel === 'AA_TO_SA' ? `/admin/finance/invoices/${id}` : null;
      case 'ADMIN_SUBSCRIPTION':
        return channel === 'AA_TO_SA' && action.tenantId
          ? `/admin/tenants/${encodeURIComponent(action.tenantId)}?tab=billing&subscriptionId=${id}`
          : null;
    }
  }
  return null;
}

export function reportProblemHref(
  area: 'association' | 'business',
  category: string,
  relatedId?: string,
  tenantId?: string,
  sourceScreen?: string,
) {
  const query = new URLSearchParams({ issue: category });
  if (relatedId) query.set('relatedId', relatedId);
  if (tenantId) query.set('associationId', tenantId);
  if (sourceScreen) query.set('source', sourceScreen.split('?')[0] ?? '');
  return `/${area}/support?${query}`;
}
