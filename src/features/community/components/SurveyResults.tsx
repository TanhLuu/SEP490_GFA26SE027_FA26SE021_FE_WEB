import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, Icon, Panel } from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { PagedList, ResourceView } from './CommunityUi';
import { type SurveyDto, type SurveyQuestionResult, type SurveyResults } from '../model/contracts';
import { QUESTION_TYPE_LABELS } from '../model/labels';
import { SURVEY_ERRORS } from '../model/surveyLabels';

/** Aggregated results one question at a time, so long questionnaires stay within one screen. */
export function SurveyResultsPanel({ tenantId, survey }: { tenantId: string; survey: SurveyDto }) {
  const loader = useCallback(
    (signal: AbortSignal) => surveyApi.results(tenantId, survey.surveyId, signal),
    [tenantId, survey.surveyId],
  );
  // Reload results when the lifecycle changes (open → close).
  const results = useAsyncResource(loader, survey.status);
  const [index, setIndex] = useState(0);
  return (
    <Panel
      title="Kết quả tổng hợp"
      description={
        survey.anonymousResponse
          ? 'Khảo sát ẩn danh: kết quả và góp ý không kèm danh tính người trả lời.'
          : 'Thống kê chung; người gửi xem ở tab Phản hồi.'
      }
      actions={
        <Button variant="outline" loading={results.status === 'loading'} onClick={results.reload}>
          Làm mới
        </Button>
      }
    >
      <ResourceView resource={results} errorCopy={SURVEY_ERRORS}>
        {(data) => {
          if (data.totalResponses === 0 || data.questions.length === 0)
            return <p className="text-body text-fg-secondary">Chưa có câu trả lời nào.</p>;
          const current = Math.min(index, data.questions.length - 1);
          const question = data.questions[current];
          if (!question) return null;
          return (
            <div className="flex flex-col gap-4">
              <Participation results={data} />
              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <h3 className="min-w-0 text-body font-semibold text-fg">
                  {current + 1}. {question.questionText}
                </h3>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    className="min-h-8! px-2! py-1!"
                    aria-label="Câu trước"
                    disabled={current === 0}
                    onClick={() => setIndex(current - 1)}
                  >
                    <Icon name="chevron" className="h-4 w-4 rotate-90" />
                  </Button>
                  <span className="text-caption tabular-nums text-fg-secondary">
                    Câu {current + 1}/{data.questions.length}
                  </span>
                  <Button
                    variant="ghost"
                    className="min-h-8! px-2! py-1!"
                    aria-label="Câu sau"
                    disabled={current === data.questions.length - 1}
                    onClick={() => setIndex(current + 1)}
                  >
                    <Icon name="chevron" className="h-4 w-4 -rotate-90" />
                  </Button>
                </div>
              </div>
              <QuestionResult question={question} />
              {question.questionType === 'TEXT' ? (
                <SurveyTextAnswers
                  key={question.questionId}
                  tenantId={tenantId}
                  surveyId={survey.surveyId}
                  questionId={question.questionId}
                />
              ) : null}
            </div>
          );
        }}
      </ResourceView>
    </Panel>
  );
}

function Participation({ results }: { results: SurveyResults }) {
  return (
    <p className="text-body text-fg">
      <strong className="tabular-nums">{results.totalResponses}</strong> phản hồi
      {results.participatingCompanies != null ? (
        <>
          {' '}
          · <strong className="tabular-nums">{results.participatingCompanies}</strong> doanh nghiệp
        </>
      ) : null}
      {results.eligibleCompanies != null ? (
        <span className="text-fg-secondary">
          {' '}
          · {results.eligibleParticipatingCompanies ?? '—'}/{results.eligibleCompanies} doanh nghiệp
          đủ điều kiện đã tham gia
          {results.participationRate != null
            ? ` (${results.participationRate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%)`
            : ''}
        </span>
      ) : null}
    </p>
  );
}

function QuestionResult({ question }: { question: SurveyQuestionResult }) {
  return (
    <section className="flex flex-col gap-2">
      <p className="text-caption text-fg-secondary">
        {QUESTION_TYPE_LABELS[question.questionType]} · {question.answeredCount} lượt trả lời
        {question.average !== null && question.numericCount > 0
          ? ` · Trung bình ${question.average.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}`
          : ''}
      </p>
      {question.options.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {question.options.map((option) => {
            const percentage = option.percentage ?? 0;
            return (
              <li key={option.optionId} className="flex flex-col gap-1">
                <div className="flex justify-between gap-3 text-body">
                  <span>{option.optionText}</span>
                  <span className="shrink-0 tabular-nums text-fg-secondary">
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
  );
}

/** Free-text answers of one question, a few per page. */
export function SurveyTextAnswers({
  tenantId,
  surveyId,
  questionId,
}: {
  tenantId: string;
  surveyId: string;
  questionId: string;
}) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.textAnswers(tenantId, surveyId, questionId, { page, pageSize: 4 }, signal),
    [tenantId, surveyId, questionId, page],
  );
  const answers = useAsyncResource(loader);
  return (
    <ResourceView resource={answers} errorCopy={SURVEY_ERRORS}>
      {(data) => (
        <PagedList
          page={data}
          controlsBesideSummary
          loading={answers.status === 'loading'}
          onPage={setPage}
          empty={{
            title: 'Chưa có góp ý',
            description: 'Câu trả lời sẽ xuất hiện khi hội viên tham gia.',
          }}
        >
          {(items) => (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {items.map((item, index) => (
                <li key={index} className="whitespace-pre-wrap px-4 py-2.5 text-body">
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </PagedList>
      )}
    </ResourceView>
  );
}
