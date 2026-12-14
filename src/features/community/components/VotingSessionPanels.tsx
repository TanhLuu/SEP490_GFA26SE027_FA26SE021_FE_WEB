import { useCallback, useState } from 'react';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Button, ConfirmDialog, Panel, StatusBadge } from '@/shared/ui';
import { StatusTabs } from '@/shared/ui/SectionTabs';
import { votingApi } from '../api/votingApi';

import { MutationError, PagedList, ResourceView } from './CommunityUi';
import { VotingResultsView } from './VotingResultsView';
import { communityErrorMessage } from '../model/communityErrors';
import { type VotingDto } from '../model/contracts';
import { VOTING_ERRORS } from '../model/votingLabels';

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
  // Results change when the session closes or is published.
  const results = useAsyncResource(loader, `${session.status}:${session.publishedAt ?? ''}`);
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
  const action = useSubmitAction((signal) =>
    votingApi.open(tenantId, session.votingSessionId, {}, signal),
  );

  return (
    <ConfirmDialog
      open={open}
      title={`Mở phiên “${session.title}”`}
      confirmLabel="Mở phiên"
      confirmVariant="primary"
      busy={action.pending}
      description="Danh sách bỏ phiếu được chốt vào thời điểm bắt đầu: mọi doanh nghiệp có hội viên còn hiệu lực lúc đó (nếu đã quá giờ bắt đầu thì chốt ngay). Mỗi doanh nghiệp một phiếu kín. Sau khi mở, cấu hình phiên không sửa được."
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
