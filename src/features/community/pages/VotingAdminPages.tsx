import { normalizeError } from '@/core/errors';
import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  ConfirmDialog,
  DataTable,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  StatusPanel,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { votingApi } from '../api/votingApi';
import { communityAdminPaths } from '../communityPaths';
import {
  LifecycleActions,
  MutationError,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { VotingResultsView } from '../components/VotingResultsView';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import {
  DECISION_RULES,
  RESULT_VISIBILITIES,
  type DecisionRule,
  type ResultVisibility,
  type VotingDto,
  type VotingSummary,
  type VotingWriteRequest,
} from '../model/contracts';
import { fromLocalInput, isBefore, toLocalInput } from '../model/dateTime';
import { DECISION_RULE_LABELS, RESULT_VISIBILITY_LABELS, votingStatus } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';

const PAGE_SIZE = 20;

/**
 * The account holds the voting permission (checked from live IAM before the page renders), so a 403
 * from Community means the Platform VOTING capability is not enabled for this association.
 */
const VOTING_ERRORS: CommunityErrorCopy = {
  forbidden:
    'Biểu quyết hiện không khả dụng cho hiệp hội: tính năng do Nền tảng bật theo gói, hoặc quyền của bạn vừa thay đổi.',
  conflict:
    'Phiên biểu quyết không còn ở trạng thái cho phép thao tác này (cấu hình bị khóa sau khi mở). Dữ liệu đã được tải lại.',
  validation:
    'Phiên biểu quyết chưa hợp lệ: kiểm tra tiêu đề, thời gian (mở trước đóng), ngưỡng % và tối thiểu hai phương án để mở.',
};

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
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.list(tenantId, { page, pageSize: PAGE_SIZE }, signal),
    [tenantId, page],
  );
  const sessions = useAsyncResource(loader);
  const disabled = sessions.status === 'error' && sessions.error.category === 'forbidden';
  const canManage = allows(COMMUNITY_PERMISSIONS.votingManage) && !disabled;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Biểu quyết"
        description="Danh sách hội viên đủ điều kiện được chốt khi mở phiên. Lá phiếu là phiếu kín: chỉ có số liệu tổng hợp."
        breadcrumbs={[{ label: 'Cộng đồng' }, { label: 'Biểu quyết' }]}
        actions={
          canManage ? (
            <Link className={buttonClassName('primary')} to={communityAdminPaths.newVoting}>
              Tạo phiên biểu quyết
            </Link>
          ) : undefined
        }
      />
      {disabled ? (
        <VotingUnavailable />
      ) : (
        <Panel title="Phiên biểu quyết" flush>
          <ResourceView resource={sessions} errorCopy={VOTING_ERRORS}>
            {(data) => (
              <PagedList
                page={data}
                loading={sessions.status === 'loading'}
                onPage={setPage}
                empty={{
                  icon: 'shield',
                  title: 'Chưa có phiên biểu quyết',
                  description: 'Tạo phiên ở trạng thái nháp, thêm phương án rồi mở khi sẵn sàng.',
                  action: canManage ? (
                    <Link className={buttonClassName('primary')} to={communityAdminPaths.newVoting}>
                      Tạo phiên biểu quyết
                    </Link>
                  ) : undefined,
                }}
              >
                {(items) => (
                  <DataTable<VotingSummary>
                    caption="Phiên biểu quyết"
                    rows={items}
                    rowKey={(row) => row.votingSessionId}
                    columns={[
                      {
                        header: 'Phiên',
                        cell: (row) => (
                          <Link
                            to={communityAdminPaths.votingSession(row.votingSessionId)}
                            className="font-semibold text-primary hover:underline"
                          >
                            {row.title}
                          </Link>
                        ),
                      },
                      {
                        header: 'Trạng thái',
                        cell: (row) => <StatusBadge {...votingStatus(row.status)} />,
                      },
                      {
                        header: 'Mở',
                        hideOnMobile: true,
                        cell: (row) => <When value={row.opensAt} />,
                      },
                      {
                        header: 'Đóng',
                        hideOnMobile: true,
                        cell: (row) => <When value={row.closesAt} />,
                      },
                    ]}
                  />
                )}
              </PagedList>
            )}
          </ResourceView>
        </Panel>
      )}
    </div>
  );
}

