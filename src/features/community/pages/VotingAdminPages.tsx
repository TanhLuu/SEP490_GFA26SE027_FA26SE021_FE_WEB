import { VOTING_STATUSES, type VotingStatus } from '../model/contracts';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FilterTabs, ListPanel, ListToolbar, RowIconButton } from '@/shared/ui/ListToolbar';

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

import {
  Alert,
  Button,
  buttonClassName,
  DataTable,
  DetailHeader,
  Icon,
  PageHeader,
  Panel,
  StatusPanel,
} from '@/shared/ui';
import { votingApi } from '../api/votingApi';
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

import { type VotingDto } from '../model/contracts';

import {
  DECISION_RULE_LABELS,
  draftExpired,
  RESULT_VISIBILITY_LABELS,
  votingBadge,
  votingTimeUp,
  votingStatus,
} from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';

import { VotingForm } from '../components/VotingForm';
import { DetailColumns, DetailFacts } from '../components/DetailFacts';
import { DetailTabs } from '@/shared/ui/DetailTabs';
import {
  VotingParticipants,
  ManagementResults,
  OpenSessionDialog,
  VoterListNotice,
} from '../components/VotingSessionPanels';
import { VOTING_ERRORS } from '../model/votingLabels';

const PAGE_SIZE = 20;

function VotingUnavailable() {
  return (
    <StatusPanel
      icon="lock"
      title="Biểu quyết chưa được bật cho hiệp hội"
      description="Tính năng biểu quyết là tùy chọn theo gói nền tảng và do Quản trị nền tảng bật. Khi được bật, các phiên biểu quyết sẽ hiển thị tại đây."
    />
  );
}

