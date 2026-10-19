import { normalizeError } from '@/core/errors';
import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  CheckboxField,
  DataTable,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { communityAdminPaths } from '../communityPaths';
import { AudiencePicker, type AudienceChoice } from '../components/AudiencePicker';
import {
  LifecycleActions,
  MutationError,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import {
  SURVEY_QUESTION_TYPES,
  SURVEY_STATUSES,
  type SurveyAudienceType,
  type SurveyDto,
  type SurveyQuestionType,
  type SurveyResults,
  type SurveyStatus,
  type SurveySummary,
  type SurveyWriteRequest,
} from '../model/contracts';
import { fromLocalInput, isBefore, toLocalInput } from '../model/dateTime';
import { AUDIENCE_LABELS, QUESTION_TYPE_LABELS, surveyStatus } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';

const PAGE_SIZE = 20;

const SURVEY_ERRORS: CommunityErrorCopy = {
  conflict:
    'Khảo sát không còn ở trạng thái cho phép thao tác này (ví dụ đã mở, đã đóng hoặc đã hủy). Dữ liệu mới nhất đã được tải lại.',
  validation:
    'Khảo sát chưa hợp lệ. Để mở khảo sát cần ít nhất một đối tượng, một câu hỏi, câu hỏi lựa chọn có tối thiểu hai phương án khác nhau và thời điểm đóng ở tương lai.',
  forbidden: 'Bạn không có quyền quản lý khảo sát của hiệp hội.',
};

const CHOICE_TYPES: readonly SurveyQuestionType[] = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

/** `/association/community/surveys`. */
export function SurveyListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<SurveyStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.list(tenantId, { page, pageSize: PAGE_SIZE, status: status || undefined }, signal),
    [tenantId, page, status],
  );
  const surveys = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.surveyManage);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Khảo sát"
        description="Khảo sát nháp có thể chỉnh sửa. Khi đã mở, bảng hỏi được cố định để kết quả nhất quán."
        breadcrumbs={[{ label: 'Cộng đồng' }, { label: 'Khảo sát' }]}
        actions={
          canManage ? (
            <Link className={buttonClassName('primary')} to={communityAdminPaths.newSurvey}>
              Tạo khảo sát
            </Link>
          ) : undefined
        }
      />
      <Panel
        title="Danh sách khảo sát"
        flush
        actions={
          <div className="w-48">
            <SelectField
              label="Trạng thái"
              placeholder="Tất cả"
              value={status}
              options={SURVEY_STATUSES.map((value) => ({
                value,
                label: surveyStatus(value).label,
              }))}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as SurveyStatus | '');
              }}
            />
          </div>
        }
      >
        <ResourceView resource={surveys} errorCopy={SURVEY_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={surveys.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'check',
                title: status ? 'Không có khảo sát ở trạng thái này' : 'Chưa có khảo sát nào',
                description: 'Khảo sát giúp hiệp hội thu thập ý kiến của doanh nghiệp hội viên.',
                action: canManage ? (
                  <Link className={buttonClassName('primary')} to={communityAdminPaths.newSurvey}>
                    Tạo khảo sát
                  </Link>
                ) : undefined,
              }}
            >
              {(items) => (
                <DataTable<SurveySummary>
                  caption="Khảo sát"
                  rows={items}
                  rowKey={(row) => row.surveyId}
                  columns={[
                    {
                      header: 'Khảo sát',
                      cell: (row) => (
                        <div>
                          <Link
                            to={communityAdminPaths.survey(row.surveyId)}
                            className="font-semibold text-primary hover:underline"
                          >
                            {row.title}
                          </Link>
                          {row.anonymousResponse ? (
                            <p className="text-caption text-fg-secondary">Ẩn danh</p>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...surveyStatus(row.status)} />,
                    },
                    {
                      header: 'Mở',
                      hideOnMobile: true,
                      cell: (row) => <When value={row.opensAt} />,
                    },
                    {
                      header: 'Đóng',
                      hideOnMobile: true,
                      cell: (row) => <When value={row.closesAt} />,
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

/** `/association/community/surveys/:surveyId`: configuration, lifecycle and aggregate results. */
export function SurveyDetailPage() {
  const { surveyId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => surveyApi.get(tenantId, surveyId, signal),
    [tenantId, surveyId],
  );
  const survey = useAsyncResource(loader);
  const catalog = useTenantCatalog(tenantId);
  const canManage = allows(COMMUNITY_PERMISSIONS.surveyManage);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <ResourceView resource={survey} errorCopy={SURVEY_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = [];
          const command = (key: 'open' | 'close' | 'cancel') => (signal: AbortSignal) =>
            surveyApi.transition(tenantId, data.surveyId, key, signal);
          if (canManage && data.status === 'DRAFT') {
            actions.push({
              key: 'open',
              label: 'Mở khảo sát',
              variant: 'primary',
              confirm: {
                title: `Mở khảo sát “${data.title}”?`,
                description:
                  'Đối tượng được chọn sẽ thấy và trả lời khảo sát. Sau khi mở, bảng hỏi không thể chỉnh sửa.',
                confirmLabel: 'Mở khảo sát',
              },
              run: command('open'),
            });
          }
          if (canManage && (data.status === 'OPEN' || data.status === 'SCHEDULED')) {
            actions.push({
              key: 'close',
              label: 'Đóng khảo sát',
              confirm: {
                title: `Đóng khảo sát “${data.title}”?`,
                description: 'Hội viên sẽ không thể gửi thêm câu trả lời.',
                confirmLabel: 'Đóng khảo sát',
              },
              run: command('close'),
            });
          }
          if (
            canManage &&
            (data.status === 'DRAFT' || data.status === 'OPEN' || data.status === 'SCHEDULED')
          ) {
            actions.push({
              key: 'cancel',
              label: 'Hủy khảo sát',
              variant: 'danger',
              confirm: {
                title: `Hủy khảo sát “${data.title}”?`,
                description:
                  'Khảo sát bị hủy sẽ không còn hiển thị với hội viên. Không thể hoàn tác.',
                confirmLabel: 'Hủy khảo sát',
                danger: true,
              },
              run: command('cancel'),
            });
          }
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...surveyStatus(data.status)} />}
                description={data.description ?? undefined}
                breadcrumbs={[
                  { label: 'Cộng đồng' },
                  { label: 'Khảo sát', to: communityAdminPaths.surveys },
                  { label: data.title },
                ]}
                actions={
                  canManage && data.status === 'DRAFT' ? (
                    <Link
                      className={buttonClassName('outline')}
                      to={communityAdminPaths.editSurvey(data.surveyId)}
                    >
                      Chỉnh sửa
                    </Link>
                  ) : undefined
                }
              />
              <LifecycleActions
                actions={actions}
                errorCopy={SURVEY_ERRORS}
                onDone={(_, result) => survey.setData(() => result as SurveyDto)}
              />
              <Panel title="Cấu hình">
                <DetailList
                  items={[
                    {
                      label: 'Câu trả lời',
                      value: data.anonymousResponse
                        ? 'Ẩn danh — không gắn doanh nghiệp với nội dung trả lời'
                        : 'Ghi nhận theo doanh nghiệp',
                    },
                    { label: 'Mở lúc', value: <When value={data.opensAt} /> },
                    { label: 'Đóng lúc', value: <When value={data.closesAt} /> },
                    {
                      label: 'Đối tượng',
                      wide: true,
                      value:
                        data.audiences.length === 0 ? null : (
                          <ul className="flex flex-wrap gap-2">
                            {data.audiences.map((audience) => (
                              <li
                                key={`${audience.audienceType}-${audience.audienceId ?? 'all'}`}
                                className="rounded-pill border border-border px-3 py-0.5"
                              >
                                {audience.audienceType === 'ALL_MEMBERS'
                                  ? AUDIENCE_LABELS.ALL_MEMBERS
                                  : `${AUDIENCE_LABELS[audience.audienceType]}: ${referenceLabel(
                                      audience.audienceType,
                                      audience.audienceId,
                                      catalog.data,
                                    )}`}
                              </li>
                            ))}
                          </ul>
                        ),
                    },
                  ]}
                />
              </Panel>
              <Panel title={`Bảng hỏi (${data.questions.length} câu)`}>
                {data.questions.length === 0 ? (
                  <p className="text-body text-fg-muted">Chưa có câu hỏi.</p>
                ) : (
                  <ol className="flex list-decimal flex-col gap-3 pl-5">
                    {data.questions.map((question) => (
                      <li key={question.questionId} className="text-body text-fg">
                        <p className="font-medium">
                          {question.questionText}
                          {question.isRequired ? <span className="text-danger"> *</span> : null}
                        </p>
                        <p className="text-caption text-fg-secondary">
                          {QUESTION_TYPE_LABELS[question.questionType]}
                        </p>
                        {question.options.length > 0 ? (
                          <ul className="mt-1 list-disc pl-5 text-fg-secondary">
                            {question.options.map((option) => (
                              <li key={option.optionId}>{option.optionText}</li>
                            ))}
                          </ul>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>
              {data.status !== 'DRAFT' ? (
                <SurveyResultsPanel tenantId={tenantId} survey={data} />
              ) : null}
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

function SurveyResultsPanel({ tenantId, survey }: { tenantId: string; survey: SurveyDto }) {
  const loader = useCallback(
    (signal: AbortSignal) => surveyApi.results(tenantId, survey.surveyId, signal),
    // Reload results when the lifecycle changes (open → close).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenantId, survey.surveyId, survey.status],
  );
  const results = useAsyncResource(loader);
  return (
    <Panel
      title="Kết quả tổng hợp"
      description="Xem kết quả và góp ý; không hiển thị danh tính người trả lời."
      actions={
        <Button variant="outline" loading={results.status === 'loading'} onClick={results.reload}>
          Làm mới
        </Button>
      }
    >
      <ResourceView resource={results} errorCopy={SURVEY_ERRORS}>
        {(data) => (
          <>
            <SurveyResultsView results={data} />
            {data.questions
              .filter((q) => q.questionType === 'TEXT')
              .map((q) => (
                <SurveyTextAnswers
                  key={q.questionId}
                  tenantId={tenantId}
                  surveyId={survey.surveyId}
                  questionId={q.questionId}
                  title={q.questionText}
                />
              ))}
          </>
        )}
      </ResourceView>
    </Panel>
  );
}

export function SurveyResultsView({ results }: { results: SurveyResults }) {
  if (results.totalResponses === 0) {
    return <p className="text-body text-fg-secondary">Chưa có câu trả lời nào.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body text-fg">
        Tổng số phản hồi: <strong>{results.totalResponses}</strong>
        {results.participatingCompanies != null ? (
          <>
            {' '}
            · <strong>{results.participatingCompanies}</strong> doanh nghiệp đã tham gia
          </>
        ) : null}
      </p>
      {results.eligibleCompanies != null ? (
        <p className="text-caption text-fg-secondary">
          Hiện có {results.eligibleCompanies} doanh nghiệp đủ điều kiện;{' '}
          {results.eligibleParticipatingCompanies == null
            ? 'chưa đủ dữ liệu để xác định số đã tham gia'
            : `${results.eligibleParticipatingCompanies} đã tham gia`}
          {results.participationRate != null
            ? ` (${results.participationRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%)`
            : ''}
          . Số liệu đối tượng tính theo tư cách hội viên và gói hiện tại.
        </p>
      ) : (
        <p className="text-caption text-fg-secondary">
          Chưa tải được số doanh nghiệp đủ điều kiện. Kết quả phản hồi vẫn được giữ nguyên.
        </p>
      )}
      {results.questions.map((question, index) => (
        <section key={question.questionId} className="flex flex-col gap-2">
          <h3 className="text-body font-semibold text-fg">
            {index + 1}. {question.questionText}
          </h3>
          <p className="text-caption text-fg-secondary">
            {QUESTION_TYPE_LABELS[question.questionType]} · {question.answeredCount} lượt trả lời
            {question.average !== null && question.numericCount > 0
              ? ` · Trung bình ${question.average.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}`
              : ''}
          </p>
          {question.options.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {question.options.map((option) => {
                const percentage = option.percentage ?? 0;
                return (
                  <li key={option.optionId} className="flex flex-col gap-1">
                    <div className="flex justify-between gap-3 text-body">
                      <span>{option.optionText}</span>
                      <span className="shrink-0 text-fg-secondary">
                        {option.count} (
                        {percentage.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-pill bg-subtle" aria-hidden="true">
                      <div
                        className="h-2 rounded-pill bg-primary"
                        style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}

function SurveyTextAnswers({
  tenantId,
  surveyId,
  questionId,
  title,
}: {
  tenantId: string;
  surveyId: string;
  questionId: string;
  title: string;
}) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.textAnswers(tenantId, surveyId, questionId, { page, pageSize: 20 }, signal),
    [tenantId, surveyId, questionId, page],
  );
  const answers = useAsyncResource(loader);
  return (
    <section className="mt-5 flex flex-col gap-3">
      <h3 className="text-body font-semibold">Góp ý: {title}</h3>
      <ResourceView resource={answers} errorCopy={SURVEY_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            loading={answers.status === 'loading'}
            onPage={setPage}
            empty={{
              title: 'Chưa có góp ý',
              description: 'Câu trả lời sẽ xuất hiện khi hội viên tham gia.',
            }}
          >
            {(items) => (
              <ul className="divide-y divide-border">
                {items.map((item, index) => (
                  <li key={index} className="whitespace-pre-wrap py-3 text-body">
                    {item.text}
                  </li>
                ))}
              </ul>
            )}
          </PagedList>
        )}
      </ResourceView>
    </section>
  );
}

// ── Editor ───────────────────────────────────────────────────────────────────────────────

interface QuestionDraft {
  key: string;
  questionText: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options: { key: string; optionText: string }[];
}

interface SurveyDraft {
  title: string;
  description: string;
  anonymousResponse: boolean;
  opensAt: string;
  closesAt: string;
  audiences: AudienceChoice[];
  questions: QuestionDraft[];
}

let sequence = 0;
const nextKey = () => `k${(sequence += 1)}`;

function surveyDraftFrom(survey: SurveyDto | null): SurveyDraft {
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

type SurveyErrors = Record<string, string>;

function validateSurveyDraft(draft: SurveyDraft): SurveyErrors {
  const errors: SurveyErrors = {};
  if (!draft.title.trim()) errors.title = 'Nhập tên khảo sát.';
  else if (draft.title.length > 250) errors.title = 'Tên khảo sát tối đa 250 ký tự.';
  if (draft.description.trim().length > 10000) errors.description = 'Mô tả tối đa 10.000 ký tự.';
  const opensAt = fromLocalInput(draft.opensAt);
  const closesAt = fromLocalInput(draft.closesAt);
  if (opensAt && closesAt && !isBefore(opensAt, closesAt))
    errors.closesAt = 'Thời điểm đóng phải sau thời điểm mở.';
  draft.questions.forEach((question, index) => {
    if (!question.questionText.trim()) errors[`q${index}`] = 'Nhập nội dung câu hỏi.';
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

function surveyRequest(draft: SurveyDraft): SurveyWriteRequest {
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
function openReadiness(draft: SurveyDraft): string[] {
  const notes: string[] = [];
  if (draft.audiences.length === 0) notes.push('Chọn ít nhất một đối tượng.');
  if (draft.questions.length === 0) notes.push('Thêm ít nhất một câu hỏi.');
  if (
    draft.questions.some(
      (question) => CHOICE_TYPES.includes(question.questionType) && question.options.length < 2,
    )
  )
    notes.push('Câu hỏi lựa chọn cần tối thiểu hai phương án.');
  return notes;
}

/** `/association/community/surveys/new` and `/:surveyId/edit` (DRAFT only). */
export function SurveyEditorPage() {
  const { surveyId } = useParams();
  const { tenantId } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyId ? surveyApi.get(tenantId, surveyId, signal) : Promise.resolve(null),
    [tenantId, surveyId],
  );
  const survey = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={surveyId ? 'Chỉnh sửa khảo sát' : 'Tạo khảo sát'}
        description="Khảo sát được lưu nháp; mở khảo sát là bước riêng trên trang chi tiết."
        breadcrumbs={[
          { label: 'Cộng đồng' },
          { label: 'Khảo sát', to: communityAdminPaths.surveys },
          { label: surveyId ? 'Chỉnh sửa' : 'Khảo sát mới' },
        ]}
      />
      {surveyId ? (
        <ResourceView resource={survey} errorCopy={SURVEY_ERRORS}>
          {(data) =>
            data && data.status !== 'DRAFT' ? (
              <Alert tone="warning" title="Khảo sát không còn là bản nháp">
                Bảng hỏi đã cố định.{' '}
                <Link
                  className="text-primary underline"
                  to={communityAdminPaths.survey(data.surveyId)}
                >
                  Xem khảo sát
                </Link>
              </Alert>
            ) : (
              <SurveyForm tenantId={tenantId} survey={data} />
            )
          }
        </ResourceView>
      ) : (
        <SurveyForm tenantId={tenantId} survey={null} />
      )}
    </div>
  );
}

function SurveyForm({ tenantId, survey }: { tenantId: string; survey: SurveyDto | null }) {
  const navigate = useNavigate();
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
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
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
        <CheckboxField
          label="Trả lời ẩn danh"
          checked={draft.anonymousResponse}
          description="Hệ thống không lưu tài khoản hay doanh nghiệp cùng câu trả lời."
          onChange={(checked) => set('anonymousResponse', checked)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
          <p className="text-body text-fg-muted">Chưa có câu hỏi. Bấm “Thêm câu hỏi” để bắt đầu.</p>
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
                      onChange={(checked) => setQuestion(question.key, { isRequired: checked })}
                    />
                  </div>
                </div>
                {CHOICE_TYPES.includes(question.questionType) ? (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-body font-medium text-fg-secondary">Phương án</legend>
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
                              options: question.options.filter((other) => other.key !== option.key),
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
                            options: [...question.options, { key: nextKey(), optionText: '' }],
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

      {readiness.length > 0 ? (
        <Alert tone="info" title="Có thể lưu nháp. Trước khi mở khảo sát:">
          <ul className="list-disc pl-5">
            {readiness.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <MutationError message={failure} />
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="outline"
          disabled={save.pending}
          onClick={() =>
            void navigate(
              survey ? communityAdminPaths.survey(survey.surveyId) : communityAdminPaths.surveys,
            )
          }
        >
          Hủy
        </Button>
        <Button type="submit" loading={save.pending}>
          Lưu bản nháp
        </Button>
      </div>
    </form>
  );
}
