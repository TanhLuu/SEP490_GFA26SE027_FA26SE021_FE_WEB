import { VotingCard, ParticipationFilters } from '../components/ParticipationCards';
import { useCommunityClock } from '../model/useCommunityClock';
import { useCallback, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ConfirmDialog,
  PageHeader,
  Panel,
  StatusBadge,
  StatusPanel,
} from '@/shared/ui';
import { votingApi } from '../api/votingApi';
import { communityMemberPaths } from '../communityPaths';
import { PagedList, ResourceView, When } from '../components/CommunityUi';
import { VotingResultsView } from '../components/VotingResultsView';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import type { VotingParticipationDto } from '../model/contracts';
import { DECISION_RULE_LABELS, votingStatus } from '../model/labels';
import { useBusinessCommunity } from '../model/scopeContext';
import { CommunityPageHero } from '../components/CommunityPageHero';

/** 403 covers both "Platform VOTING disabled" and "Company not in the eligibility snapshot". */
const BALLOT_ERRORS: CommunityErrorCopy = {
  forbidden:
    'Doanh nghiệp không có quyền biểu quyết trong phiên này (không thuộc danh sách đủ điều kiện được chốt khi mở phiên), hoặc hiệp hội chưa bật tính năng biểu quyết.',
  notFound: 'Không tìm thấy phiên biểu quyết.',
  conflict: 'Doanh nghiệp đã bỏ phiếu trong phiên này hoặc phiên không còn mở.',
  unavailable:
    'Không thể xác nhận tư cách biểu quyết lúc này vì dịch vụ liên quan đang gián đoạn. Phiếu của bạn chưa được ghi nhận — vui lòng thử lại sau.',
};

/** Snapshot-scoped pending votes, voted sessions and completed history; server-paged. */
export function AvailableVotingPage() {
  const { current } = useBusinessCommunity();
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  const requested = params.get('view');
  const view = requested === 'voted' || requested === 'closed' ? requested : 'pending';
  const loader = useCallback(
    (signal: AbortSignal) =>
      votingApi.available(current.tenantId, { page, pageSize: 12, view }, signal),
    [current.tenantId, page, view],
  );
  const sessions = useAsyncResource(loader);
  const unavailable = sessions.status === 'error' && sessions.error.category === 'forbidden';
  return (
    <div className="biz-community-page biz-community-voting flex flex-col gap-6">
      <CommunityPageHero icon="shield" label="Biểu quyết hội viên">
        <PageHeader
          title="Biểu quyết"
          description="Các phiên doanh nghiệp được tham gia, gồm phiên đang mở và lịch sử. Mỗi doanh nghiệp một phiếu kín."
          breadcrumbs={[
            { label: 'Cộng đồng', to: communityMemberPaths.home },
            { label: 'Biểu quyết' },
          ]}
        />
      </CommunityPageHero>
      <ParticipationFilters
        label="Lọc biểu quyết"
        value={view}
        items={[
          { value: 'pending', label: 'Cần bỏ phiếu' },
          { value: 'voted', label: 'Đã tham gia' },
          { value: 'closed', label: 'Đã kết thúc' },
        ]}
        onChange={(value) => {
          setPage(1);
          setParams({ view: value });
        }}
      />
      {unavailable ? (
        <StatusPanel
          icon="lock"
          title="Biểu quyết chưa khả dụng"
          description="Hiệp hội chưa bật tính năng biểu quyết, hoặc doanh nghiệp chưa có tư cách hội viên phù hợp."
        />
      ) : (
        <Panel flush>
          <ResourceView resource={sessions} errorCopy={BALLOT_ERRORS}>
            {(data) => (
              <PagedList
                page={data}
                controlsBesideSummary
                loading={sessions.status === 'loading'}
                onPage={setPage}
                empty={{
                  icon: 'shield',
                  title: 'Chưa có phiên biểu quyết',
                  description:
                    'Phiên hiển thị khi doanh nghiệp thuộc danh sách đủ điều kiện đã chốt.',
                }}
              >
                {(items) => (
                  <div className="grid gap-4 p-5 md:grid-cols-2">
                    {items.map((session) => (
                      <VotingCard key={session.votingSessionId} session={session} />
                    ))}
                  </div>
                )}
              </PagedList>
            )}
          </ResourceView>
        </Panel>
      )}
    </div>
  );
}

/** `/business/community/voting/:sessionId`. */
export function VotingBallotPage() {
  const { sessionId = '' } = useParams();
  const { current } = useBusinessCommunity();
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.participation(current.tenantId, sessionId, signal),
    [current.tenantId, sessionId],
  );
  const participation = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <ResourceView resource={participation} errorCopy={BALLOT_ERRORS}>
        {(data) => (
          <Ballot
            tenantId={current.tenantId}
            participation={data}
            onVoted={() =>
              participation.setData((value) => ({ ...(value ?? data), hasVoted: true }))
            }
          />
        )}
      </ResourceView>
      <Link className="text-primary underline" to={communityMemberPaths.voting}>
        Về danh sách biểu quyết
      </Link>
    </div>
  );
}

