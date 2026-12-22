import { text, type Row } from '@/shared/types/records';
import type { DocumentRequestDates, DocumentRequestStage } from '@/shared/utils/documentRequest';
import type { DecisionConsequence } from '@/shared/utils/decisionConsequence';

import type { VerificationKind, VerificationStatus } from './verification';

/** Most document types one request may ask for (Company-Membership `MaximumRequestedTypes`). */
export const MAX_REQUESTED_TYPES = 10;

/** What each decision would do now (Company-Membership `VerificationConsequences`); null when it cannot be made. */
export interface CaseConsequences {
  approve: DecisionConsequence | null;
  requestMoreInfo: DecisionConsequence | null;
  /** When the document list is changed: with mandatory documents in it, or with optional ones only. */
  requestMoreInfoMandatory: DecisionConsequence | null;
  requestMoreInfoOptional: DecisionConsequence | null;
  reject: DecisionConsequence | null;
  withdraw: DecisionConsequence | null;
}

export type Decision = 'approve' | 'reject' | 'withdraw' | 'request-more-info';

export function decidedMessage(
  decision: Decision,
  kind: VerificationKind,
  company: string,
  selfSubmitted = false,
) {
  const name = company ? ` của ${company}` : '';
  if (decision === 'approve')
    return kind === 'CHANGE_REQUEST'
      ? `Đã duyệt yêu cầu${name}. Thông tin mới đã được áp dụng.`
      : selfSubmitted
        ? `Đã duyệt giấy tờ tự bổ sung${name}.`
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
