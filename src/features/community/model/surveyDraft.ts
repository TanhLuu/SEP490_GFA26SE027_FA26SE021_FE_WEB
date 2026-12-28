import { type AudienceChoice } from '../components/AudiencePicker';
import {
  type SurveyAudienceType,
  type SurveyDto,
  type SurveyQuestionType,
  type SurveyWriteRequest,
} from './contracts';
import { fromLocalInput, isBefore, toLocalInput } from '@/shared/utils/dateTimeInput';
import { AUDIENCE_LABELS } from './labels';
import { CHOICE_TYPES } from './surveyLabels';

export interface QuestionDraft {
  key: string;
  questionText: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options: { key: string; optionText: string }[];
}

export interface SurveyDraft {
  title: string;
  description: string;
  anonymousResponse: boolean;
  opensAt: string;
  closesAt: string;
  audiences: AudienceChoice[];
  questions: QuestionDraft[];
}

let sequence = 0;

export const nextKey = () => `k${(sequence += 1)}`;

export function surveyDraftFrom(survey: SurveyDto | null): SurveyDraft {
  return {
    title: survey?.title ?? '',
    description: survey?.description ?? '',
    anonymousResponse: survey?.anonymousResponse ?? false,
    opensAt: toLocalInput(survey?.opensAt),
    closesAt: toLocalInput(survey?.closesAt),
    audiences: (survey?.audiences ?? []).map((audience) => ({
      audienceType: audience.audienceType,
      audienceId: audience.audienceId ?? null,
      label: audience.audienceType === 'ALL_MEMBERS' ? AUDIENCE_LABELS.ALL_MEMBERS : '',
    })),
    questions: (survey?.questions ?? []).map((question) => ({
      key: nextKey(),
      questionText: question.questionText,
      questionType: question.questionType,
      isRequired: question.isRequired,
      options: question.options.map((option) => ({
        key: nextKey(),
        optionText: option.optionText,
      })),
    })),
  };
}

export type SurveyErrors = Record<string, string>;

export function validateSurveyDraft(draft: SurveyDraft): SurveyErrors {
  const errors: SurveyErrors = {};
  if (!draft.title.trim()) errors.title = 'Vui lòng nhập tên khảo sát.';
  else if (draft.title.length > 250) errors.title = 'Tên khảo sát tối đa 250 ký tự.';
  if (draft.description.trim().length > 10000) errors.description = 'Mô tả tối đa 10.000 ký tự.';
  const opensAt = fromLocalInput(draft.opensAt);
  const closesAt = fromLocalInput(draft.closesAt);
  if (!closesAt) errors.closesAt = 'Vui lòng nhập thời điểm đóng khảo sát.';
  else if (opensAt && !isBefore(opensAt, closesAt))
    errors.closesAt = 'Thời điểm đóng phải sau thời điểm mở.';
  draft.questions.forEach((question, index) => {
    if (!question.questionText.trim()) errors[`q${index}`] = 'Vui lòng nhập nội dung câu hỏi.';
    if (CHOICE_TYPES.includes(question.questionType)) {
      if (question.options.some((option) => !option.optionText.trim()))
        errors[`q${index}`] = 'Phương án không được để trống.';
      else if (
        new Set(
          question.options.map((option) => option.optionText.trim().toLocaleLowerCase('vi-VN')),
        ).size !== question.options.length
      )
        errors[`q${index}`] = 'Các phương án phải khác nhau.';
    }
  });
  return errors;
}

export function surveyRequest(draft: SurveyDraft): SurveyWriteRequest {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    anonymousResponse: draft.anonymousResponse,
    opensAt: fromLocalInput(draft.opensAt),
    closesAt: fromLocalInput(draft.closesAt),
    audiences: draft.audiences.map((audience) => ({
      audienceType: audience.audienceType as SurveyAudienceType,
      audienceId: audience.audienceType === 'ALL_MEMBERS' ? null : audience.audienceId,
    })),
    questions: draft.questions.map((question, index) => ({
      questionText: question.questionText.trim(),
      questionType: question.questionType,
      isRequired: question.isRequired,
      sortOrder: index,
      options: CHOICE_TYPES.includes(question.questionType)
        ? question.options.map((option, optionIndex) => ({
            optionText: option.optionText.trim(),
            sortOrder: optionIndex,
          }))
        : [],
    })),
  };
}

/** Readiness the Backend checks when opening; shown as guidance while the draft is saved. */
export function openReadiness(draft: SurveyDraft): string[] {
  const notes: string[] = [];
  if (draft.audiences.length === 0) notes.push('Vui lòng chọn ít nhất một đối tượng.');
  if (draft.questions.length === 0) notes.push('Thêm ít nhất một câu hỏi.');
  if (
    draft.questions.some(
      (question) => CHOICE_TYPES.includes(question.questionType) && question.options.length < 2,
    )
  )
    notes.push('Câu hỏi lựa chọn cần tối thiểu hai phương án.');
  return notes;
}
