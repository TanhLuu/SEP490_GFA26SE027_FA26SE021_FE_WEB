import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, Panel } from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { PagedList, ResourceView } from './CommunityUi';
import { type SurveyDto, type SurveyResults } from '../model/contracts';
import { QUESTION_TYPE_LABELS } from '../model/labels';
import { SURVEY_ERRORS } from '../model/surveyLabels';
import { SurveyResponsesPanel } from './SurveyResponses';

export function SurveyResultsPanel({ tenantId, survey }: { tenantId: string; survey: SurveyDto }) {
  const loader = useCallback(
    (signal: AbortSignal) => surveyApi.results(tenantId, survey.surveyId, signal),
    [tenantId, survey.surveyId],
  );
  // Reload results when the lifecycle changes (open → close).
  const results = useAsyncResource(loader, survey.status);
  return (
    <>
      <Panel
        title="Kết quả tổng hợp"
        description={
          survey.anonymousResponse
            ? 'Khảo sát ẩn danh: kết quả và góp ý không kèm danh tính người trả lời.'
            : 'Thống kê chung; thông tin người gửi nằm ở phần Phản hồi chi tiết bên dưới.'
        }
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
      <SurveyResponsesPanel tenantId={tenantId} survey={survey} />
    </>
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

export function SurveyTextAnswers({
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
            controlsBesideSummary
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