/** `/association/community/voting`. */
export function VotingListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const navigate = useNavigate();
  const now = useCommunityTime();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [status, setStatus] = useState<VotingStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      votingApi.list(tenantId, { page, pageSize, status: status || undefined }, signal),
    [tenantId, page, pageSize, status],
  );
  const sessions = useAsyncResource(loader);
  const disabled = sessions.status === 'error' && sessions.error.category === 'forbidden';
  const { reload } = sessions;
  // The system moves open sessions on by itself (takes the voter list at the start, closes at the end). Reload only
  // while a listed session is waiting for such a step, so the list never shows a state that has already passed.
  const pendingSteps = (sessions.data?.items ?? [])
    .filter((item) => item.status === 'OPEN')
    .map((item) =>
      item.phase === 'PREPARING'
        ? 0
        : item.phase === 'SCHEDULED'
          ? Date.parse(item.opensAt)
          : Date.parse(item.closesAt),
    )
    .join(',');
  useEffect(() => {
    if (!pendingSteps || sessions.status === 'loading') return;
    const due = pendingSteps.split(',').map(Number);
    const timer = window.setInterval(() => {
      const current = Date.now();
      if (due.some((at) => current >= at)) reload();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [pendingSteps, reload, sessions.status]);
  const canManage = allows(COMMUNITY_PERMISSIONS.votingManage) && !disabled;
  return (
    <ManagementWorkspace
      category="Cộng đồng"
      icon="shield"
      header={
        <PageHeader title="Biểu quyết" description="Phiếu kín, kết quả tổng hợp theo quyền." />
      }
    >
      {disabled ? (
        <VotingUnavailable />
      ) : (
        <ListPanel label="Phiên biểu quyết">
          <FilterTabs
            label="Trạng thái biểu quyết"
            value={status}
            options={[
              ['', 'Tất cả'],
              ...VOTING_STATUSES.map((value) => [value, votingStatus(value).label] as const),
            ]}
            onChange={(value) => {
              setStatus(value as VotingStatus | '');
              setPage(1);
            }}
          />
          <ListToolbar>
            <p className="text-[13px] text-fg-secondary">Bấm một dòng để xem chi tiết.</p>
            {canManage ? (
              <div className="ml-auto">
                <Link className={buttonClassName('primary')} to={communityAdminPaths.newVoting}>
                  <Icon name="plus" className="h-4 w-4" />
                  Tạo phiên biểu quyết
                </Link>
              </div>
            ) : null}
          </ListToolbar>
          <ResourceView resource={sessions} errorCopy={VOTING_ERRORS}>
            {(data) => (
              <PagedList
                page={data}
                loading={sessions.status === 'loading'}
                onPage={setPage}
                pageSize={pageSize}
                onPageSize={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                empty={{
                  icon: 'shield',
                  title: status
                    ? 'Không có phiên biểu quyết ở trạng thái này'
                    : 'Chưa có phiên biểu quyết',
                  description: 'Tạo phiên nháp, thêm phương án và mở khi sẵn sàng.',
                }}
              >
                {(items) => (
                  <DataTable
                    caption="Phiên biểu quyết"
                    rows={items}
                    rowKey={(item) => item.votingSessionId}
                    onRowClick={(item) =>
                      navigate(communityAdminPaths.votingSession(item.votingSessionId))
                    }
                    columns={[
                      {
                        header: 'Phiên biểu quyết',
                        cell: (item) => (
                          <Link
                            to={communityAdminPaths.votingSession(item.votingSessionId)}
                            className="line-clamp-1 font-semibold text-fg hover:text-primary"
                          >
                            {item.title}
                          </Link>
                        ),
                      },
                      {
                        header: 'Trạng thái',
                        cell: (item) => (
                          <CommunityStatus
                            status={votingBadge(item, now)}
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
                            label={`Xem phiên ${item.title}`}
                            onClick={() =>
                              navigate(communityAdminPaths.votingSession(item.votingSessionId))
                            }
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
      )}
    </ManagementWorkspace>
  );
}

/** Who hears about the cancellation: only the members on the voter list, which is taken when the session starts. */
function cancelVotingNote(session: VotingDto): string {
  if (session.status !== 'OPEN') return 'Phiên bị hủy không thể mở lại. Không thể hoàn tác.';
  if (session.eligibilitySnapshottedAt)
    return 'Phiên bị hủy không thể mở lại. Phiếu đã bỏ vẫn được lưu nhưng kết quả không được công bố; hội viên đủ điều kiện sẽ nhận thông báo kèm lý do.';
  if (session.phase === 'SCHEDULED')
    return 'Phiên chưa bắt đầu nên hội viên chưa nhận thông báo mở phiên và cũng sẽ không nhận thông báo hủy. Phiên bị hủy không thể mở lại.';
  return 'Phiên đã đến giờ nhưng chưa chốt xong danh sách cử tri nên chưa ai bỏ phiếu được. Nếu bạn hủy trước khi chốt xong, hội viên sẽ không nhận thông báo. Phiên bị hủy không thể mở lại.';
}

export function VotingDetailPage() {
  const { sessionId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.get(tenantId, sessionId, signal),
    [tenantId, sessionId],
  );
  const session = useAsyncResource(loader);
  const [opening, setOpening] = useState(false);
  const [tab, setTab] = useState<'results' | 'participants'>('results');
  const canManage = allows(COMMUNITY_PERMISSIONS.votingManage);
  const { reload } = session;
  const open = session.data?.status === 'OPEN' ? session.data : null;
  const openUntil = open?.closesAt ?? null;
  // Re-render at the start and the closing time so the badge and actions switch on time.
  const now = useCommunityTime(open?.opensAt, openUntil ?? undefined);
  // Opened ahead: reload once the start passes so the voter list (taken by the system) shows up.
  const awaitingStart = open?.phase === 'SCHEDULED' ? open.opensAt : null;
  // Started without a voter list: keep reloading until the system (or "Chốt ngay") takes it.
  const preparing = open?.phase === 'PREPARING';

  useEffect(() => {
    if (!openUntil || session.status === 'loading') return;
    const deadline = Date.parse(openUntil);
    const start = awaitingStart ? Date.parse(awaitingStart) : null;
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (preparing || (start !== null && now >= start) || now >= deadline) reload();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [openUntil, awaitingStart, preparing, reload, session.status]);

  if (session.status === 'error' && session.error.category === 'forbidden' && !session.data) {
    return <VotingUnavailable />;
  }
  return (
    <div className="flex w-full flex-col gap-6">
      <ResourceView resource={session} errorCopy={VOTING_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = [];
          const sharesResults = data.resultVisibility === 'PUBLISHED_AFTER_CLOSE';
          if (canManage && (data.status === 'OPEN' || data.status === 'DRAFT')) {
            // Without a voter list (scheduled or preparing) nobody can vote: the session can only be cancelled.
            // Past the closing time the system closes it; a manual close would no longer be early.
            if (
              data.status === 'OPEN' &&
              data.eligibilitySnapshottedAt &&
              !votingTimeUp(data, now)
            ) {
              const closeLabel = sharesResults ? 'Đóng phiên và công bố kết quả' : 'Đóng phiên';
              actions.push({
                key: 'close',
                label: closeLabel,
                confirm: {
                  title: `Đóng phiên “${data.title}”?`,
                  description: sharesResults
                    ? 'Việc bỏ phiếu sẽ kết thúc. Hội viên trong danh sách đủ điều kiện sẽ xem được kết quả tổng hợp ngay khi phiên đóng.'
                    : 'Sau khi đóng, không ai có thể bỏ phiếu thêm. Kết quả chỉ hiển thị trong trang quản trị.',
                  confirmLabel: closeLabel,
                },
                // An open session past its closing time is closed by the system within minutes, so a manual close is early.
                reason: { label: 'Lý do đóng sớm', required: true },
                run: (signal, reason) =>
                  votingApi.close(tenantId, data.votingSessionId, signal, reason),
              });
            }
            actions.push({
              key: 'cancel',
              label: 'Hủy phiên',
              variant: 'danger',
              confirm: {
                title: `Hủy phiên “${data.title}”?`,
                description: cancelVotingNote(data),
                confirmLabel: 'Hủy phiên',
                danger: true,
              },
              reason: data.status === 'OPEN' ? { label: 'Lý do hủy', required: true } : undefined,
              run: (signal, reason) =>
                votingApi.cancel(tenantId, data.votingSessionId, signal, reason),
            });
          }
          // Before the voter list is taken there is nobody to count: showing 0/0 would read as a result.
          const hasResults =
            data.status === 'CLOSED' || (data.status === 'OPEN' && !!data.eligibilitySnapshottedAt);
          return (
            <>
              <DetailHeader
                back={{ to: communityAdminPaths.voting, label: 'Quay lại danh sách biểu quyết' }}
                title={data.title}
                wrapTitle
                status={
                  <CommunityStatus
                    status={votingBadge(data, now)}
                    expired={draftExpired(data.status, data.closesAt, now)}
                  />
                }
                meta={data.description ?? undefined}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {canManage && data.status === 'DRAFT' ? (
                      <>
                        <Link
                          className={buttonClassName('outline')}
                          to={communityAdminPaths.editVoting(data.votingSessionId)}
                        >
                          Chỉnh sửa
                        </Link>
                        <Button
                          disabled={
                            data.options.length < 2 || draftExpired(data.status, data.closesAt, now)
                          }
                          onClick={() => setOpening(true)}
                        >
                          Mở phiên
                        </Button>
                      </>
                    ) : null}
                    <LifecycleActions
                      actions={actions}
                      errorCopy={VOTING_ERRORS}
                      onDone={(_, result) => session.setData(() => result as VotingDto)}
                    />
                  </div>
                }
              />
              <VoterListNotice
                tenantId={tenantId}
                session={data}
                canManage={canManage}
                onUpdated={(updated) => session.setData(() => updated)}
              />
              {data.eligibilitySnapshottedAt && votingTimeUp(data, now) ? (
                <Alert tone="info" title="Đã hết thời gian bỏ phiếu">
                  Hệ thống không nhận thêm phiếu và sẽ đóng phiên, tổng hợp kết quả trong ít phút.
                </Alert>
              ) : null}
              {draftExpired(data.status, data.closesAt, now) ? (
                <Alert tone="warning">
                  Đã quá giờ đóng phiên. Vui lòng cập nhật thời gian trước khi mở biểu quyết.
                </Alert>
              ) : null}
              <DetailColumns
                asideLabel="Cấu hình phiên biểu quyết"
                navigation={
                  hasResults ? (
                    <DetailTabs<'results' | 'participants'>
                      label="Phiên biểu quyết"
                      idPrefix="voting"
                      active={tab}
                      onSelect={setTab}
                      tabs={[
                        { id: 'results', label: 'Kết quả' },
                        { id: 'participants', label: 'Người tham gia' },
                      ]}
                    />
                  ) : null
                }
                main={
                  hasResults ? (
                    <>
                      <div
                        id="voting-tab-panel"
                        role="tabpanel"
                        aria-labelledby={`voting-${tab}-tab`}
                      >
                        {tab === 'results' ? (
                          <ManagementResults tenantId={tenantId} session={data} />
                        ) : (
                          <VotingParticipants
                            tenantId={tenantId}
                            sessionId={data.votingSessionId}
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {canManage && data.status === 'DRAFT' && data.options.length < 2 ? (
                        <Alert tone="info">Cần tối thiểu hai phương án trước khi mở phiên.</Alert>
                      ) : null}
                      <Panel title={`Phương án (${data.options.length})`}>
                        {data.options.length === 0 ? (
                          <p className="text-body text-fg-muted">Chưa có phương án.</p>
                        ) : (
                          <ol className="flex flex-col divide-y divide-border">
                            {data.options.map((option, index) => (
                              <li
                                key={option.votingOptionId}
                                className="flex gap-3 py-2.5 text-body"
                              >
                                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-caption font-semibold text-primary">
                                  {index + 1}
                                </span>
                                {option.optionText}
                              </li>
                            ))}
                          </ol>
                        )}
                      </Panel>
                    </>
                  )
                }
                aside={
                  <Panel title="Cấu hình">
                    <DetailFacts
                      items={[
                        { label: 'Mở lúc', value: <When value={data.opensAt} /> },
                        { label: 'Đóng lúc', value: <When value={data.closesAt} /> },
                        { label: 'Quy tắc', value: DECISION_RULE_LABELS[data.decisionRule] },
                        {
                          label: 'Tham gia tối thiểu',
                          value:
                            data.minimumTurnoutPercent == null
                              ? 'Chưa áp dụng'
                              : `${data.minimumTurnoutPercent}%`,
                        },
                        {
                          label: 'Ngưỡng',
                          value:
                            data.thresholdPercent !== null ? `${data.thresholdPercent}%` : null,
                        },
                        {
                          label: data.publishedAt ? 'Đã công bố lúc' : 'Hiển thị kết quả',
                          value: data.publishedAt ? (
                            <When value={data.publishedAt} />
                          ) : (
                            RESULT_VISIBILITY_LABELS[data.resultVisibility]
                          ),
                        },
                        {
                          label: 'Chốt danh sách',
                          value:
                            data.eligibilitySnapshottedAt || data.status !== 'OPEN' ? (
                              <When value={data.eligibilitySnapshottedAt} />
                            ) : data.phase === 'PREPARING' ? (
                              'Chưa chốt được — hệ thống đang thử lại'
                            ) : (
                              <>
                                Sẽ chốt lúc <When value={data.opensAt} />
                              </>
                            ),
                        },
                        { label: 'Đóng thực tế', value: <When value={data.closedAt} /> },
                        ...(data.closeReason
                          ? [{ label: 'Lý do đóng sớm', value: data.closeReason }]
                          : []),
                        ...(data.cancellationReason
                          ? [{ label: 'Lý do hủy', value: data.cancellationReason }]
                          : []),
                      ]}
                    />
                  </Panel>
                }
              />
              <OpenSessionDialog
                open={opening}
                tenantId={tenantId}
                session={data}
                onClose={(updated) => {
                  setOpening(false);
                  if (updated) session.setData(() => updated);
                }}
              />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** `/association/community/voting/new` and `/:sessionId/edit` (DRAFT only). */
export function VotingEditorPage() {
  const { sessionId } = useParams();
  const { tenantId } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) =>
      sessionId ? votingApi.get(tenantId, sessionId, signal) : Promise.resolve(null),
    [tenantId, sessionId],
  );
  const session = useAsyncResource(loader);
  if (session.status === 'error' && session.error.category === 'forbidden')
    return <VotingUnavailable />;
  return (
    <EditorPage
      title={sessionId ? 'Chỉnh sửa phiên biểu quyết' : 'Tạo phiên biểu quyết'}
      description="Phiên được lưu nháp. Danh sách cử tri được chốt lúc phiên bắt đầu, từ các doanh nghiệp có hội viên còn hiệu lực lúc đó."
      backTo={sessionId ? communityAdminPaths.votingSession(sessionId) : communityAdminPaths.voting}
      backLabel={sessionId ? 'phiên biểu quyết' : 'danh sách biểu quyết'}
    >
      <ResourceView resource={session} errorCopy={VOTING_ERRORS}>
        {(data) =>
          data && data.status !== 'DRAFT' ? (
            <Alert tone="warning" title="Cấu hình phiên đã bị khóa">
              Chỉ phiên nháp mới được chỉnh sửa.{' '}
              <Link
                className="text-primary underline"
                to={communityAdminPaths.votingSession(data.votingSessionId)}
              >
                Xem phiên
              </Link>
            </Alert>
          ) : (
            <VotingForm tenantId={tenantId} session={data} />
          )
        }
      </ResourceView>
    </EditorPage>
  );
}
