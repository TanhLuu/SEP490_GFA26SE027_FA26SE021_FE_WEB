import { VOTING_STATUSES, type VotingStatus } from '../model/contracts';
import { ActivityCard } from '../components/ActivityCard';
import { StatusTabs } from '@/shared/ui/SectionTabs';

import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

import {
  Alert,
  Button,
  buttonClassName,
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
  StatusPanel,
} from '@/shared/ui';
import { votingApi } from '../api/votingApi';
import { communityAdminPaths } from '../communityPaths';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';

import { type VotingDto } from '../model/contracts';

import { DECISION_RULE_LABELS, RESULT_VISIBILITY_LABELS, votingStatus } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';

import { VotingForm } from '../components/VotingForm';
import {
  VotingParticipants,
  ManagementResults,
  OpenSessionDialog,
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
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<VotingStatus | ''>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      votingApi.list(tenantId, { page, pageSize: PAGE_SIZE, status: status || undefined }, signal),
    [tenantId, page, status],
  );
  const sessions = useAsyncResource(loader);
  const disabled = sessions.status === 'error' && sessions.error.category === 'forbidden';
  const canManage = allows(COMMUNITY_PERMISSIONS.votingManage) && !disabled;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Biểu quyết"
        actions={
          canManage ? (
            <Link className={buttonClassName('primary')} to={communityAdminPaths.newVoting}>
              <span aria-hidden>+</span> Tạo phiên biểu quyết
            </Link>
          ) : undefined
        }
      />
      {disabled ? (
        <VotingUnavailable />
      ) : (
        <>
          <StatusTabs<VotingStatus | ''>
            label="Trạng thái biểu quyết"
            value={status}
            options={[
              { value: '', label: 'Tất cả' },
              ...VOTING_STATUSES.map((value) => ({ value, label: votingStatus(value).label })),
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <ResourceView resource={sessions} errorCopy={VOTING_ERRORS}>
            {(data) => (
              <PagedList
                page={data}
                controlsBesideSummary
                loading={sessions.status === 'loading'}
                onPage={setPage}
                empty={{
                  icon: 'shield',
                  title: status
                    ? 'Không có phiên biểu quyết ở trạng thái này'
                    : 'Chưa có phiên biểu quyết',
                  description: 'Tạo phiên nháp, thêm phương án và mở khi sẵn sàng.',
                }}
              >
                {(items) => (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((item) => (
                      <ActivityCard
                        key={item.votingSessionId}
                        title={item.title}
                        to={communityAdminPaths.votingSession(item.votingSessionId)}
                        status={votingStatus(item.status)}
                        eyebrow={<span>Biểu quyết hội viên</span>}
                      >
                        <p>
                          Mở: <When value={item.opensAt} />
                        </p>
                        <p>
                          Đóng: <When value={item.closesAt} />
                        </p>
                        <p>Phiếu kín · Kết quả tổng hợp theo quyền được cấp</p>
                      </ActivityCard>
                    ))}
                  </div>
                )}
              </PagedList>
            )}
          </ResourceView>
        </>
      )}
    </div>
  );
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
  const canManage = allows(COMMUNITY_PERMISSIONS.votingManage);

  if (session.status === 'error' && session.error.category === 'forbidden' && !session.data) {
    return <VotingUnavailable />;
  }
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <ResourceView resource={session} errorCopy={VOTING_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = [];
          if (canManage && (data.status === 'OPEN' || data.status === 'DRAFT')) {
            if (data.status === 'OPEN') {
              actions.push({
                key: 'close',
                label: 'Đóng phiên',
                confirm: {
                  title: `Đóng phiên “${data.title}”?`,
                  description: 'Sau khi đóng, không ai có thể bỏ phiếu thêm.',
                  confirmLabel: 'Đóng phiên',
                },
                run: (signal) => votingApi.close(tenantId, data.votingSessionId, signal),
              });
            }
            actions.push({
              key: 'cancel',
              label: 'Hủy phiên',
              variant: 'danger',
              confirm: {
                title: `Hủy phiên “${data.title}”?`,
                description: 'Phiên bị hủy không thể mở lại. Không thể hoàn tác.',
                confirmLabel: 'Hủy phiên',
                danger: true,
              },
              run: (signal) => votingApi.cancel(tenantId, data.votingSessionId, signal),
            });
          }
          if (
            canManage &&
            data.status === 'CLOSED' &&
            data.resultVisibility === 'PUBLISHED_AFTER_CLOSE' &&
            !data.publishedAt
          ) {
            actions.push({
              key: 'publish',
              label: 'Công bố kết quả',
              variant: 'primary',
              confirm: {
                title: 'Công bố kết quả tổng hợp?',
                description:
                  'Hội viên có trong danh sách đủ điều kiện sẽ xem được số phiếu tổng hợp. Không công khai ai đã chọn phương án nào.',
                confirmLabel: 'Công bố',
              },
              run: (signal) => votingApi.publishResults(tenantId, data.votingSessionId, signal),
            });
          }
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...votingStatus(data.status)} />}
                description={data.description ?? undefined}
                breadcrumbs={[
                  { label: 'Cộng đồng' },
                  { label: 'Biểu quyết', to: communityAdminPaths.voting },
                  { label: data.title },
                ]}
                actions={
                  canManage && data.status === 'DRAFT' ? (
                    <>
                      <Link
                        className={buttonClassName('outline')}
                        to={communityAdminPaths.editVoting(data.votingSessionId)}
                      >
                        Chỉnh sửa
                      </Link>
                      <Button disabled={data.options.length < 2} onClick={() => setOpening(true)}>
                        Mở phiên…
                      </Button>
                    </>
                  ) : undefined
                }
              />
              {canManage && data.status === 'DRAFT' && data.options.length < 2 ? (
                <Alert tone="info">Cần tối thiểu hai phương án trước khi mở phiên.</Alert>
              ) : null}
              <LifecycleActions
                actions={actions}
                errorCopy={VOTING_ERRORS}
                onDone={(_, result) => session.setData(() => result as VotingDto)}
              />
              <Panel title="Cấu hình">
                <DetailList
                  items={[
                    { label: 'Mở lúc', value: <When value={data.opensAt} /> },
                    { label: 'Đóng lúc', value: <When value={data.closesAt} /> },
                    { label: 'Quy tắc quyết định', value: DECISION_RULE_LABELS[data.decisionRule] },
                    {
                      label: 'Tỷ lệ tham gia tối thiểu',
                      value:
                        data.minimumTurnoutPercent == null
                          ? 'Phiên cũ chưa áp dụng'
                          : `${data.minimumTurnoutPercent}%`,
                    },
                    {
                      label: 'Ngưỡng',
                      value: data.thresholdPercent !== null ? `${data.thresholdPercent}%` : null,
                    },
                    {
                      label: 'Hiển thị kết quả',
                      value: RESULT_VISIBILITY_LABELS[data.resultVisibility],
                    },
                    {
                      label: 'Chốt danh sách đủ điều kiện',
                      value: <When value={data.eligibilitySnapshottedAt} />,
                    },
                    { label: 'Đóng thực tế', value: <When value={data.closedAt} /> },
                    { label: 'Công bố kết quả', value: <When value={data.publishedAt} /> },
                  ]}
                />
              </Panel>
              <Panel title={`Phương án (${data.options.length})`}>
                {data.options.length === 0 ? (
                  <p className="text-body text-fg-muted">Chưa có phương án.</p>
                ) : (
                  <ol className="list-decimal pl-5 text-body">
                    {data.options.map((option) => (
                      <li key={option.votingOptionId}>{option.optionText}</li>
                    ))}
                  </ol>
                )}
              </Panel>
              {data.status === 'OPEN' || data.status === 'CLOSED' ? (
                <>
                  <ManagementResults tenantId={tenantId} session={data} />
                  <VotingParticipants tenantId={tenantId} sessionId={data.votingSessionId} />
                </>
              ) : null}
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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={sessionId ? 'Chỉnh sửa phiên biểu quyết' : 'Tạo phiên biểu quyết'}
        description="Phiên được lưu nháp. Danh sách hội viên còn hiệu lực được chốt khi mở phiên."
        breadcrumbs={[
          { label: 'Cộng đồng' },
          { label: 'Biểu quyết', to: communityAdminPaths.voting },
          { label: sessionId ? 'Chỉnh sửa' : 'Phiên mới' },
        ]}
      />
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
    </div>
  );
}
