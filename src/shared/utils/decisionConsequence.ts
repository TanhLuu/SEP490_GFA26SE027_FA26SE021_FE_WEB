import { DOCUMENT_REQUEST_DAYS } from './documentRequest';

/** Whether the company or association can operate once the decision is made; the service computes it. */
export type StandingAfter =
  | 'UNCHANGED'
  | 'NOT_ACTIVATED'
  | 'SUSPENDED'
  | 'RESTORED'
  | 'STILL_SUSPENDED'
  | 'SUSPENDED_BY_ADMIN'
  | 'SUSPENDED_BY_REQUEST';

/** What the company or association has to do after the decision. */
export type NextStep =
  | 'DONE'
  | 'CAN_PURCHASE'
  | 'CLOSED'
  | 'MAY_RESUBMIT'
  | 'NEW_REQUEST'
  | 'ASKED_AGAIN'
  | 'RETURNED'
  | 'RETURNED_MANDATORY'
  | 'RETURNED_OPTIONAL'
  | 'RETURNED_REPLACED';

/** `code` goes back with the decision; when it is no longer true, the service does nothing. */
export interface DecisionConsequence {
  standing: StandingAfter;
  next: NextStep;
  code: string;
}

type Owner = 'Doanh nghiệp' | 'Hiệp hội';

/** The consequence in words, one sentence for the owner's activity and one for what follows. */
export function consequenceLines(owner: Owner, consequence: DecisionConsequence): string[] {
  const name = owner.toLowerCase();
  const standing: Record<StandingAfter, string> = {
    UNCHANGED: `${owner} vẫn hoạt động bình thường.`,
    NOT_ACTIVATED: `Thao tác này không làm thay đổi trạng thái hoạt động của ${name}.`,
    SUSPENDED: `${owner} bị tạm đình chỉ ngay. Khi hồ sơ mới được duyệt, ${name} tự hoạt động lại.`,
    RESTORED: `${owner} đang bị đình chỉ vì yêu cầu này và sẽ hoạt động lại ngay.`,
    STILL_SUSPENDED: `${owner} tiếp tục bị đình chỉ cho đến khi giấy tờ bắt buộc được duyệt.`,
    SUSPENDED_BY_ADMIN: `${owner} đang bị quản trị nền tảng đình chỉ riêng. Thao tác này không mở lại hoạt động; chỉ Super Admin bấm Khôi phục mới mở lại.`,
    SUSPENDED_BY_REQUEST: `${owner} đang bị đình chỉ vì một yêu cầu khác. Thao tác này không mở lại hoạt động.`,
  };
  const days = `${DOCUMENT_REQUEST_DAYS} ngày`;
  const next: Record<NextStep, string> = {
    DONE: 'Hồ sơ được duyệt.',
    CAN_PURCHASE: `${owner} được xác minh pháp lý và có thể chọn gói, thanh toán.`,
    CLOSED: 'Hồ sơ được đóng.',
    MAY_RESUBMIT: `Hồ sơ được đóng. ${owner} có thể nộp hồ sơ khác.`,
    NEW_REQUEST: `${owner} nhận ngay một yêu cầu mới để nộp lại các giấy tờ này (hạn ${days}).`,
    ASKED_AGAIN: `Hồ sơ được đóng. ${owner} vẫn thiếu giấy tờ bắt buộc nên hệ thống sẽ tự tạo yêu cầu mới (hạn ${days}) khi ${name} đang hoạt động.`,
    RETURNED: `Hồ sơ được trả về để ${name} bổ sung rồi gửi lại.`,
    RETURNED_MANDATORY: `${owner} có thêm ${days} để nộp đầy đủ giấy tờ. Quá hạn sẽ bị tạm đình chỉ.`,
    RETURNED_OPTIONAL: `${owner} có thêm ${days} để bổ sung. Quá hạn thì hồ sơ tự đóng, không bị tạm đình chỉ.`,
    RETURNED_REPLACED: `${owner} đang thiếu giấy tờ bắt buộc: hồ sơ này sẽ được đóng và hệ thống tạo yêu cầu mới cho giấy tờ bắt buộc (hạn ${days}).`,
  };
  // Sending it back after the owner is already suspended cannot suspend it again.
  const suspended = !['UNCHANGED', 'NOT_ACTIVATED', 'RESTORED'].includes(consequence.standing);
  return [
    standing[consequence.standing],
    consequence.next === 'RETURNED_MANDATORY' && suspended
      ? `${owner} có thêm ${days} để nộp đầy đủ giấy tờ.`
      : next[consequence.next],
  ];
}

export const consequenceTone = (consequence: DecisionConsequence) =>
  consequence.standing === 'UNCHANGED' && consequence.next !== 'RETURNED_MANDATORY'
    ? 'info'
    : ['RESTORED', 'NOT_ACTIVATED'].includes(consequence.standing)
      ? 'info'
      : 'warning';
