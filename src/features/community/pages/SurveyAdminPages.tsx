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
  DetailList,
  Icon,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { surveyApi } from '../api/surveyApi';
import { communityAdminPaths } from '../communityPaths';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { EditorPage } from '../components/EditorLayout';
import { SURVEY_STATUSES, type SurveyDto, type SurveyStatus } from '../model/contracts';
import { AUDIENCE_LABELS, QUESTION_TYPE_LABELS, surveyStatus } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';
import { SurveyResultsPanel } from '../components/SurveyResults';
import { SurveyForm } from '../components/SurveyForm';
import { SURVEY_ERRORS } from '../model/surveyLabels';

const PAGE_SIZE = 20;

/** `/association/community/surveys`. */
export function SurveyListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const navigate = useNavigate();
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
                      cell: (item) => <StatusBadge {...surveyStatus(item.status)} />,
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
    <div className="flex w-full flex-col gap-6">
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
              <DetailHeader
                back={{ to: communityAdminPaths.surveys, label: 'Quay lại danh sách khảo sát' }}
                title={data.title}
                wrapTitle
                status={<StatusBadge {...surveyStatus(data.status)} />}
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
