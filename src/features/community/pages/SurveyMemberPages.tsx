import { SurveyCard, ParticipationFilters } from '../components/ParticipationCards';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  PageHeader,
  Panel,
  StatusPanel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { communityMemberPaths } from '../communityPaths';
import { MutationError, PagedList, ResourceView, When } from '../components/CommunityUi';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import type {
  SurveyAnswerInput,
  SurveyParticipationDto,
  SurveyQuestionDto,
  SurveySubmissionReceipt,
} from '../model/contracts';
import { useBusinessCommunity } from '../model/scopeContext';
import { CommunityPageHero } from '../components/CommunityPageHero';

const PARTICIPANT_ERRORS: CommunityErrorCopy = {
  forbidden:
    'Doanh nghiệp không thuộc đối tượng của khảo sát này, hoặc tư cách hội viên tại hiệp hội chưa ở trạng thái hoạt động.',
  notFound: 'Khảo sát không tồn tại hoặc không còn mở.',
  conflict: 'Khảo sát đã đóng hoặc chưa đến thời gian nhận câu trả lời.',
  validation: 'Câu trả lời chưa hợp lệ. Kiểm tra các câu bắt buộc và định dạng số.',
};

/** Eligible open surveys or the authenticated company's submitted history; server-paged. */
export function AvailableSurveysPage() {
  const { current } = useBusinessCommunity();
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'submitted' ? 'submitted' : 'pending';
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.available(current.tenantId, { page, pageSize: 12, view }, signal),
    [current.tenantId, page, view],
  );
  const surveys = useAsyncResource(loader);
  return (
    <div className="biz-community-page biz-community-surveys flex flex-col gap-6">
      <CommunityPageHero icon="document" label="Khảo sát hội viên">
        <PageHeader
          title="Khảo sát"
          description="Trả lời khảo sát của hiệp hội và theo dõi những khảo sát doanh nghiệp đã hoàn thành."
          breadcrumbs={[
            { label: 'Cộng đồng', to: communityMemberPaths.home },
            { label: 'Khảo sát' },
          ]}
        />
      </CommunityPageHero>
      <ParticipationFilters
        label="Lọc khảo sát"
        value={view}
        items={[
          { value: 'pending', label: 'Chưa trả lời' },
          { value: 'submitted', label: 'Đã trả lời' },
        ]}
        onChange={(value) => {
          setPage(1);
          setParams({ view: value });
        }}
      />
      <Panel flush>
        <ResourceView resource={surveys} errorCopy={PARTICIPANT_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              controlsBesideSummary
              loading={surveys.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'check',
                title:
                  view === 'submitted'
                    ? 'Chưa có khảo sát đã trả lời'
                    : 'Không có khảo sát cần trả lời',
                description:
                  view === 'submitted'
                    ? 'Những khảo sát doanh nghiệp đã trả lời sẽ được lưu ở đây.'
                    : 'Khi hiệp hội mở khảo sát dành cho doanh nghiệp, khảo sát sẽ xuất hiện tại đây.',
              }}
            >
              {(items) => (
                <div className="grid gap-4 p-5 md:grid-cols-2">
                  {items.map((survey) => (
                    <SurveyCard key={survey.surveyId} survey={survey} />
                  ))}
                </div>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

/** `/business/community/surveys/:surveyId`. */
export function SurveyResponsePage() {
  const { surveyId = '' } = useParams();
  const [params] = useSearchParams();
  const { current, associations, select } = useBusinessCommunity();
  const requestedTenant = params.get('tenantId');
  const tenantId = requestedTenant || current.tenantId;
  useEffect(() => {
    if (
      requestedTenant &&
      requestedTenant !== current.tenantId &&
      associations.some((a) => a.tenantId === requestedTenant)
    )
      select(requestedTenant);
  }, [requestedTenant, current.tenantId, associations, select]);
  const loader = useCallback(
    (signal: AbortSignal) => surveyApi.participation(tenantId, surveyId, signal),
    [tenantId, surveyId],
  );
  const survey = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <ResourceView resource={survey} errorCopy={PARTICIPANT_ERRORS}>
        {(data) => (
          <SurveyResponseForm
            key={`${tenantId}:${data.surveyId}`}
            tenantId={tenantId}
            survey={data}
          />
        )}
      </ResourceView>
      <Link className="text-primary underline" to={communityMemberPaths.surveys}>
        Về danh sách khảo sát
      </Link>
    </div>
  );
}

interface AnswerDraft {
  text: string;
  number: string;
  optionIds: string[];
}

const EMPTY: AnswerDraft = { text: '', number: '', optionIds: [] };
const RATING_SCALE = [1, 2, 3, 4, 5] as const;
const DECIMAL = /^-?\d+(?:[.,]\d{1,4})?$/;

function answered(question: SurveyQuestionDto, draft: AnswerDraft): boolean {
  switch (question.questionType) {
    case 'TEXT':
      return draft.text.trim().length > 0;
    case 'NUMBER':
    case 'RATING':
      return draft.number.trim().length > 0;
    default:
      return draft.optionIds.length > 0;
  }
}

function validateAnswers(questions: SurveyQuestionDto[], answers: Record<string, AnswerDraft>) {
  const errors: Record<string, string> = {};
  for (const question of questions) {
    const draft = answers[question.questionId] ?? EMPTY;
    if (!answered(question, draft)) {
      if (question.isRequired) errors[question.questionId] = 'Câu hỏi này bắt buộc.';
      continue;
    }
    if (question.questionType === 'NUMBER' && !DECIMAL.test(draft.number.trim()))
      errors[question.questionId] = 'Nhập một số (tối đa 4 chữ số thập phân).';
    if (question.questionType === 'RATING' && !/^[1-5]$/.test(draft.number))
      errors[question.questionId] = 'Chọn điểm từ 1 đến 5.';
    if (question.questionType === 'TEXT' && draft.text.length > 10_000)
      errors[question.questionId] = 'Câu trả lời tối đa 10.000 ký tự.';
  }
  return errors;
}

function toAnswers(questions: SurveyQuestionDto[], answers: Record<string, AnswerDraft>) {
  return questions.flatMap((question): SurveyAnswerInput[] => {
    const draft = answers[question.questionId] ?? EMPTY;
    if (!answered(question, draft)) return [];
    switch (question.questionType) {
      case 'TEXT':
        return [{ questionId: question.questionId, textValue: draft.text.trim() }];
      case 'NUMBER':
      case 'RATING':
        return [
          { questionId: question.questionId, numberValue: Number(draft.number.replace(',', '.')) },
        ];
      default:
        return [{ questionId: question.questionId, optionIds: draft.optionIds }];
    }
  });
}

function SurveyResponseForm({
  tenantId,
  survey,
}: {
  tenantId: string;
  survey: SurveyParticipationDto;
}) {
  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SurveySubmissionReceipt | null>(null);
  const submitAction = useSubmitAction((signal, payload: SurveyAnswerInput[]) =>
    surveyApi.submit(tenantId, survey.surveyId, payload, signal),
  );
  const completed = survey.questions.filter((question) =>
    answered(question, answers[question.questionId] ?? EMPTY),
  ).length;
  const questions = [...survey.questions].sort((a, b) => a.sortOrder - b.sortOrder);
  const update = (questionId: string, patch: Partial<AnswerDraft>) =>
    setAnswers((current) => ({
      ...current,
      [questionId]: { ...(current[questionId] ?? EMPTY), ...patch },
    }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateAnswers(questions, answers);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      setFailure('Vui lòng hoàn thành các câu được đánh dấu trước khi gửi.');
      return;
    }
    const outcome = await submitAction.run(toAnswers(questions, answers));
    if (outcome.status === 'success') setReceipt(outcome.value);
    else if (outcome.status === 'error')
      setFailure(communityErrorMessage(outcome.error, PARTICIPANT_ERRORS));
  }

  if (receipt || survey.alreadySubmitted) {
    return (
      <StatusPanel
        icon="check"
        title="Đã gửi câu trả lời"
        description={
          <>
            {receipt?.submittedAt ? (
              <>
                Hệ thống đã ghi nhận lúc <When value={receipt.submittedAt} />.{' '}
              </>
            ) : (
              'Doanh nghiệp đã tham gia khảo sát này. '
            )}
            {survey.anonymousResponse
              ? 'Khảo sát ẩn danh: câu trả lời không được lưu kèm tài khoản hay doanh nghiệp.'
              : 'Câu trả lời được lưu kèm tài khoản và doanh nghiệp; ban quản trị có quyền đọc sẽ xem được người gửi và nội dung trả lời.'}
          </>
        }
        actions={
          <Link className={buttonClassName('primary')} to={communityMemberPaths.surveys}>
            Về danh sách khảo sát
          </Link>
        }
      />
    );
  }

  if (survey.status && survey.status !== 'OPEN') {
    return (
      <StatusPanel
        icon="lock"
        title={
          survey.status === 'CANCELLED'
            ? 'Khảo sát đã bị hiệp hội hủy'
            : survey.status === 'SCHEDULED'
              ? 'Khảo sát chưa mở'
              : 'Khảo sát đã đóng'
        }
        description={
          survey.status === 'CANCELLED'
            ? 'Khảo sát không còn nhận câu trả lời.'
            : 'Khảo sát đã đóng hoặc chưa đến thời gian nhận câu trả lời.'
        }
        actions={
          <Link className={buttonClassName('primary')} to={communityMemberPaths.surveys}>
            Về danh sách khảo sát
          </Link>
        }
      />
    );
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <PageHeader
        title={survey.title}
        description={survey.description ?? undefined}
        breadcrumbs={[
          { label: 'Cộng đồng', to: communityMemberPaths.home },
          { label: 'Khảo sát', to: communityMemberPaths.surveys },
          { label: survey.title },
        ]}
      />
      <Alert tone="info">
        {survey.anonymousResponse
          ? 'Khảo sát ẩn danh: hệ thống không lưu tài khoản hay doanh nghiệp cùng câu trả lời.'
          : 'Câu trả lời được lưu kèm tài khoản và doanh nghiệp; ban quản trị có quyền đọc sẽ xem được người gửi và nội dung trả lời.'}{' '}
        Hạn trả lời: <When value={survey.closesAt} />.
      </Alert>
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="mb-2 text-body">
          Đã trả lời {completed}/{questions.length} câu hỏi
        </p>
        <progress
          className="h-2 w-full accent-primary"
          aria-label="Tiến độ trả lời khảo sát"
          value={completed}
          max={Math.max(1, questions.length)}
        />
      </div>
      {questions.map((question, index) => (
        <Panel key={question.questionId}>
          <QuestionField
            index={index}
            question={question}
            value={answers[question.questionId] ?? EMPTY}
            error={errors[question.questionId]}
            onChange={(patch) => update(question.questionId, patch)}
          />
        </Panel>
      ))}
      <MutationError message={failure} />
      <div className="flex justify-end">
        <Button type="submit" loading={submitAction.pending}>
          Gửi câu trả lời
        </Button>
      </div>
    </form>
  );
}

function QuestionField({
  index,
  question,
  value,
  error,
  onChange,
}: {
  index: number;
  question: SurveyQuestionDto;
  value: AnswerDraft;
  error?: string;
  onChange: (patch: Partial<AnswerDraft>) => void;
}) {
  const label = `${index + 1}. ${question.questionText}`;
  const errorId = `answer-${question.questionId}-error`;
  if (question.questionType === 'TEXT') {
    return (
      <TextAreaField
        label={label}
        required={question.isRequired}
        rows={4}
        maxLength={10_000}
        value={value.text}
        error={error}
        onChange={(event) => onChange({ text: event.target.value })}
      />
    );
  }
  if (question.questionType === 'NUMBER') {
    return (
      <TextField
        label={label}
        required={question.isRequired}
        inputMode="decimal"
        value={value.number}
        error={error}
        onChange={(event) => onChange({ number: event.target.value })}
      />
    );
  }
  const options =
    question.questionType === 'RATING'
      ? RATING_SCALE.map((score) => ({ id: String(score), text: String(score) }))
      : [...question.options]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((option) => ({ id: option.optionId, text: option.optionText }));
  const multiple = question.questionType === 'MULTIPLE_CHOICE';
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="flex flex-col gap-2">
      <legend className="mb-1 text-body font-medium text-fg">
        {label}
        {question.isRequired ? (
          <span className="text-danger" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
        {multiple ? (
          <span className="block text-caption text-fg-secondary">Có thể chọn nhiều phương án.</span>
        ) : null}
        {question.questionType === 'RATING' ? (
          <span className="block text-caption text-fg-secondary">
            Thang điểm 1 (thấp) – 5 (cao).
          </span>
        ) : null}
      </legend>
      <div
        className={
          question.questionType === 'RATING' ? 'flex flex-wrap gap-2' : 'flex flex-col gap-2'
        }
      >
        {options.map((option) => {
          const checked =
            question.questionType === 'RATING'
              ? value.number === option.id
              : value.optionIds.includes(option.id);
          return (
            <label
              key={option.id}
              className={[
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-body',
                checked ? 'border-primary bg-primary-subtle' : 'border-border-strong bg-surface',
              ].join(' ')}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`question-${question.questionId}`}
                checked={checked}
                className="h-4 w-4 accent-primary"
                onChange={(event) => {
                  if (question.questionType === 'RATING') onChange({ number: option.id });
                  else if (multiple)
                    onChange({
                      optionIds: event.target.checked
                        ? [...value.optionIds, option.id]
                        : value.optionIds.filter((id) => id !== option.id),
                    });
                  else onChange({ optionIds: [option.id] });
                }}
              />
              {option.text}
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
