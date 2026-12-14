import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ErrorBlock,
  FormDialog,
  LoadingBlock,
  Panel,
  StatusBadge,
  TextAreaField,
} from '@/shared/ui';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  tenantChangeApi,
  isOpenTenantChange,
  proposedFields,
  tenantChangeStatus,
  type TenantChangeRequestView,
  useResourceAction,
  ActionFeedbackAlert,
  TenantAttachmentList,
  TenantProfileHistory,
  TenantProposalTable,
} from '@/features/platform';
import { platformPaths } from '../platformPaths';
import { TaxRegistryCheck } from '@/features/company';

type Decision = 'approve' | 'reject' | 'request-more-info';

const DECISIONS: Record<
  Decision,
  { title: string; label: string; success: string; reason: boolean }
> = {
  approve: {
    title: 'Duyệt yêu cầu thay đổi',
    label: 'Duyệt và áp dụng',
    success: 'Đã duyệt. Thông tin hiệp hội đã được cập nhật.',
    reason: false,
  },
  'request-more-info': {
    title: 'Yêu cầu hiệp hội bổ sung',
    label: 'Gửi yêu cầu bổ sung',
    success: 'Đã trả yêu cầu về để hiệp hội bổ sung.',
    reason: true,
  },
  reject: {
    title: 'Từ chối yêu cầu thay đổi',
    label: 'Từ chối',
    success: 'Đã từ chối yêu cầu. Thông tin hiệp hội giữ nguyên.',
    reason: true,
  },
};

