import { normalizeError } from '@/core/errors';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Button,
  CheckboxField,
  EmptyBlock,
  Icon,
  Panel,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { DetailTabs } from '@/shared/ui/DetailTabs';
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

type FormTab = 'general' | 'questions';

const newQuestion = (): QuestionDraft => ({
  key: nextKey(),
  questionText: '',
  questionType: 'SINGLE_CHOICE',
  isRequired: true,
  options: [
    { key: nextKey(), optionText: '' },
    { key: nextKey(), optionText: '' },
  ],
});

/** What keeps a question from being opened, shown beside it in the list before any save. */
function questionProblem(question: QuestionDraft): string | null {
  if (!question.questionText.trim()) return 'Chưa có nội dung câu hỏi';
  if (CHOICE_TYPES.includes(question.questionType)) {
    if (question.options.length < 2) return 'Cần tối thiểu hai phương án';
    if (question.options.some((option) => !option.optionText.trim()))
      return 'Có phương án để trống';
  }
  return null;
}

/**
 * The survey editor in two tabs: general information, and the questionnaire as a list of questions
 * beside the editor of the selected one, so the page keeps one screen however many questions it has.
 */
export function SurveyForm({ tenantId, survey }: { tenantId: string; survey: SurveyDto | null }) {
  const navigate = useNavigate();
  const formId = useId();
  const [draft, setDraft] = useState<SurveyDraft>(() => surveyDraftFrom(survey));
  const [errors, setErrors] = useState<SurveyErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [tab, setTab] = useState<FormTab>(survey ? 'questions' : 'general');
  const [selectedKey, setSelectedKey] = useState<string | null>(
    () => draft.questions[0]?.key ?? null,
  );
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
  const addQuestion = () => {
    const question = newQuestion();
    set('questions', [...draft.questions, question]);
    setSelectedKey(question.key);
  };
  const removeQuestion = (index: number) => {
    const remaining = draft.questions.filter((_, other) => other !== index);
    set('questions', remaining);
    setSelectedKey((remaining[index] ?? remaining[index - 1])?.key ?? null);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateSurveyDraft(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      // Take the user to the first problem: general fields first, then the first faulty question.
      if (found.title || found.description || found.closesAt) setTab('general');
      else {
        const index = draft.questions.findIndex((_, i) => found[`q${i}`]);
        const question = draft.questions[index];
        if (question) {
          setTab('questions');
          setSelectedKey(question.key);
        }
      }
      return;
    }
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
  const notes =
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
    ) : null;
  const selectedIndex = draft.questions.findIndex((question) => question.key === selectedKey);
  const current = selectedIndex >= 0 ? selectedIndex : draft.questions.length > 0 ? 0 : -1;
  const generalErrors = Boolean(errors.title || errors.description || errors.closesAt);

  const tabs = (
    <DetailTabs<FormTab>
      label="Soạn khảo sát"
      idPrefix="survey-form"
      active={tab}
      onSelect={setTab}
      tabs={[
        { id: 'general', label: generalErrors ? 'Thông tin chung ⚠' : 'Thông tin chung' },
        { id: 'questions', label: 'Bảng hỏi', count: draft.questions.length },
      ]}
    />
  );

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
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
        notes={tab === 'general' ? notes : undefined}
        main={
          <>
            {tabs}
            <div
              id="survey-form-tab-panel"
              role="tabpanel"
              aria-labelledby={`survey-form-${tab}-tab`}
              className="flex min-w-0 flex-col gap-4"
            >
              {tab === 'general' ? (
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
              ) : (
                <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
                  <div className="relative min-w-0 lg:min-h-80">
                    <QuestionList
                      questions={draft.questions}
                      current={current}
                      errors={errors}
                      onSelect={setSelectedKey}
                      onAdd={addQuestion}
                      notes={notes}
                    />
                  </div>
                  {current >= 0 ? (
                    <QuestionEditor
                      key={draft.questions[current]?.key}
                      question={draft.questions[current] as QuestionDraft}
                      index={current}
                      count={draft.questions.length}
                      error={errors[`q${current}`]}
                      onChange={(patch) =>
                        setQuestion((draft.questions[current] as QuestionDraft).key, patch)
                      }
                      onMove={(offset) => move(current, offset)}
                      onRemove={() => removeQuestion(current)}
                    />
                  ) : (
                    <Panel>
                      <EmptyBlock
                        title="Chưa có câu hỏi"
                        description="Thêm câu hỏi đầu tiên để bắt đầu soạn bảng hỏi."
                        action={
                          <Button variant="outline" onClick={addQuestion}>
                            Thêm câu hỏi
                          </Button>
                        }
                      />
                    </Panel>
                  )}
                </div>
              )}
            </div>
          </>
        }
        side={
          tab === 'general' ? (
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
                  label="Đóng lúc"
                  type="datetime-local"
                  required
                  hint="Hội viên thấy thời điểm này là hạn trả lời."
                  value={draft.closesAt}
                  error={errors.closesAt}
                  onChange={(event) => set('closesAt', event.target.value)}
                />
              </div>
            </Panel>
          ) : undefined
        }
      />
    </form>
  );
}