function Ballot({
  tenantId,
  participation,
  onVoted,
}: {
  tenantId: string;
  participation: VotingParticipationDto;
  onVoted: () => void;
}) {
  const [choice, setChoice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [votedAt, setVotedAt] = useState<string | null>(null);
  const cast = useSubmitAction((signal) =>
    votingApi.cast(tenantId, participation.votingSessionId, choice, signal),
  );
  const now = useCommunityClock();
  const inWindow =
    participation.status === 'OPEN' &&
    Date.parse(participation.opensAt) <= now &&
    now < Date.parse(participation.closesAt);
  const options = [...participation.options].sort((a, b) => a.sortOrder - b.sortOrder);
  const chosen = options.find((option) => option.votingOptionId === choice);

  async function submit() {
    setFailure(null);
    const outcome = await cast.run();
    setConfirming(false);
    if (outcome.status === 'success') {
      setVotedAt(outcome.value.votedAt);
      onVoted();
    } else if (outcome.status === 'error') {
      const error = normalizeError(outcome.error);
      // A duplicate vote is a normal outcome (another tab/device already voted), not a crash.
      if (error.category === 'conflict' && participation.status === 'OPEN') onVoted();
      setFailure(communityErrorMessage(error, BALLOT_ERRORS));
    }
  }

  return (
    <>
      <PageHeader
        title={participation.title}
        meta={<StatusBadge {...votingStatus(participation.status)} />}
        description={
          <>
            Mở <When value={participation.opensAt} /> · Đóng <When value={participation.closesAt} />
          </>
        }
        breadcrumbs={[
          { label: 'Cộng đồng', to: communityMemberPaths.home },
          { label: 'Biểu quyết', to: communityMemberPaths.voting },
          { label: participation.title },
        ]}
      />
      {participation.hasVoted ? (
        <Alert tone="success" title="Doanh nghiệp đã bỏ phiếu">
          {votedAt ? (
            <>
              Phiếu được ghi nhận lúc <When value={votedAt} />.{' '}
            </>
          ) : null}
          Mỗi doanh nghiệp chỉ bỏ một phiếu. Phiếu là phiếu kín: hệ thống không lưu liên kết giữa
          doanh nghiệp và phương án đã chọn.
        </Alert>
      ) : null}
      {failure ? <Alert tone={participation.hasVoted ? 'info' : 'danger'}>{failure}</Alert> : null}
      {!participation.hasVoted && !inWindow ? (
        <Alert tone="info">
          {participation.status === 'OPEN'
            ? 'Phiên chưa đến hoặc đã qua thời gian bỏ phiếu.'
            : 'Phiên không còn nhận phiếu.'}
        </Alert>
      ) : null}
      <Panel title="Thể lệ biểu quyết">
        {participation.description ? (
          <p className="whitespace-pre-wrap">{participation.description}</p>
        ) : null}
        <p>Mỗi doanh nghiệp một phiếu kín. Sau khi gửi không thể đổi lựa chọn.</p>
        {participation.decisionRule ? (
          <p>
            Quy tắc thông qua: {DECISION_RULE_LABELS[participation.decisionRule]}
            {participation.thresholdPercent != null ? ` (${participation.thresholdPercent}%)` : ''}.
          </p>
        ) : null}
        {participation.minimumTurnoutPercent != null ? (
          <p>
            Tỷ lệ tham gia tối thiểu để công nhận kết quả: {participation.minimumTurnoutPercent}%
            doanh nghiệp đủ điều kiện.
          </p>
        ) : null}
      </Panel>
      <Panel title="Phương án">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Chọn một phương án</legend>
          {options.map((option) => (
            <label
              key={option.votingOptionId}
              className={[
                'flex min-h-11 items-center gap-3 rounded-md border px-3 text-body',
                choice === option.votingOptionId
                  ? 'border-primary bg-primary-subtle'
                  : 'border-border-strong',
                participation.hasVoted || !inWindow
                  ? 'cursor-not-allowed opacity-80'
                  : 'cursor-pointer',
              ].join(' ')}
            >
              <input
                type="radio"
                name="voting-option"
                value={option.votingOptionId}
                checked={choice === option.votingOptionId}
                disabled={participation.hasVoted || !inWindow || cast.pending}
                onChange={() => setChoice(option.votingOptionId)}
                className="h-4 w-4 accent-primary"
              />
              {option.optionText}
            </label>
          ))}
        </fieldset>
        {!participation.hasVoted && inWindow ? (
          <div className="flex justify-end">
            <Button disabled={!choice} loading={cast.pending} onClick={() => setConfirming(true)}>
              Bỏ phiếu
            </Button>
          </div>
        ) : null}
      </Panel>
      {participation.status === 'CLOSED' ? (
        <PublishedResults tenantId={tenantId} sessionId={participation.votingSessionId} />
      ) : null}
      <ConfirmDialog
        open={confirming}
        title="Xác nhận bỏ phiếu"
        confirmVariant="primary"
        confirmLabel="Bỏ phiếu"
        busy={cast.pending}
        description={
          <>
            Bạn chọn: <strong>{chosen?.optionText}</strong>. Sau khi bỏ phiếu không thể thay đổi.
          </>
        }
        onCancel={() => setConfirming(false)}
        onConfirm={() => void submit()}
      />
    </>
  );
}

function PublishedResults({ tenantId, sessionId }: { tenantId: string; sessionId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.publishedResults(tenantId, sessionId, signal),
    [tenantId, sessionId],
  );
  const results = useAsyncResource(loader);
  if (results.status === 'error' && results.error.category === 'not_found') {
    return (
      <Panel title="Kết quả">
        <p className="text-body text-fg-secondary">
          Kết quả chưa được hiệp hội công bố (hoặc phiên chỉ công bố nội bộ).
        </p>
      </Panel>
    );
  }
  return (
    <Panel title="Kết quả đã công bố">
      <ResourceView resource={results} errorCopy={BALLOT_ERRORS}>
        {(data) => <VotingResultsView results={data} />}
      </ResourceView>
    </Panel>
  );
}
