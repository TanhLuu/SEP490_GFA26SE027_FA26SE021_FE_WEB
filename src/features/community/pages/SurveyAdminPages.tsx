import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterTabs, ListPanel, ListToolbar, RowIconButton } from '@/shared/ui/ListToolbar';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  buttonClassName,
  DataTable,
  DetailHeader,
  Icon,
  PageHeader,
  Pagination,
  Panel,
} from '@/shared/ui';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import { surveyApi } from '../api/surveyApi';
import { communityAdminPaths } from '../communityPaths';
import {
  CommunityStatus,
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { useCommunityTime } from '../hooks/useCommunityTime';
import { EditorPage } from '../components/EditorLayout';
import { SURVEY_STATUSES, type SurveyDto, type SurveyStatus } from '../model/contracts';
import { AUDIENCE_LABELS, draftExpired, QUESTION_TYPE_LABELS, surveyStatus } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';
import { SurveyResultsPanel } from '../components/SurveyResults';
import { SurveyResponsesPanel } from '../components/SurveyResponses';
import { DetailColumns, DetailFacts } from '../components/DetailFacts';
import { SurveyForm } from '../components/SurveyForm';
import { SURVEY_ERRORS } from '../model/surveyLabels';

const PAGE_SIZE = 20;

/** `/association/community/surveys`. */
export function SurveyListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const navigate = useNavigate();
  const now = useCommunityTime();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [status, setStatus] = useState<SurveyStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      surveyApi.list(tenantId, { page, pageSize, status: status || undefined }, signal),
    [tenantId, page, pageSize, status],
  );
  const surveys = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.surveyManage);
  return (
    <ManagementWorkspace
      category="Cộng đồng"
      icon="check"
      header={<PageHeader title="Khảo sát" description="Thu thập ý kiến của hội viên." />}
    >
      <ListPanel label="Khảo sát">
        <FilterTabs
          label="Trạng thái khảo sát"
          value={status}
          options={[
            ['', 'Tất cả'],
            ...SURVEY_STATUSES.map((value) => [value, surveyStatus(value).label] as const),
          ]}
          onChange={(value) => {
            setPage(1);
            setStatus(value as SurveyStatus | '');
          }}
        />
        <ListToolbar>
          <p className="text-[13px] text-fg-secondary">Bấm một dòng để xem chi tiết.</p>
          {canManage ? (
            <div className="ml-auto">
              <Link className={buttonClassName('primary')} to={communityAdminPaths.newSurvey}>
                <Icon name="plus" className="h-4 w-4" />
                Tạo khảo sát
              </Link>
            </div>
          ) : null}
        </ListToolbar>
        <ResourceView resource={surveys} errorCopy={SURVEY_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={surveys.status === 'loading'}
              onPage={setPage}
              pageSize={pageSize}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              empty={{
                icon: 'check',
                title: status ? 'Không có khảo sát ở trạng thái này' : 'Chưa có khảo sát nào',
                description: 'Tạo khảo sát để thu thập ý kiến của hội viên.',
              }}
            >
              {(items) => (
                <DataTable
                  caption="Khảo sát"
                  rows={items}
                  rowKey={(item) => item.surveyId}
                  onRowClick={(item) => navigate(communityAdminPaths.survey(item.surveyId))}
                  columns={[
                    {
                      header: 'Khảo sát',
                      cell: (item) => (
                        <div className="min-w-0">
                          <Link
                            to={communityAdminPaths.survey(item.surveyId)}
                            className="line-clamp-1 font-semibold text-fg hover:text-primary"
                          >
                            {item.title}
                          </Link>
                          <p className="text-xs text-fg-secondary">
                            {item.anonymousResponse ? 'Ẩn danh' : 'Hội viên'}
                            {item.questionCount !== undefined
                              ? ` · ${item.questionCount.toLocaleString('vi-VN')} câu hỏi`
                              : ''}
                          </p>
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (item) => (
                        <CommunityStatus
                          status={surveyStatus(item.status)}
                          expired={draftExpired(item.status, item.closesAt, now)}
                        />
                      ),
                    },
                    {
                      header: 'Mở',
                      hideOnMobile: true,
                      cell: (item) => <When value={item.opensAt} />,
                    },
                    {
                      header: 'Đóng',
                      hideOnMobile: true,
                      cell: (item) => <When value={item.closesAt} />,
                    },
                    {
                      header: '',
                      align: 'right',
                      cell: (item) => (
                        <RowIconButton
                          icon="chevronRight"
                          label={`Xem khảo sát ${item.title}`}
                          onClick={() => navigate(communityAdminPaths.survey(item.surveyId))}
                        />
                      ),
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </ListPanel>
    </ManagementWorkspace>
  );
}

type SurveyTab = 'questions' | 'results' | 'responses';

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
  const [chosen, setChosen] = useState<SurveyTab | null>(null);
  const now = useCommunityTime();

  return (
    <div className="flex w-full flex-col gap-6">
      <ResourceView resource={survey} errorCopy={SURVEY_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = [];
          const command =
            (key: 'open' | 'close' | 'cancel') => (signal: AbortSignal, reason?: string) =>
              surveyApi.transition(tenantId, data.surveyId, key, signal, reason);
          // A draft without a closing time, or past it, is fixed in the editor before it can open.
          const timeToFix =
            data.status === 'DRAFT' &&
            (!data.closesAt || draftExpired(data.status, data.closesAt, now));
          if (canManage && data.status === 'DRAFT' && !timeToFix) {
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
          // A survey that has not reached its opening time is cancelled, not closed.
          if (canManage && data.status === 'OPEN') {
            actions.push({
              key: 'close',
              label: 'Đóng khảo sát',
              confirm: {
                title: `Đóng khảo sát “${data.title}”?`,
                description:
                  'Bạn đang đóng khảo sát' +
                  (data.closesAt ? ' trước hạn ' + formatDateTime(data.closesAt) : '') +
                  '. Hội viên chưa trả lời sẽ không thể gửi phản hồi. Không thể mở lại khảo sát.',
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
                  data.status === 'DRAFT'
                    ? 'Hủy bản nháp này? Không thể hoàn tác.'
                    : data.status === 'SCHEDULED' && data.opensAt && now < Date.parse(data.opensAt)
                      ? 'Khảo sát chưa đến giờ mở. Nếu hủy trước giờ mở, hội viên sẽ không nhận thông báo. Không thể hoàn tác.'
                      : 'Khảo sát bị hủy sẽ không nhận thêm câu trả lời. Hội viên thuộc đối tượng sẽ nhận thông báo kèm lý do. Không thể hoàn tác.',
                confirmLabel: 'Hủy khảo sát',
                danger: true,
              },
              reason: data.status === 'DRAFT' ? undefined : { label: 'Lý do hủy', required: true },
              run: command('cancel'),
            });
          }
          const hasResults = data.status !== 'DRAFT';
          const tabs = [
            ...(hasResults ? [{ id: 'results' as const, label: 'Kết quả' }] : []),
            ...(hasResults && !data.anonymousResponse
              ? [{ id: 'responses' as const, label: 'Phản hồi' }]
              : []),
            { id: 'questions' as const, label: 'Bảng hỏi', count: data.questions.length },
          ];
          const tab = tabs.find((item) => item.id === chosen)?.id ?? tabs[0]?.id ?? 'questions';
          return (
            <>
              <DetailHeader
                back={{ to: communityAdminPaths.surveys, label: 'Quay lại danh sách khảo sát' }}
                title={data.title}
                wrapTitle
                status={
                  <CommunityStatus
                    status={surveyStatus(data.status)}
                    expired={draftExpired(data.status, data.closesAt, now)}
                  />
                }
                meta={data.description ?? undefined}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && data.status === 'DRAFT' ? (
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.editSurvey(data.surveyId)}
                      >
                        Chỉnh sửa
                      </Link>
                    ) : null}
                    <LifecycleActions
                      actions={actions}
                      errorCopy={SURVEY_ERRORS}
                      onDone={(_, result) => survey.setData(() => result as SurveyDto)}
                    />
                  </div>
                }
              />
              {timeToFix ? (
                <Alert tone="warning">
                  {data.closesAt
                    ? 'Đã quá giờ đóng khảo sát. Vui lòng cập nhật thời gian trước khi mở khảo sát.'
                    : 'Khảo sát chưa có thời điểm đóng. Chỉnh sửa để bổ sung rồi mới mở được.'}
                </Alert>
              ) : null}
              <DetailColumns
                asideLabel="Thiết lập khảo sát"
                navigation={
                  tabs.length > 1 ? (
                    <DetailTabs<SurveyTab>
                      label="Khảo sát"
                      idPrefix="survey"
                      active={tab}
                      onSelect={setChosen}
                      tabs={tabs}
                    />
                  ) : null
                }
                main={
                  <>
                    <div
                      id="survey-tab-panel"
                      role="tabpanel"
                      aria-labelledby={`survey-${tab}-tab`}
                    >
                      {tab === 'results' ? (
                        <SurveyResultsPanel tenantId={tenantId} survey={data} />
                      ) : tab === 'responses' ? (
                        <SurveyResponsesPanel tenantId={tenantId} survey={data} />
                      ) : (
                        <SurveyQuestions survey={data} />
                      )}
                    </div>
                  </>
                }
                aside={
                  <Panel title="Thiết lập">
                    <DetailFacts
                      items={[
                        {
                          label: 'Câu trả lời',
                          value: data.anonymousResponse ? 'Ẩn danh' : 'Theo doanh nghiệp',
                        },
                        { label: 'Mở lúc', value: <When value={data.opensAt} /> },
                        { label: 'Đóng lúc', value: <When value={data.closesAt} /> },
                        ...(data.cancellationReason
                          ? [{ label: 'Lý do hủy', value: data.cancellationReason }]
                          : []),
                        {
                          label: 'Đối tượng',
                          value:
                            data.audiences.length === 0
                              ? null
                              : data.audiences
                                  .map((audience) =>
                                    audience.audienceType === 'ALL_MEMBERS'
                                      ? AUDIENCE_LABELS.ALL_MEMBERS
                                      : `${AUDIENCE_LABELS[audience.audienceType]}: ${referenceLabel(
                                          audience.audienceType,
                                          audience.audienceId,
                                          catalog.data,
                                        )}`,
                                  )
                                  .join(', '),
                        },
                      ]}
                    />
                    <p className="text-caption text-fg-secondary">
                      {data.anonymousResponse
                        ? 'Câu trả lời không gắn với doanh nghiệp gửi.'
                        : 'Hiệp hội xem được doanh nghiệp và người gửi của từng phản hồi.'}
                    </p>
                  </Panel>
                }
              />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** Questions of one page: with the tabs and the panel header they fit a laptop screen. */
const QUESTIONS_PAGE_SIZE = 4;

/** The questionnaire, a few questions per page, each option as a small chip. */
function SurveyQuestions({ survey }: { survey: SurveyDto }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(survey.questions.length / QUESTIONS_PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = survey.questions.slice(
    (current - 1) * QUESTIONS_PAGE_SIZE,
    current * QUESTIONS_PAGE_SIZE,
  );
  return (
    <Panel flush>
      {survey.questions.length === 0 ? (
        <p className="p-5 text-body text-fg-muted">Chưa có câu hỏi.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-border">
          {shown.map((question, offset) => (
            <li key={question.questionId} className="flex gap-3 px-5 py-3.5">
              <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold text-primary">
                {(current - 1) * QUESTIONS_PAGE_SIZE + offset + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-body font-medium text-fg">
                  {question.questionText}
                  {question.isRequired ? (
                    <span className="text-danger" title="Bắt buộc">
                      {' '}
                      *
                    </span>
                  ) : null}
                </p>
                <p className="text-caption text-fg-secondary">
                  {QUESTION_TYPE_LABELS[question.questionType]}
                  {question.isRequired ? ' · Bắt buộc' : ''}
                </p>
                {question.options.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {question.options.map((option) => (
                      <li
                        key={option.optionId}
                        className="rounded-pill border border-border bg-subtle/50 px-2.5 py-0.5 text-caption text-fg"
                      >
                        {option.optionText}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
      {pages > 1 ? (
        <div className="border-t border-border">
          <Pagination
            page={current}
            totalPages={pages}
            totalCount={survey.questions.length}
            controlsBesideSummary
            onPageChange={setPage}
          />
        </div>
      ) : null}
    </Panel>
  );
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
    <EditorPage
      title={surveyId ? 'Chỉnh sửa khảo sát' : 'Tạo khảo sát'}
      description="Khảo sát được lưu nháp; mở khảo sát là bước riêng trên trang chi tiết."
      backTo={surveyId ? communityAdminPaths.survey(surveyId) : communityAdminPaths.surveys}
      backLabel={surveyId ? 'khảo sát' : 'danh sách khảo sát'}
    >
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
    </EditorPage>
  );
}
