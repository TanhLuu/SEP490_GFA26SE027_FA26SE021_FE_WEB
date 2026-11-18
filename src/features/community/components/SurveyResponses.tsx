import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, DataTable, FormDialog, Panel } from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import type { CommunityPage, SurveyDto, SurveyResponseDetail } from '../model/contracts';
import { SURVEY_ERRORS } from '../model/surveyLabels';
import { PagedList, ResourceView, When } from './CommunityUi';

/** Responses of one page: with the tabs and the panel header they fit a laptop screen. */
const RESPONSES_PAGE_SIZE = 5;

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
  const [open, setOpen] = useState<SurveyResponseDetail | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.responses(
        tenantId,
        survey.surveyId,
        { page, pageSize: RESPONSES_PAGE_SIZE },
        signal,
      ),
    [tenantId, survey.surveyId, page],
  );
  const responses = useAsyncResource(loader, survey.status);
  const readable =
    responses.error?.status === 401 || responses.error?.status === 403
      ? { ...responses, data: null }
      : responses;
  return (
    <Panel
      flush
      title="Phản hồi chi tiết"
      description="Người gửi, doanh nghiệp và câu trả lời của từng phản hồi."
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
            controlsBesideSummary
            loading={responses.status === 'loading'}
            onPage={setPage}
            empty={{
              title: 'Chưa có phản hồi',
              description: 'Thông tin người gửi sẽ xuất hiện khi hội viên trả lời.',
            }}
          >
            {(items) => (
              <DataTable<SurveyResponseDetail>
                caption="Phản hồi khảo sát"
                rows={items}
                rowKey={(row) => row.responseId}
                onRowClick={setOpen}
                columns={[
                  {
                    header: 'Doanh nghiệp',
                    cell: (row) => row.companyName || 'Chưa có tên trong danh bạ hiện tại',
                  },
                  {
                    header: 'Người gửi',
                    cell: (row) => row.accountName || 'Chưa có tên trong danh bạ hiện tại',
                  },
                  { header: 'Gửi lúc', cell: (row) => <When value={row.submittedAt} /> },
                  {
                    header: '',
                    align: 'right',
                    cell: (row) => (
                      <Button
                        variant="ghost"
                        className="min-h-8! px-3! py-1!"
                        aria-label={`Xem phản hồi của ${row.companyName || row.accountName || 'người gửi'}`}
                        onClick={() => setOpen(row)}
                      >
                        Xem
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </PagedList>
        )}
      </ResourceView>
      {open && readable.data ? (
        <FormDialog
          open
          size="lg"
          title={`Phản hồi của ${open.companyName || 'doanh nghiệp'}`}
          description={
            <>
              {open.accountName || 'Chưa có tên người gửi'} · gửi lúc{' '}
              <When value={open.submittedAt} />
            </>
          }
          onClose={() => setOpen(null)}
        >
          <SurveyAnswers response={open} survey={survey} />
        </FormDialog>
      ) : null}
    </Panel>
  );
}

/** Every question of the survey with this response's answer, in the bảng hỏi order. */
function SurveyAnswers({
  response,
  survey,
}: {
  response: SurveyResponseDetail;
  survey: SurveyDto;
}) {
  return (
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
  );
}
