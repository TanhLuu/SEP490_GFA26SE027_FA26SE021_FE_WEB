import {
  type DecisionRule,
  type ResultVisibility,
  type VotingDto,
  type VotingWriteRequest,
} from './contracts';
import { fromLocalInput, isBefore, toLocalInput } from '@/shared/utils/dateTimeInput';

export interface VotingDraft {
  title: string;
  description: string;
  opensAt: string;
  closesAt: string;
  resultVisibility: ResultVisibility;
  decisionRule: DecisionRule;
  threshold: string;
  minimumTurnout: string;
  options: { key: string; optionText: string }[];
}

let optionSequence = 0;

export const optionKey = () => `o${(optionSequence += 1)}`;

export function votingDraftFrom(session: VotingDto | null): VotingDraft {
  return {
    title: session?.title ?? '',
    description: session?.description ?? '',
    opensAt: toLocalInput(session?.opensAt),
    closesAt: toLocalInput(session?.closesAt),
    resultVisibility: session?.resultVisibility ?? 'INTERNAL_ONLY',
    decisionRule: session?.decisionRule ?? 'NONE',
    threshold:
      session?.thresholdPercent !== null && session?.thresholdPercent !== undefined
        ? String(session.thresholdPercent)
        : '',
    minimumTurnout: String(session?.minimumTurnoutPercent ?? 50),
    options: (
      session?.options ?? [
        { votingOptionId: '', optionText: '', sortOrder: 0 },
        { votingOptionId: '', optionText: '', sortOrder: 1 },
      ]
    ).map((option) => ({ key: optionKey(), optionText: option.optionText })),
  };
}

export function validateVoting(draft: VotingDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.title.trim()) errors.title = 'Vui lòng nhập tiêu đề phiên.';
  else if (draft.title.trim().length > 250) errors.title = 'Tiêu đề tối đa 250 ký tự.';
  if (draft.description.trim().length > 10000) errors.description = 'Mô tả tối đa 10.000 ký tự.';
  const opensAt = fromLocalInput(draft.opensAt);
  const closesAt = fromLocalInput(draft.closesAt);
  if (!opensAt) errors.opensAt = 'Vui lòng chọn thời điểm mở.';
  if (!closesAt) errors.closesAt = 'Vui lòng chọn thời điểm đóng.';
  else if (opensAt && !isBefore(opensAt, closesAt))
    errors.closesAt = 'Thời điểm đóng phải sau thời điểm mở.';
  const turnout = Number(draft.minimumTurnout.replace(',', '.'));
  if (
    !/^\d+(?:[.,]\d{1,2})?$/.test(draft.minimumTurnout.trim()) ||
    !(turnout > 0 && turnout <= 100)
  )
    errors.minimumTurnout = 'Nhập tỷ lệ lớn hơn 0, tối đa 100 và tối đa 2 chữ số thập phân.';
  if (draft.decisionRule === 'SUPERMAJORITY_PERCENT') {
    const value = Number(draft.threshold.replace(',', '.'));
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(draft.threshold.trim()) || !(value > 0 && value <= 100))
      errors.threshold = 'Ngưỡng phải lớn hơn 0, tối đa 100 và có tối đa 2 chữ số thập phân.';
  }
  if (draft.options.some((option) => !option.optionText.trim()))
    errors.options = 'Phương án không được để trống.';
  else if (draft.options.some((option) => option.optionText.trim().length > 500))
    errors.options = 'Mỗi phương án tối đa 500 ký tự.';
  if (
    new Set(draft.options.map((o) => o.optionText.trim().toLocaleLowerCase('vi-VN'))).size !==
    draft.options.length
  )
    errors.options = 'Các phương án phải khác nhau.';
  return errors;
}

export function votingRequest(draft: VotingDraft): VotingWriteRequest {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    opensAt: fromLocalInput(draft.opensAt) ?? '',
    closesAt: fromLocalInput(draft.closesAt) ?? '',
    resultVisibility: draft.resultVisibility,
    decisionRule: draft.decisionRule,
    minimumTurnoutPercent: Number(draft.minimumTurnout.replace(',', '.')),
    thresholdPercent:
      draft.decisionRule === 'SUPERMAJORITY_PERCENT'
        ? Number(draft.threshold.replace(',', '.'))
        : null,
    options: draft.options.map((option, index) => ({
      optionText: option.optionText.trim(),
      sortOrder: index,
    })),
  };
}
