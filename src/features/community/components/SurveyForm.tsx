import { normalizeError } from '@/core/errors';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, CheckboxField, Panel, SelectField, TextAreaField, TextField } from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { communityAdminPaths } from '../communityPaths';
import { AudiencePicker } from './AudiencePicker';
import { MutationError } from './CommunityUi';
import { EditorLayout } from './EditorLayout';
import { communityErrorMessage } from '../model/communityErrors';
import {
  SURVEY_QUESTION_TYPES,
  type SurveyDto,
  type SurveyQuestionType,
  type SurveyWriteRequest,
} from '../model/contracts';
import { QUESTION_TYPE_LABELS } from '../model/labels';
import { referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';
import {
  type QuestionDraft,
  type SurveyDraft,
  nextKey,
  surveyDraftFrom,
  type SurveyErrors,
  validateSurveyDraft,
  surveyRequest,
  openReadiness,
} from '../model/surveyDraft';
import { CHOICE_TYPES, SURVEY_ERRORS } from '../model/surveyLabels';

export function SurveyForm({ tenantId, survey }: { tenantId: string; survey: SurveyDto | null }) {
  const navigate = useNavigate();
  const formId = useId();
  const [draft, setDraft] = useState<SurveyDraft>(() => surveyDraftFrom(survey));
  const [errors, setErrors] = useState<SurveyErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const catalog = useTenantCatalog(tenantId);
  const save = useSubmitAction((signal, request: SurveyWriteRequest) =>
    survey
      ? surveyApi.update(tenantId, survey.surveyId, request, signal)
      : surveyApi.create(tenantId, request, signal),
  );
  const set = <K extends keyof SurveyDraft>(key: K, value: SurveyDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const setQuestion = (key: string, patch: Partial<QuestionDraft>) =>
    set(
      'questions',
      draft.questions.map((question) =>
        question.key === key ? { ...question, ...patch } : question,
      ),
    );
  const move = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= draft.questions.length) return;
    const next = [...draft.questions];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    set('questions', next);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateSurveyDraft(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const outcome = await save.run(surveyRequest(draft));
    if (outcome.status === 'success')
      void navigate(communityAdminPaths.survey(outcome.value.surveyId));
    else if (outcome.status === 'error') {
      const message = communityErrorMessage(outcome.error, SURVEY_ERRORS);
      setFailure(message);
      const field = normalizeError(outcome.error).field;
      if (field)
        setErrors((current) => ({
          ...current,
          [field === 'minimumTurnoutPercent'
            ? 'minimumTurnout'
            : field === 'thresholdPercent'
              ? 'threshold'
              : field]: message,
        }));
    }
  }

  const readiness = openReadiness(draft);
  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <EditorLayout
        actions={
          <>
            <Button
              variant="outline"
              disabled={save.pending}
              onClick={() =>
                void navigate(
                  survey
                    ? communityAdminPaths.survey(survey.surveyId)
                    : communityAdminPaths.surveys,
                )
              }
            >
              Hủy
            </Button>
            <Button type="submit" form={formId} loading={save.pending}>
              Lưu bản nháp
            </Button>
          </>
        }
        notes={
          readiness.length > 0 || failure ? (
            <>
              {readiness.length > 0 ? (
                <div className="text-xs text-fg-secondary">
                  <p className="font-semibold text-fg">Có thể lưu nháp. Trước khi mở khảo sát:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {readiness.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <MutationError message={failure} />
            </>
          ) : null
        }
        main={
          <>
            <Panel title="Thông tin chung">
              <TextField
                label="Tên khảo sát"
                required
                maxLength={250}
                value={draft.title}
                error={errors.title}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Mô tả"
                rows={3}
                maxLength={10000}
                error={errors.description}
                value={draft.description}
                onChange={(event) => set('description', event.target.value)}
              />
            </Panel>
            <Panel title="Đối tượng khảo sát">
              <AudiencePicker
                legend="Ai được trả lời"
                types={['ALL_MEMBERS', 'MEMBERSHIP_PACKAGE']}
                value={draft.audiences}
                catalog={catalog.data}
                resolveLabel={(choice) =>
                  referenceLabel(choice.audienceType, choice.audienceId, catalog.data)
                }
                onChange={(next) => set('audiences', next)}
              />
            </Panel>
            <Panel
              title={`Bảng hỏi (${draft.questions.length} câu)`}
              actions={
                <Button
                  variant="outline"
                  disabled={draft.questions.length >= 100}
                  onClick={() =>
                    set('questions', [
                      ...draft.questions,
                      {
                        key: nextKey(),
                        questionText: '',
                        questionType: 'SINGLE_CHOICE',
                        isRequired: true,
                        options: [
                          { key: nextKey(), optionText: '' },
                          { key: nextKey(), optionText: '' },
                        ],
                      },
                    ])
                  }
                >
                  Thêm câu hỏi
                </Button>
              }
            >
              {draft.questions.length === 0 ? (
                <p className="text-body text-fg-muted">
                  Chưa có câu hỏi. Bấm “Thêm câu hỏi” để bắt đầu.
                </p>
              ) : (
                <ol className="flex flex-col gap-4">
                  {draft.questions.map((question, index) => (
                    <li
                      key={question.key}
                      className="flex flex-col gap-3 rounded-md border border-border p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-body font-semibold text-fg">Câu {index + 1}</h3>
                        <div className="flex flex-wrap gap-1">
                          <Button
                            variant="ghost"
                            disabled={index === 0}
                            aria-label={`Đưa câu ${index + 1} lên`}
                            onClick={() => move(index, -1)}
                          >
                            ↑
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={index === draft.questions.length - 1}
                            aria-label={`Đưa câu ${index + 1} xuống`}
                            onClick={() => move(index, 1)}
                          >
                            ↓
                          </Button>
                          <Button
                            variant="ghost"
                            aria-label={`Xóa câu ${index + 1}`}
                            onClick={() =>
                              set(
                                'questions',
                                draft.questions.filter((other) => other.key !== question.key),
                              )
                            }
                          >
                            Xóa
                          </Button>
                        </div>
                      </div>
                      <TextAreaField
                        label={`Nội dung câu ${index + 1}`}
                        required
                        rows={2}
                        maxLength={5000}
                        value={question.questionText}
                        error={errors[`q${index}`]}
                        onChange={(event) =>
                          setQuestion(question.key, { questionText: event.target.value })
                        }
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <SelectField
                          label={`Loại câu ${index + 1}`}
                          value={question.questionType}
                          options={SURVEY_QUESTION_TYPES.map((type) => ({
                            value: type,
                            label: QUESTION_TYPE_LABELS[type],
                          }))}
                          onChange={(event) => {
                            const questionType = event.target.value as SurveyQuestionType;
                            setQuestion(question.key, {
                              questionType,
                              options: CHOICE_TYPES.includes(questionType)
                                ? question.options.length > 0
                                  ? question.options
                                  : [
                                      { key: nextKey(), optionText: '' },
                                      { key: nextKey(), optionText: '' },
                                    ]
                                : [],
                            });
                          }}
                        />
                        <div className="flex items-end pb-2">
                          <CheckboxField
                            label="Bắt buộc trả lời"
                            checked={question.isRequired}
                            onChange={(checked) =>
                              setQuestion(question.key, { isRequired: checked })
                            }
                          />
                        </div>
                      </div>
                      {CHOICE_TYPES.includes(question.questionType) ? (
                        <fieldset className="flex flex-col gap-2">
                          <legend className="text-body font-medium text-fg-secondary">
                            Phương án
                          </legend>
                          {question.options.map((option, optionIndex) => (
                            <div key={option.key} className="flex items-end gap-2">
                              <div className="flex-1">
                                <TextField
                                  label={`Phương án ${optionIndex + 1} của câu ${index + 1}`}
                                  maxLength={500}
                                  value={option.optionText}
                                  onChange={(event) =>
                                    setQuestion(question.key, {
                                      options: question.options.map((other) =>
                                        other.key === option.key
                                          ? { ...other, optionText: event.target.value }
                                          : other,
                                      ),
                                    })
                                  }
                                />
                              </div>
                              <Button
                                variant="ghost"
                                aria-label={`Xóa phương án ${optionIndex + 1} của câu ${index + 1}`}
                                onClick={() =>
                                  setQuestion(question.key, {
                                    options: question.options.filter(
                                      (other) => other.key !== option.key,
                                    ),
                                  })
                                }
                              >
                                ×
                              </Button>
                            </div>
                          ))}
                          <div>
                            <Button
                              variant="ghost"
                              disabled={question.options.length >= 100}
                              onClick={() =>
                                setQuestion(question.key, {
                                  options: [
                                    ...question.options,
                                    { key: nextKey(), optionText: '' },
                                  ],
                                })
                              }
                            >
                              + Thêm phương án
                            </Button>
                          </div>
                        </fieldset>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Thiết lập">
              <CheckboxField
                label="Trả lời ẩn danh"
                checked={draft.anonymousResponse}
                description={
                  draft.anonymousResponse
                    ? 'Hệ thống không lưu tài khoản hay doanh nghiệp cùng câu trả lời.'
                    : 'Ban quản trị có quyền đọc sẽ xem được người gửi, doanh nghiệp và nội dung trả lời.'
                }
                onChange={(checked) => set('anonymousResponse', checked)}
              />
              <div className="flex flex-col gap-4">
                <TextField
                  label="Mở lúc (tùy chọn)"
                  type="datetime-local"
                  value={draft.opensAt}
                  hint="Để trống: mở ngay khi bạn bấm “Mở khảo sát”."
                  onChange={(event) => set('opensAt', event.target.value)}
                />
                <TextField
                  label="Đóng lúc (tùy chọn)"
                  type="datetime-local"
                  value={draft.closesAt}
                  error={errors.closesAt}
                  onChange={(event) => set('closesAt', event.target.value)}
                />
              </div>
            </Panel>
          </>
        }
      />
    </form>
  );
}