/** `/association/community/voting/:sessionId`. */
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

function VotingParticipants({ tenantId, sessionId }: { tenantId: string; sessionId: string }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const loader = useCallback(
    (signal: AbortSignal) =>
      votingApi.participants(
        tenantId,
        sessionId,
        { page, pageSize: 20, hasVoted: filter === '' ? undefined : filter === 'true' },
        signal,
      ),
    [tenantId, sessionId, page, filter],
  );
  const participants = useAsyncResource(loader);
  return (
    <Panel
      title="Danh sách tham gia"
      description="Chỉ hiện trạng thái tham gia, không hiện lựa chọn hoặc thời điểm bỏ phiếu."
      actions={
        <Button variant="outline" onClick={participants.reload}>
          Làm mới
        </Button>
      }
    >
      <SelectField
        label="Tham gia"
        value={filter}
        placeholder="Tất cả"
        options={[
          { value: 'true', label: 'Đã bỏ phiếu' },
          { value: 'false', label: 'Chưa bỏ phiếu' },
        ]}
        onChange={(event) => {
          setFilter(event.target.value);
          setPage(1);
        }}
      />
      <ResourceView resource={participants} errorCopy={VOTING_ERRORS}>
        {(data) => (
          <PagedList
            page={data}
            loading={participants.status === 'loading'}
            onPage={setPage}
            empty={{ icon: 'members', title: 'Không có doanh nghiệp khớp bộ lọc' }}
          >
            {(items) => (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.membershipId} className="flex justify-between gap-3 py-3">
                    <span>{item.companyName}</span>
                    <span>{item.hasVoted ? 'Đã bỏ phiếu' : 'Chưa bỏ phiếu'}</span>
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

function ManagementResults({ tenantId, session }: { tenantId: string; session: VotingDto }) {
  const loader = useCallback(
    (signal: AbortSignal) => votingApi.results(tenantId, session.votingSessionId, signal),
    // Results change when the session closes or is published.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenantId, session.votingSessionId, session.status, session.publishedAt],
  );
  const results = useAsyncResource(loader);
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

/** Eligibility criteria are resolved and snapshotted by the Backend at the moment of opening. */
function OpenSessionDialog({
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
      confirmLabel="Mở phiên và chốt danh sách"
      confirmVariant="primary"
      busy={action.pending}
      description="Mọi doanh nghiệp đang hoạt động, có hội viên còn hiệu lực được chốt vào danh sách. Mỗi doanh nghiệp một phiếu kín. Danh sách không thay đổi sau khi mở phiên."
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

interface VotingDraft {
  title: string;
  description: string;
  opensAt: string;
  closesAt: string;
  resultVisibility: ResultVisibility;
  decisionRule: DecisionRule;
  threshold: string;
  minimumTurnout: string;
  options: { key: string; optionText: string }[];
}

let optionSequence = 0;
const optionKey = () => `o${(optionSequence += 1)}`;

function votingDraftFrom(session: VotingDto | null): VotingDraft {
  return {
    title: session?.title ?? '',
    description: session?.description ?? '',
    opensAt: toLocalInput(session?.opensAt),
    closesAt: toLocalInput(session?.closesAt),
    resultVisibility: session?.resultVisibility ?? 'INTERNAL_ONLY',
    decisionRule: session?.decisionRule ?? 'NONE',
    threshold:
      session?.thresholdPercent !== null && session?.thresholdPercent !== undefined
        ? String(session.thresholdPercent)
        : '',
    minimumTurnout: String(session?.minimumTurnoutPercent ?? 50),
    options: (
      session?.options ?? [
        { votingOptionId: '', optionText: '', sortOrder: 0 },
        { votingOptionId: '', optionText: '', sortOrder: 1 },
      ]
    ).map((option) => ({ key: optionKey(), optionText: option.optionText })),
  };
}

function validateVoting(draft: VotingDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.title.trim()) errors.title = 'Nhập tiêu đề phiên.';
  else if (draft.title.trim().length > 250) errors.title = 'Tiêu đề tối đa 250 ký tự.';
  if (draft.description.trim().length > 10000) errors.description = 'Mô tả tối đa 10.000 ký tự.';
  const opensAt = fromLocalInput(draft.opensAt);
  const closesAt = fromLocalInput(draft.closesAt);
  if (!opensAt) errors.opensAt = 'Chọn thời điểm mở.';
  if (!closesAt) errors.closesAt = 'Chọn thời điểm đóng.';
  else if (opensAt && !isBefore(opensAt, closesAt))
    errors.closesAt = 'Thời điểm đóng phải sau thời điểm mở.';
  const turnout = Number(draft.minimumTurnout.replace(',', '.'));
  if (
    !/^\d+(?:[.,]\d{1,2})?$/.test(draft.minimumTurnout.trim()) ||
    !(turnout > 0 && turnout <= 100)
  )
    errors.minimumTurnout = 'Nhập tỷ lệ lớn hơn 0, tối đa 100 và tối đa 2 chữ số thập phân.';
  if (draft.decisionRule === 'SUPERMAJORITY_PERCENT') {
    const value = Number(draft.threshold.replace(',', '.'));
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(draft.threshold.trim()) || !(value > 0 && value <= 100))
      errors.threshold = 'Ngưỡng phải lớn hơn 0, tối đa 100 và có tối đa 2 chữ số thập phân.';
  }
  if (draft.options.some((option) => !option.optionText.trim()))
    errors.options = 'Phương án không được để trống.';
  else if (draft.options.some((option) => option.optionText.trim().length > 500))
    errors.options = 'Mỗi phương án tối đa 500 ký tự.';
  if (
    new Set(draft.options.map((o) => o.optionText.trim().toLocaleLowerCase('vi-VN'))).size !==
    draft.options.length
  )
    errors.options = 'Các phương án phải khác nhau.';
  return errors;
}

function votingRequest(draft: VotingDraft): VotingWriteRequest {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    opensAt: fromLocalInput(draft.opensAt) ?? '',
    closesAt: fromLocalInput(draft.closesAt) ?? '',
    resultVisibility: draft.resultVisibility,
    decisionRule: draft.decisionRule,
    minimumTurnoutPercent: Number(draft.minimumTurnout.replace(',', '.')),
    thresholdPercent:
      draft.decisionRule === 'SUPERMAJORITY_PERCENT'
        ? Number(draft.threshold.replace(',', '.'))
        : null,
    options: draft.options.map((option, index) => ({
      optionText: option.optionText.trim(),
      sortOrder: index,
    })),
  };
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

function VotingForm({ tenantId, session }: { tenantId: string; session: VotingDto | null }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<VotingDraft>(() => votingDraftFrom(session));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const save = useSubmitAction((signal, request: VotingWriteRequest) =>
    session
      ? votingApi.update(tenantId, session.votingSessionId, request, signal)
      : votingApi.create(tenantId, request, signal),
  );
  const set = <K extends keyof VotingDraft>(key: K, value: VotingDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateVoting(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const outcome = await save.run(votingRequest(draft));
    if (outcome.status === 'success')
      void navigate(communityAdminPaths.votingSession(outcome.value.votingSessionId));
    else if (outcome.status === 'error') {
      const message = communityErrorMessage(outcome.error, VOTING_ERRORS);
      setFailure(message);
      const field = normalizeError(outcome.error).field;
      if (field)
        setErrors((current) => ({
          ...current,
          [field === 'minimumTurnoutPercent'
            ? 'minimumTurnout'
            : field === 'thresholdPercent'
              ? 'threshold'
              : field]: message,
        }));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <Panel title="Thông tin phiên">
        <TextField
          label="Tiêu đề"
          required
          maxLength={250}
          value={draft.title}
          error={errors.title}
          onChange={(event) => set('title', event.target.value)}
        />
        <TextAreaField
          label="Mô tả"
          rows={3}
          maxLength={10000}
          error={errors.description}
          value={draft.description}
          onChange={(event) => set('description', event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Mở lúc"
            type="datetime-local"
            required
            value={draft.opensAt}
            error={errors.opensAt}
            onChange={(event) => set('opensAt', event.target.value)}
          />
          <TextField
            label="Đóng lúc"
            type="datetime-local"
            required
            value={draft.closesAt}
            error={errors.closesAt}
            onChange={(event) => set('closesAt', event.target.value)}
          />
        </div>
      </Panel>
      <Panel title="Kết quả và quy tắc">
        <TextField
          label="Tỷ lệ tham gia tối thiểu (%)"
          required
          inputMode="decimal"
          value={draft.minimumTurnout}
          error={errors.minimumTurnout}
          hint="Mặc định 50%. Số phiếu tối thiểu được làm tròn lên trên danh sách đủ điều kiện; chỉ sửa khi còn nháp."
          onChange={(event) => set('minimumTurnout', event.target.value)}
        />
        <SelectField
          label="Hiển thị kết quả"
          value={draft.resultVisibility}
          options={RESULT_VISIBILITIES.map((value) => ({
            value,
            label: RESULT_VISIBILITY_LABELS[value],
          }))}
          onChange={(event) => set('resultVisibility', event.target.value as ResultVisibility)}
        />
        <SelectField
          label="Quy tắc quyết định"
          value={draft.decisionRule}
          options={DECISION_RULES.map((value) => ({ value, label: DECISION_RULE_LABELS[value] }))}
          onChange={(event) => set('decisionRule', event.target.value as DecisionRule)}
        />
        {draft.decisionRule === 'SUPERMAJORITY_PERCENT' ? (
          <TextField
            label="Ngưỡng thông qua (%)"
            required
            inputMode="decimal"
            value={draft.threshold}
            error={errors.threshold}
            hint="Phương án đạt từ ngưỡng này trên tổng số phiếu đã bỏ được xem là thông qua."
            onChange={(event) => set('threshold', event.target.value)}
          />
        ) : null}
      </Panel>
      <Panel
        title={`Phương án (${draft.options.length})`}
        actions={
          <Button
            variant="outline"
            disabled={draft.options.length >= 100}
            onClick={() => set('options', [...draft.options, { key: optionKey(), optionText: '' }])}
          >
            Thêm phương án
          </Button>
        }
      >
        {draft.options.map((option, index) => (
          <div key={option.key} className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                label={`Phương án ${index + 1}`}
                maxLength={500}
                value={option.optionText}
                onChange={(event) =>
                  set(
                    'options',
                    draft.options.map((other) =>
                      other.key === option.key
                        ? { ...other, optionText: event.target.value }
                        : other,
                    ),
                  )
                }
              />
            </div>
            <Button
              variant="ghost"
              aria-label={`Xóa phương án ${index + 1}`}
              onClick={() =>
                set(
                  'options',
                  draft.options.filter((other) => other.key !== option.key),
                )
              }
            >
              ×
            </Button>
          </div>
        ))}
        {errors.options ? <p className="text-caption text-danger">{errors.options}</p> : null}
        {draft.options.length < 2 ? (
          <p className="text-caption text-fg-secondary">Cần tối thiểu hai phương án để mở phiên.</p>
        ) : null}
      </Panel>
      <MutationError message={failure} />
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="outline"
          disabled={save.pending}
          onClick={() =>
            void navigate(
              session
                ? communityAdminPaths.votingSession(session.votingSessionId)
                : communityAdminPaths.voting,
            )
          }
        >
          Hủy
        </Button>
        <Button type="submit" loading={save.pending}>
          Lưu bản nháp
        </Button>
      </div>
    </form>
  );
}