function DecisionDialog({
  decision,
  busy,
  failure,
  onClose,
  onConfirm,
}: {
  decision: Decision;
  busy: boolean;
  /** Why the last attempt failed, shown next to the form. */
  failure?: string;
  onClose: () => void;
  onConfirm: (reason: string | undefined) => void;
}) {
  const copy = DECISIONS[decision];
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | undefined>();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = reason.trim();
    // Same rule as the service: a reason the association reads has at least 5 characters.
    const next =
      copy.reason && value.length < 5
        ? 'Nhập lý do ít nhất 5 ký tự để hiệp hội biết cần làm gì.'
        : value.length > 2000
          ? 'Lý do tối đa 2.000 ký tự.'
          : undefined;
    setError(next);
    if (!next) onConfirm(value || undefined);
  }
  return (
    <FormDialog
      open
      size="md"
      title={copy.title}
      description={
        decision === 'approve'
          ? 'Các giá trị đề nghị sẽ thay thế thông tin hiện tại của hiệp hội và được ghi vào lịch sử.'
          : 'Hiệp hội sẽ thấy lý do này trong trang hồ sơ.'
      }
      busy={busy}
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextAreaField
          label={copy.reason ? 'Lý do' : 'Ghi chú (không bắt buộc)'}
          name="reason"
          required={copy.reason}
          hint={copy.reason ? 'Ít nhất 5 ký tự. Hiệp hội sẽ đọc được nội dung này.' : undefined}
          rows={3}
          maxLength={2000}
          value={reason}
          error={error}
          onChange={(event) => setReason(event.target.value)}
        />
        {failure && !error ? <Alert tone="danger">{failure}</Alert> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="submit"
            variant={decision === 'reject' ? 'danger' : 'primary'}
            loading={busy}
          >
            {copy.label}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

/** What the association asked to change, why, and its evidence. */
function RequestDetail({ view }: { view: TenantChangeRequestView }) {
  const { request } = view;
  return (
    <div className="flex flex-col gap-5">
      {request.status === 'SUBMITTED' && request.proposedLegalName !== null ? (
        <Alert tone="warning">
          Yêu cầu đổi tên pháp lý: đối chiếu quyết định đính kèm với tên đề nghị trước khi duyệt.
        </Alert>
      ) : null}
      <TenantProposalTable view={view} />
      {view.request.proposedTaxId || view.request.proposedLegalName ? (
        // The identity the association would have after approval is what the authority must hold.
        <TaxRegistryCheck
          key={view.request.proposedTaxId ?? view.current.taxId ?? ''}
          taxId={view.request.proposedTaxId ?? view.current.taxId ?? ''}
          legalName={view.request.proposedLegalName ?? view.current.legalName}
          address={view.request.proposedAddressText ?? view.current.addressText ?? ''}
        />
      ) : null}
      <section aria-label="Lý do của hiệp hội" className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold! text-fg">Lý do của hiệp hội</h3>
        <p className="text-sm whitespace-pre-line text-fg-secondary">{request.reason}</p>
      </section>
      <section aria-label="Tệp chứng minh" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold! text-fg">Tệp chứng minh</h3>
        <TenantAttachmentList tenantId={null} view={view} />
      </section>
      {request.decisionReason ? (
        <section aria-label="Phản hồi đã gửi" className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold! text-fg">Phản hồi đã gửi</h3>
          <p className="text-sm whitespace-pre-line text-fg-secondary">{request.decisionReason}</p>
        </section>
      ) : null}
    </div>
  );
}

/** Left-column entry for the association's profile history. */
const HISTORY = 'history';

/**
 * Super Admin's tab on one association: its change requests (approve, reject or ask for more
 * information) and the append-only history of its profile values.
 */
export function TenantChangeRequestsTab({
  tenantId,
  onApplied,
}: {
  tenantId: string;
  /** Called after a decision so the parent can refresh tenant data and pending counts. */
  onApplied: () => void;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.queue(tenantId, null, signal),
    [tenantId],
  );
  const requests = useAsyncResource(loader);
  const action = useResourceAction(requests.reload);
  const [pending, setPending] = useState<{
    view: TenantChangeRequestView;
    decision: Decision;
  } | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  // The request (or the history) shown on the right; null follows the first request.
  const [selected, setSelected] = useState<string | null>(null);
  // Only a failure of the decision sent from the open dialog is shown inside it.
  const [attempted, setAttempted] = useState(false);

  async function submitDecision(reason: string | undefined) {
    if (!pending) return;
    setAttempted(true);
    const { view, decision } = pending;
    const done = await action.execute(
      () => tenantChangeApi.decide(view.request.requestId, decision, view.request.version, reason),
      { success: DECISIONS[decision].success },
    );
    // On failure the dialog stays open with the reason, so the decision can be corrected and sent again.
    if (!done) return;
    setPending(null);
    if (decision === 'approve') setHistoryKey((value) => value + 1);
    onApplied();
  }

  // Waiting requests first, then the rest, newest first.
  const views = [...(requests.data ?? [])].sort(
    (a, b) =>
      Number(isOpenTenantChange(b.request.status)) - Number(isOpenTenantChange(a.request.status)) ||
      Date.parse(b.request.updatedAt) - Date.parse(a.request.updatedAt),
  );
  const openCount = views.filter((view) => isOpenTenantChange(view.request.status)).length;
  const shownId =
    selected === HISTORY || views.some((view) => view.request.requestId === selected)
      ? selected
      : (views[0]?.request.requestId ?? HISTORY);
  const shown = views.find((view) => view.request.requestId === shownId) ?? null;
  const fields = (view: TenantChangeRequestView) =>
    proposedFields(view.request)
      .map((field) => field.label)
      .join(', ') || 'Thông tin hồ sơ';
  const item = (active: boolean) =>
    `flex w-full items-start gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors ${
      active ? 'bg-primary-subtle' : 'hover:bg-subtle'
    }`;
  const decide = (view: TenantChangeRequestView, decision: Decision) => {
    setAttempted(false);
    setPending({ view, decision });
  };

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      <ActionFeedbackAlert feedback={action.feedback} />
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <ScrollPanel
          title="Yêu cầu thay đổi"
          description={
            requests.data
              ? `${openCount} đang chờ xử lý · ${views.length - openCount} đã xử lý`
              : undefined
          }
          bodyClassName="p-2"
          pinned={
            <button
              type="button"
              aria-current={shownId === HISTORY ? 'true' : undefined}
              onClick={() => setSelected(HISTORY)}
              className={item(shownId === HISTORY)}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-fg">
                  Lịch sử thay đổi thông tin
                </span>
                <span className="block text-xs text-fg-secondary">
                  Mọi giá trị hồ sơ đã áp dụng
                </span>
              </span>
            </button>
          }
        >
          {requests.status === 'error' && !requests.data ? (
            <ErrorBlock error={requests.error} onRetry={requests.reload} />
          ) : !requests.data ? (
            <LoadingBlock />
          ) : views.length === 0 ? (
            <p className="px-3 py-2 text-sm text-fg-secondary">Hiệp hội chưa gửi yêu cầu nào.</p>
          ) : (
            <nav aria-label="Các yêu cầu thay đổi" className="flex flex-col gap-1">
              {views.map((view) => {
                const active = view.request.requestId === shownId;
                return (
                  <button
                    key={view.request.requestId}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => setSelected(view.request.requestId)}
                    className={item(active)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-fg">
                        {fields(view)}
                      </span>
                      <span className="block text-xs text-fg-secondary tabular-nums">
                        {formatDateTime(view.request.submittedAt ?? view.request.createdAt)}
                      </span>
                    </span>
                    <StatusBadge {...tenantChangeStatus[view.request.status]} />
                  </button>
                );
              })}
            </nav>
          )}
        </ScrollPanel>

        {shown ? (
          <ScrollPanel
            title={`Đổi ${fields(shown).toLocaleLowerCase('vi-VN')}`}
            description={[
              `Tạo ${formatDateTime(shown.request.createdAt)}`,
              shown.request.submittedAt ? `gửi ${formatDateTime(shown.request.submittedAt)}` : null,
              shown.request.decidedAt ? `xử lý ${formatDateTime(shown.request.decidedAt)}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            actions={
              <>
                <StatusBadge {...tenantChangeStatus[shown.request.status]} />
                {shown.request.status === 'SUBMITTED' ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={action.pending}
                      onClick={() => decide(shown, 'request-more-info')}
                    >
                      Yêu cầu bổ sung
                    </Button>
                    <Button
                      variant="outline"
                      className="border-danger/40 text-danger hover:bg-danger/10 hover:text-danger"
                      disabled={action.pending}
                      onClick={() => decide(shown, 'reject')}
                    >
                      Từ chối
                    </Button>
                    <Button disabled={action.pending} onClick={() => decide(shown, 'approve')}>
                      Duyệt
                    </Button>
                  </>
                ) : null}
              </>
            }
          >
            <RequestDetail view={shown} />
          </ScrollPanel>
        ) : (
          <ScrollPanel
            title="Lịch sử thay đổi thông tin"
            description="Giá trị cũ → mới, ai thay đổi và lúc nào."
          >
            <TenantProfileHistory key={historyKey} tenantId={tenantId} admin />
          </ScrollPanel>
        )}
      </div>
      {pending ? (
        <DecisionDialog
          decision={pending.decision}
          busy={action.pending}
          failure={
            attempted && action.feedback?.tone === 'danger' ? action.feedback.message : undefined
          }
          onClose={() => setPending(null)}
          onConfirm={(reason) => void submitDecision(reason)}
        />
      ) : null}
    </div>
  );
}

/** Platform-wide queue of submitted change requests, shown above the association list. */
export function TenantChangeQueue() {
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.queue(null, 'SUBMITTED', signal),
    [],
  );
  const queue = useAsyncResource(loader);
  const items = queue.data ?? [];
  if (items.length === 0) return null;
  return (
    <Panel title={`Yêu cầu thay đổi thông tin chờ duyệt (${items.length})`}>
      <ul className="divide-y divide-border">
        {items.map((view) => (
          <li key={view.request.requestId} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{view.tenantName ?? view.current.displayName}</p>
              <p className="text-caption text-fg-secondary">
                {proposedFields(view.request)
                  .map((field) => field.label)
                  .join(', ')}{' '}
                · Gửi lúc {formatDateTime(view.request.submittedAt ?? view.request.updatedAt)}
              </p>
            </div>
            <Link
              to={`${platformPaths.tenant(view.request.tenantId)}?tab=changes`}
              className="text-body font-semibold text-primary hover:underline"
            >
              Xem xét
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
