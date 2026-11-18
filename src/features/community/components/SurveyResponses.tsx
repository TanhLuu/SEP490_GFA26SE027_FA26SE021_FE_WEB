import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, Panel } from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import type { CommunityPage, SurveyDto, SurveyResponseDetail } from '../model/contracts';
import { SURVEY_ERRORS } from '../model/surveyLabels';
import { PagedList, ResourceView, When } from './CommunityUi';

export function SurveyResponsesPanel({
  tenantId,
  survey,
}: {
  tenantId: string;
  survey: SurveyDto;
}) {
  if (survey.anonymousResponse) return null;
  return (
    <IdentifiedResponses
      key={`${tenantId}:${survey.surveyId}`}
      tenantId={tenantId}
      survey={survey}
    />
  );
}

function IdentifiedResponses({ tenantId, survey }: { tenantId: string; survey: SurveyDto }) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.responses(tenantId, survey.surveyId, { page, pageSize: 20 }, signal),
    [tenantId, survey.surveyId, page],
  );
  const responses = useAsyncResource(loader, survey.status);
  const readable =
    responses.error?.status === 401 || responses.error?.status === 403
      ? { ...responses, data: null }
      : responses;
  return (
    <Panel
      title="Phản hồi chi tiết"
      description="Khảo sát không ẩn danh: xem người gửi, doanh nghiệp và nội dung từng phản hồi."
      actions={
        <Button
          variant="outline"
          loading={responses.status === 'loading'}
          onClick={responses.reload}
        >
          Làm mới
        </Button>
      }
    >
      <ResourceView<CommunityPage<SurveyResponseDetail>>
        resource={readable}
        errorCopy={SURVEY_ERRORS}
      >
        {(data) => (
          <PagedList
            page={data}
            loading={responses.status === 'loading'}
            onPage={setPage}
            empty={{
              title: 'Chưa có phản hồi',
              description: 'Thông tin người gửi sẽ xuất hiện khi hội viên trả lời.',
            }}
          >
            {(items) => (
              <div className="flex flex-col gap-4">
                {items.map((response) => (
                  <SurveyResponseCard
                    key={response.responseId}
                    response={response}
                    survey={survey}
                  />
                ))}
              </div>
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

function SurveyResponseCard({
  response,
  survey,
}: {
  response: SurveyResponseDetail;
  survey: SurveyDto;
}) {
  return (
    <article className="rounded-xl border border-border p-4">
      <dl className="mb-4 grid gap-2 text-body">
        <div>
          <dt className="text-fg-secondary">Doanh nghiệp</dt>
          <dd className="font-semibold">
            {response.companyName || 'Chưa có tên doanh nghiệp trong danh bạ hiện tại'}
          </dd>
        </div>
        <div>
          <dt className="text-fg-secondary">Người gửi</dt>
          <dd>{response.accountName || 'Chưa có tên người gửi trong danh bạ hiện tại'}</dd>
        </div>
        <div>
          <dt className="text-fg-secondary">Gửi lúc</dt>
          <dd>
            <When value={response.submittedAt} />
          </dd>
        </div>
      </dl>
      <ol className="flex list-decimal flex-col gap-3 pl-5">
        {survey.questions.map((question) => {
          const answer = response.answers.find((a) => a.questionId === question.questionId);
          const choices =
            answer?.optionIds.map(
              (id) =>
                question.options.find((o) => o.optionId === id)?.optionText ??
                'Phương án không còn trong bảng hỏi',
            ) ?? [];
          const value =
            answer?.textValue ??
            (answer?.numberValue != null
              ? answer.numberValue.toLocaleString('vi-VN')
              : choices.join('; '));
          return (
            <li key={question.questionId}>
              <p className="font-semibold">{question.questionText}</p>
              <p className="whitespace-pre-wrap text-body">{value || 'Không trả lời'}</p>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
