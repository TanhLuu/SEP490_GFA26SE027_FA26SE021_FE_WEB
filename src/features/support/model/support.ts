export interface CreateSupportInput {
  subject: string;
  description: string;
  recipientTenantId?: string | null;
}

type SupportRole = 'AA' | 'SA' | 'BUSINESS' | 'SYSTEM';

/** Who answers a request: the receiving association, or the platform (Super Admin). */
export function supportReceiverRole(request: { recipientTenantId?: string | null }): SupportRole {
  return request.recipientTenantId ? 'AA' : 'SA';
}

/**
 * Where a sent request stands for the person who sent it: answered (their turn), waiting for the
 * receiver, or closed. `unknown` when the list does not carry the newest reply author.
 */
export type SentSupportState = 'answered' | 'waiting' | 'resolved' | 'unknown';

export function sentSupportState(request: {
  status: string;
  recipientTenantId?: string | null;
  lastAuthorRole?: SupportRole | null;
}): SentSupportState {
  if (request.status === 'RESOLVED') return 'resolved';
  if (request.lastAuthorRole === undefined) return 'unknown';
  return request.lastAuthorRole === supportReceiverRole(request) ? 'answered' : 'waiting';
}

/** The label of a message author as the asking side reads it. */
export function supportAuthorLabel(role: SupportRole, receiverName?: string | null): string {
  if (role === 'SA') return 'BizConnect · Quản trị nền tảng';
  if (role === 'AA') return receiverName || 'Hiệp hội';
  if (role === 'BUSINESS') return 'Doanh nghiệp';
  return 'Hệ thống';
}
