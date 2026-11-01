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
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  isOpenTenantChange,
  proposedFields,
  tenantChangeApi,
  tenantChangeStatus,
  type TenantChangeRequestView,
} from '../model/tenantChangeRequests';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';
import {
  TenantAttachmentList,
  TenantProfileHistory,
  TenantProposalTable,
} from './TenantChangeShared';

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
      className="sa-tenant-decision-dialog"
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

function RequestReview({
  view,
  busy,
  onDecide,
}: {
  view: TenantChangeRequestView;
  busy: boolean;
  onDecide: (decision: Decision) => void;
}) {
  const { request } = view;
  const legalChange = request.proposedLegalName !== null;
  return (
    <div className="sa-tenant-change-record flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusBadge {...tenantChangeStatus[request.status]} />
        <p className="text-caption text-fg-secondary">
          Tạo lúc {formatDateTime(request.createdAt)}
          {request.submittedAt ? ` · Gửi lúc ${formatDateTime(request.submittedAt)}` : ''}
          {request.decidedAt ? ` · Xử lý lúc ${formatDateTime(request.decidedAt)}` : ''}
        </p>
      </div>
      <TenantProposalTable view={view} />
      <div>
        <p className="mb-1 text-caption font-medium text-fg-secondary">Lý do của hiệp hội</p>
        <p className="text-body whitespace-pre-line">{request.reason}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-caption font-medium text-fg-secondary">Tệp chứng minh</p>
        <TenantAttachmentList tenantId={null} view={view} />
      </div>
      {request.decisionReason ? (
        <p className="text-caption text-fg-secondary">Phản hồi đã gửi: {request.decisionReason}</p>
      ) : null}
      {request.status === 'SUBMITTED' ? (
        <>
          {legalChange ? (
            <Alert tone="warning">
              Yêu cầu đổi tên pháp lý: đối chiếu quyết định đính kèm với tên đề nghị trước khi
              duyệt.
            </Alert>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => onDecide('reject')}>
              Từ chối
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => onDecide('request-more-info')}
            >
              Yêu cầu bổ sung
            </Button>
            <Button disabled={busy} onClick={() => onDecide('approve')}>
              Duyệt
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * Super Admin's tab on one association: its change requests (approve, reject or ask for more
 * information) and the append-only history of its profile values.
 */
export function TenantChangeRequestsTab({
  tenantId,
  onApplied,
}: {
  tenantId: string;
  /** Called after an approval so the page shows the new identity values. */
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
  // Only a failure of the decision sent from the open dialog is shown inside it.
  const [attempted, setAttempted] = useState(false);

  async function decide(reason: string | undefined) {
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
    if (decision === 'approve') {
      setHistoryKey((value) => value + 1);
      onApplied();
    }
  }

  const views = requests.data ?? [];
  const open = views.filter((view) => isOpenTenantChange(view.request.status));
  const closed = views.filter((view) => !isOpenTenantChange(view.request.status));
  const card = (view: TenantChangeRequestView) => (
    <RequestReview
      key={view.request.requestId}
      view={view}
      busy={action.pending}
      onDecide={(decision) => {
        setAttempted(false);
        setPending({ view, decision });
      }}
    />
  );
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Yêu cầu thay đổi thông tin">
        <div className="flex flex-col gap-4 p-4">
          <ActionFeedbackAlert feedback={action.feedback} />
          {requests.status === 'error' && !requests.data ? (
            <ErrorBlock error={requests.error} onRetry={requests.reload} />
          ) : !requests.data ? (
            <LoadingBlock />
          ) : (
            <>
              {open.length === 0 ? (
                <p className="text-body text-fg-secondary">Không có yêu cầu nào đang chờ xử lý.</p>
              ) : (
                open.map(card)
              )}
              {closed.length > 0 ? (
                <details className="rounded-lg border border-border p-4">
                  <summary className="cursor-pointer font-semibold">
                    Yêu cầu đã xử lý ({closed.length})
                  </summary>
                  <div className="mt-3 flex flex-col gap-4">{closed.map(card)}</div>
                </details>
              ) : null}
            </>
          )}
        </div>
      </Panel>
      <Panel title="Lịch sử thay đổi thông tin">
        <div className="p-4">
          <TenantProfileHistory key={historyKey} tenantId={tenantId} admin />
        </div>
      </Panel>
      {pending ? (
        <DecisionDialog
          decision={pending.decision}
          busy={action.pending}
          failure={
            attempted && action.feedback?.tone === 'danger' ? action.feedback.message : undefined
          }
          onClose={() => setPending(null)}
          onConfirm={(reason) => void decide(reason)}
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