/** Every question on one line; the selected one is edited beside the list. */
function QuestionList({
  questions,
  current,
  errors,
  onSelect,
  onAdd,
  notes,
}: {
  questions: readonly QuestionDraft[];
  current: number;
  errors: SurveyErrors;
  onSelect: (key: string) => void;
  onAdd: () => void;
  notes: ReactNode;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const revealSelected = () => {
      const selected = list.querySelector('[aria-current="true"]');
      if (!selected) return;
      const viewport = list.getBoundingClientRect();
      const item = selected.getBoundingClientRect();
      // Reveal the selected question without scrolling the whole editor page.
      if (item.top < viewport.top) list.scrollTop -= viewport.top - item.top;
      else if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom;
    };
    revealSelected();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(revealSelected);
    observer.observe(list);
    return () => observer.disconnect();
  }, [current, questions.length]);

  return (
    <Panel
      flush
      title={`Câu hỏi (${questions.length})`}
      className="min-h-0 overflow-hidden lg:absolute lg:inset-0 [&>div:first-child]:shrink-0 [&>div:last-child]:flex [&>div:last-child]:min-h-0 [&>div:last-child]:flex-1 [&>div:last-child]:flex-col"
    >
      {questions.length > 0 ? (
        <ol
          ref={listRef}
          aria-label="Danh sách câu hỏi"
          className="flex max-h-80 min-h-0 flex-col overflow-y-auto lg:max-h-none lg:flex-1"
        >
          {questions.map((question, index) => {
            const problem = errors[`q${index}`] ?? questionProblem(question);
            const selected = index === current;
            return (
              <li key={question.key} className="shrink-0 border-b border-border last:border-b-0">
                <button
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => onSelect(question.key)}
                  className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors focus-visible:outline-primary ${
                    selected ? 'bg-primary/10' : 'hover:bg-subtle'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      selected ? 'bg-primary text-fg-on-action' : 'bg-subtle text-fg-secondary'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-body ${question.questionText.trim() ? 'font-medium text-fg' : 'italic text-fg-muted'}`}
                    >
                      {question.questionText.trim() || 'Câu hỏi chưa có nội dung'}
                    </span>
                    <span className="block text-caption text-fg-secondary">
                      {QUESTION_TYPE_LABELS[question.questionType]}
                      {question.isRequired ? ' · Bắt buộc' : ''}
                    </span>
                  </span>
                  {problem ? (
                    <span title={problem} className="shrink-0 text-warning">
                      <span aria-hidden="true">⚠</span>
                      <span className="sr-only">{problem}</span>
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}
      <div className="shrink-0 border-t border-border p-3">
        <Button variant="outline" fullWidth disabled={questions.length >= 100} onClick={onAdd}>
          <Icon name="plus" className="h-4 w-4" />
          Thêm câu hỏi
        </Button>
      </div>
      {notes ? (
        <section
          aria-label="Lưu ý"
          className="flex shrink-0 flex-col gap-2 border-t border-border bg-subtle p-3 text-sm"
        >
          {notes}
        </section>
      ) : null}
    </Panel>
  );
}

/** Compact question settings leave most of the editor available for full-width options. */
function QuestionEditor({
  question,
  index,
  count,
  error,
  onChange,
  onMove,
  onRemove,
}: {
  question: QuestionDraft;
  index: number;
  count: number;
  error?: string;
  onChange: (patch: Partial<QuestionDraft>) => void;
  onMove: (offset: number) => void;
  onRemove: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsId = useId();
  const focusNewOption = useRef(false);
  useLayoutEffect(() => {
    if (!focusNewOption.current) return;
    focusNewOption.current = false;
    const list = optionsRef.current;
    const input = list?.querySelectorAll('input').item(question.options.length - 1);
    if (!list || !input) return;
    input.focus({ preventScroll: true });
    const viewport = list.getBoundingClientRect();
    const item = input.getBoundingClientRect();
    if (item.bottom > viewport.bottom) list.scrollTop += item.bottom - viewport.bottom;
  }, [question.options.length]);

  useLayoutEffect(() => {
    const editor = editorRef.current;
    const scrollArea = editor?.closest('main');
    if (!editor || !scrollArea) return;
    const updateHeight = () => {
      const bottomPadding = parseFloat(getComputedStyle(scrollArea).paddingBottom) || 0;
      const top = editor.getBoundingClientRect().top + scrollArea.scrollTop;
      const available = scrollArea.getBoundingClientRect().bottom - top - bottomPadding;
      editor.style.setProperty('--survey-question-height', `${Math.floor(available)}px`);
    };
    updateHeight();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateHeight);
    observer?.observe(scrollArea);
    window.addEventListener('resize', updateHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeight);
    };
  }, []);

  const choice = CHOICE_TYPES.includes(question.questionType);
  const setOption = (key: string, optionText: string) =>
    onChange({
      options: question.options.map((other) =>
        other.key === key ? { ...other, optionText } : other,
      ),
    });
  return (
    <div
      ref={editorRef}
      className="min-w-0 lg:h-[var(--survey-question-height,28rem)] lg:min-h-[28rem]"
    >
      <Panel className="@container h-full min-h-0 [&>div]:min-h-0 [&>div]:flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-body font-semibold text-fg">
            Câu {index + 1} / {count}
          </h3>
          <div className="flex flex-wrap gap-1">
            <Button
              variant="ghost"
              className="min-h-8! px-2.5! py-1!"
              disabled={index === 0}
              aria-label={`Đưa câu ${index + 1} lên`}
              onClick={() => onMove(-1)}
            >
              ↑
            </Button>
            <Button
              variant="ghost"
              className="min-h-8! px-2.5! py-1!"
              disabled={index === count - 1}
              aria-label={`Đưa câu ${index + 1} xuống`}
              onClick={() => onMove(1)}
            >
              ↓
            </Button>
            <Button
              variant="ghost"
              className="min-h-8! px-2.5! py-1! text-danger!"
              aria-label={`Xóa câu ${index + 1}`}
              onClick={onRemove}
            >
              Xóa
            </Button>
          </div>
        </div>
        <div className="grid shrink-0 items-start gap-4 @min-[36rem]:grid-cols-[minmax(0,1fr)_13rem]">
          <div className="min-w-0 [&_textarea]:h-20 [&_textarea]:min-h-20! [&_textarea]:max-h-32">
            <TextAreaField
              label={`Nội dung câu ${index + 1}`}
              required
              rows={2}
              maxLength={5000}
              value={question.questionText}
              error={error}
              onChange={(event) => onChange({ questionText: event.target.value })}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <SelectField
              label={`Loại câu ${index + 1}`}
              value={question.questionType}
              options={SURVEY_QUESTION_TYPES.map((type) => ({
                value: type,
                label: QUESTION_TYPE_LABELS[type],
              }))}
              onChange={(event) => {
                const questionType = event.target.value as SurveyQuestionType;
                onChange({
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
            <CheckboxField
              label="Bắt buộc trả lời"
              checked={question.isRequired}
              onChange={(checked) => onChange({ isRequired: checked })}
            />
          </div>
        </div>
        {choice ? (
          <div
            role="group"
            aria-labelledby={optionsId}
            className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 border-t border-border pt-3"
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <h4 id={optionsId} className="text-body font-semibold text-fg">
                Phương án ({question.options.length})
              </h4>
              <Button
                variant="outline"
                disabled={question.options.length >= 100}
                onClick={() => {
                  focusNewOption.current = true;
                  onChange({ options: [...question.options, { key: nextKey(), optionText: '' }] });
                }}
              >
                <Icon name="plus" className="h-4 w-4" />
                Thêm phương án
              </Button>
            </div>
            <div
              ref={optionsRef}
              className="flex max-h-80 min-h-0 flex-col gap-2 overflow-y-auto p-1 lg:max-h-none lg:flex-1"
            >
              {question.options.map((option, optionIndex) => (
                <div
                  key={option.key}
                  className="grid min-w-0 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-subtle/50 p-2"
                >
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold tabular-nums text-primary">
                    {optionIndex + 1}
                  </span>
                  <input
                    aria-label={`Phương án ${optionIndex + 1} của câu ${index + 1}`}
                    maxLength={500}
                    value={option.optionText}
                    placeholder={`Phương án ${optionIndex + 1}`}
                    onChange={(event) => setOption(option.key, event.target.value)}
                    className="min-h-10 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-body text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    aria-label={`Xóa phương án ${optionIndex + 1} của câu ${index + 1}`}
                    onClick={() =>
                      onChange({
                        options: question.options.filter((other) => other.key !== option.key),
                      })
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-danger/10 hover:text-danger focus-visible:outline-primary"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-caption text-fg-secondary">
            Loại câu này không cần phương án; hội viên trả lời bằng{' '}
            {question.questionType === 'TEXT' ? 'văn bản' : 'số'}.
          </p>
        )}
      </Panel>
    </div>
  );
}
