import { row, text, type Row } from '@/shared/types/records';

import { type VerificationKind } from './verification';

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

export const awaitsDecision = (item: Row) =>
  text(item, 'status') === 'SUBMITTED' || text(item, 'status') === 'UNDER_REVIEW';

/** The verification case inside an owner's case view. */
export const caseOf = (view: Row) => row(view.case);
