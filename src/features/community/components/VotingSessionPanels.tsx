import { useCallback, useState } from 'react';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ConfirmDialog, Panel, StatusBadge } from '@/shared/ui';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import { votingApi } from '../api/votingApi';

import { MutationError, PagedList, ResourceView, When } from './CommunityUi';
import { useCommunityTime } from '../hooks/useCommunityTime';
import { VotingResultsView } from './VotingResultsView';
import { communityErrorMessage } from '../model/communityErrors';
import { type VotingDto } from '../model/contracts';
import { votingTimeUp } from '../model/labels';
import { VOTING_ERRORS, voterListFailure } from '../model/votingLabels';

/** Rows of one participants page: with the tabs and the panel header they fit a laptop screen. */
const PARTICIPANTS_PAGE_SIZE = 6;

export function VotingParticipants({
  tenantId,
  sessionId,
}: {
  tenantId: string;
  sessionId: string;
}) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<'' | 'true' | 'false'>('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      votingApi.participants(
        tenantId,
        sessionId,
        {
          page,
          pageSize: PARTICIPANTS_PAGE_SIZE,
          hasVoted: filter === '' ? undefined : filter === 'true',
        },
        signal,
      ),
    [tenantId, sessionId, page, filter],
  );
  const participants = useAsyncResource(loader);
  return (
    <Panel
      flush
      title="Danh sách tham gia"
      description="Chỉ hiện trạng thái tham gia, không hiện lựa chọn."
      actions={
        <StatusTabs<'' | 'true' | 'false'>
          label="Lọc theo tham gia"
          value={filter}
          options={[
            { value: '', label: 'Tất cả' },
            { value: 'true', label: 'Đã bỏ phiếu' },
            { value: 'false', label: 'Chưa bỏ phiếu' },
          ]}
          onChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
        />
      }
    >
      <ResourceView resource={participants} errorCopy={VOTING_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            controlsBesideSummary
            loading={participants.status === 'loading'}
            onPage={setPage}
            empty={{ icon: 'members', title: 'Không có doanh nghiệp khớp bộ lọc' }}
          >
            {(items) => (
              <ul className="divide-y divide-border border-b border-border">
                {items.map((item) => (
                  <li
                    key={item.membershipId}
                    className="flex items-center justify-between gap-3 px-5 py-2.5 text-body"
                  >
                    <span className="min-w-0 truncate">{item.companyName}</span>
                    <StatusBadge
                      label={item.hasVoted ? 'Đã bỏ phiếu' : 'Chưa bỏ phiếu'}
                      tone={item.hasVoted ? 'success' : 'neutral'}
                    />
                  </li>
                ))}
              </ul>
            )}
          </PagedList>
        )}
      </ResourceView>
    </Panel>
  );
}

export function ManagementResults({ tenantId, session }: { tenantId: string; session: VotingDto }) {
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.results(tenantId, session.votingSessionId, signal),
    [tenantId, session.votingSessionId],
  );
  // Results change when the voter list is taken, and when the session closes or is published.
  const results = useAsyncResource(
    loader,
    `${session.status}:${session.eligibilitySnapshottedAt ?? ''}:${session.publishedAt ?? ''}`,
  );
  return (
    <Panel
      title="Kết quả tổng hợp"
      description="Chỉ số phiếu theo phương án — không có thông tin ai đã bỏ phiếu cho phương án nào."
      actions={
        <Button variant="outline" loading={results.status === 'loading'} onClick={results.reload}>
          Làm mới
        </Button>
      }
    >
      <ResourceView resource={results} errorCopy={VOTING_ERRORS}>
        {(data) => <VotingResultsView results={data} />}
      </ResourceView>
    </Panel>
  );
}

/**
 * An open session without a voter list: before the start it says when the list is taken; after the start
 * (the lifecycle worker has not managed it yet) it shows the failed attempts and lets a manager take it now.
 */
