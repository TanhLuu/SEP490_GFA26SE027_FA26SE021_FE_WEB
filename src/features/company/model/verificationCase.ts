import { text, type Row } from '@/shared/types/records';
import type { DocumentRequestDates, DocumentRequestStage } from '@/shared/utils/documentRequest';

import type { VerificationKind, VerificationStatus } from './verification';

/** Most document types one request may ask for (Company-Membership `MaximumRequestedTypes`). */
export const MAX_REQUESTED_TYPES = 10;

/**
 * The company's suspension seen from one request: NONE when it is active; THIS_REQUEST when the request suspended it, so
 * accepting or withdrawing restores it; OTHER when only the Super Admin's restore action ends it.
 */
export type Suspension = 'NONE' | 'THIS_REQUEST' | 'OTHER';

export type Decision = 'approve' | 'reject' | 'withdraw' | 'request-more-info';

export function decidedMessage(decision: Decision, kind: VerificationKind, company: string) {
  const name = company ? ` của ${company}` : '';
  if (decision === 'approve')
    return kind === 'CHANGE_REQUEST'
      ? `Đã duyệt yêu cầu${name}. Thông tin mới đã được áp dụng.`
      : `Đã chấp nhận hồ sơ xác minh lại${name}.`;
  if (decision === 'reject') return `Đã từ chối hồ sơ${name}. Doanh nghiệp sẽ nhận được thông báo.`;
  if (decision === 'withdraw') return `Đã rút yêu cầu xác minh lại${name}.`;
  return `Đã trả hồ sơ${name} về để doanh nghiệp bổ sung.`;
}

const STAGES: Record<VerificationStatus, DocumentRequestStage> = {
  AWAITING_OWNER: 'AWAITING',
  SUBMITTED: 'SUBMITTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
};

/** A case as a request for documents; one returned after a submission waits for a supplement. */
export function caseDates(item: Row): DocumentRequestDates {
  const status = text(item, 'status') as VerificationStatus;
  return {
    stage: status === 'AWAITING_OWNER' && item.submittedAt ? 'SUPPLEMENT' : STAGES[status],
    mandatory: text(item, 'severity') === 'SUSPEND',
    dueAt: text(item, 'dueAt'),
    submittedAt: text(item, 'submittedAt'),
    decidedAt: text(item, 'decidedAt'),
  };
}

export const awaitsDecision = (item: Row) => text(item, 'status') === 'SUBMITTED';