export function VoterListNotice({
  tenantId,
  session,
  canManage,
  onUpdated,
}: {
  tenantId: string;
  session: VotingDto;
  canManage: boolean;
  onUpdated: (updated: VotingDto) => void;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const action = useSubmitAction((signal) =>
    votingApi.takeVoterList(tenantId, session.votingSessionId, signal),
  );
  const now = useCommunityTime(undefined, session.closesAt);
  if (session.status !== 'OPEN' || session.eligibilitySnapshottedAt) return null;
  if (votingTimeUp(session, now))
    return (
      <Alert tone="warning" title="Đã hết giờ mà chưa chốt được danh sách cử tri">
        Không ai bỏ phiếu được trong phiên này. Hệ thống sẽ tự hủy phiên trong ít phút và không có
        kết quả.
      </Alert>
    );
  if (session.phase === 'SCHEDULED')
    return (
      <Alert tone="info" title="Chờ đến giờ bắt đầu">
        Danh sách cử tri sẽ được chốt lúc <When value={session.opensAt} /> từ các doanh nghiệp có
        hội viên còn hiệu lực khi đó, rồi hội viên nhận thông báo mở phiên. Trước giờ này chưa ai bỏ
        phiếu được.
      </Alert>
    );
  if (session.phase !== 'PREPARING') return null;
  const attempts = session.eligibilitySnapshotFailures ?? 0;
  // Taking the list now would be refused the same way; only the package (or a cancellation) settles it.
  const packageLostVoting = session.eligibilitySnapshotError === 'VOTING_DISABLED';
  return (
    <Alert
      tone="warning"
      title="Chưa chốt được danh sách cử tri"
      action={
        canManage && !packageLostVoting ? (
          <div className="flex flex-col gap-2">
            <Button
              loading={action.pending}
              onClick={() =>
                void action.run().then((outcome) => {
                  if (outcome.status === 'success') {
                    setFailure(null);
                    onUpdated(outcome.value);
                  } else if (outcome.status === 'error') {
                    setFailure(
                      communityErrorMessage(outcome.error, {
                        ...VOTING_ERRORS,
                        unavailable:
                          'Dịch vụ hội viên chưa phản hồi nên chưa chốt được danh sách. Hệ thống vẫn tự thử lại; bạn có thể bấm lại sau ít phút.',
                      }),
                    );
                  }
                })
              }
            >
              Chốt ngay
            </Button>
            <MutationError message={failure} />
          </div>
        ) : null
      }
    >
      <p>
        Đã đến giờ bắt đầu nhưng danh sách cử tri chưa được chốt nên hội viên chưa thể bỏ phiếu. Hệ
        thống tự thử lại khoảng 15 giây một lần.
      </p>
      {attempts > 0 ? (
        <p>
          Đã thử không thành công {attempts} lần, gần nhất lúc{' '}
          <When value={session.eligibilitySnapshotFailedAt} />:{' '}
          {voterListFailure(session.eligibilitySnapshotError)}
        </p>
      ) : null}
      {packageLostVoting ? (
        <p>
          Hệ thống không chốt danh sách và không mời hội viên khi gói không có biểu quyết. Nếu gói
          được bật lại trước giờ đóng, danh sách sẽ tự được chốt; nếu không, bạn có thể hủy phiên.
        </p>
      ) : null}
      <p>
        Nếu đến <When value={session.closesAt} /> vẫn chưa chốt được, phiên sẽ tự hủy và không có
        kết quả.
      </p>
    </Alert>
  );
}

/** The Backend takes the voter list at the start time: right away if the session has started, otherwise when it starts. */
export function OpenSessionDialog({
  open,
  tenantId,
  session,
  onClose,
}: {
  open: boolean;
  tenantId: string;
  session: VotingDto;
  onClose: (updated: VotingDto | null) => void;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const now = useCommunityTime(session.opensAt);
  const action = useSubmitAction((signal) =>
    votingApi.open(tenantId, session.votingSessionId, {}, signal),
  );
  const startsLater = now < Date.parse(session.opensAt);

  return (
    <ConfirmDialog
      open={open}
      title={`Mở phiên “${session.title}”`}
      confirmLabel="Mở phiên"
      confirmVariant="primary"
      busy={action.pending}
      description={
        startsLater ? (
          <>
            Phiên sẽ chờ đến <When value={session.opensAt} />. Lúc đó hệ thống chốt danh sách cử tri
            từ mọi doanh nghiệp có hội viên còn hiệu lực và gửi thông báo mở phiên; trước giờ này
            chưa ai bỏ phiếu được. Mỗi doanh nghiệp một phiếu kín. Sau khi mở, cấu hình phiên không
            sửa được.
          </>
        ) : (
          'Đã qua giờ bắt đầu nên danh sách cử tri được chốt ngay khi mở, từ mọi doanh nghiệp có hội viên còn hiệu lực lúc này. Mỗi doanh nghiệp một phiếu kín. Sau khi mở, cấu hình phiên không sửa được.'
        )
      }
      onCancel={() => {
        setFailure(null);
        onClose(null);
      }}
      onConfirm={() =>
        void action.run().then((outcome) => {
          if (outcome.status === 'success') onClose(outcome.value);
          else if (outcome.status === 'error')
            setFailure(
              communityErrorMessage(outcome.error, {
                ...VOTING_ERRORS,
                unavailable:
                  'Không xác định được danh sách hội viên đủ điều kiện lúc này (dịch vụ hội viên gián đoạn). Phiên vẫn ở trạng thái nháp.',
              }),
            );
        })
      }
    >
      <div className="flex max-h-[50vh] flex-col gap-4 overflow-y-auto">
        <MutationError message={failure} />
      </div>
    </ConfirmDialog>
  );
}

// ── Editor ───────────────────────────────────────────────────────────────────────────────
