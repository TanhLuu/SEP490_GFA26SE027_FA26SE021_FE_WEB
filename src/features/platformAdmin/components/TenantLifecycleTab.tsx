import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { AppError } from '@/core/errors';
import {
  associationObligationApi,
  communityErrorMessage,
  eventDisplayStatus,
  type EventObligation,
  type RefundObligation,
} from '@/features/community';
import {
  billingApi,
  platformApi,
  platformErrorMessage,
  tenantStatus,
  type TenantDetail,
  type TenantLifecycleView,
  type UnappliedPayment,
  type UnreconciledPayment,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, ErrorBlock, LoadingBlock, StatusBadge } from '@/shared/ui';
import { InfoGroup, type InfoItem } from '@/shared/ui/InfoGroup';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { LIFECYCLE_SECTIONS, suspensionCause, unavailableText } from '../model/tenantLifecycle';
import { LifecycleBlockers, LifecycleItems } from './TenantLifecycleDialog';
import {
  CancelEventDialog,
  RecordRefundForAssociationDialog,
  SettleNoteDialog,
} from './TenantObligationDialogs';

type Pending =
  | { kind: 'settle'; payment: UnappliedPayment }
  | { kind: 'reconcile'; payment: UnreconciledPayment }
  | { kind: 'cancel-event'; event: EventObligation }
  | { kind: 'refund'; event: EventObligation; refund: RefundObligation };

const money = (value: number) => `${formatMoney(value) ?? '—'} đ`;
const when = (value: string | null) => formatDateTime(value) ?? '—';

const SOURCE_LABELS: Record<string, string> = {
  PLATFORM_SUBSCRIPTION: 'Gói nền tảng',
  MEMBERSHIP_FEE: 'Phí hội viên',
  EVENT_FEE: 'Phí sự kiện',
};

function administratorText(lifecycle: TenantLifecycleView): string {
  const { administrator } = lifecycle;
  if (lifecycle.unavailable.includes('IAM')) return 'Chưa kiểm tra được';
  if (!administrator) return '—';
  if (!administrator.exists) return 'Không có tài khoản quản trị';
  if (!administrator.canSignIn) return 'Tài khoản đang bị khóa hoặc chưa xác minh email';
  return administrator.granted ? 'Đang có quyền' : 'Chưa có quyền';
}

/** One row of money or an event to settle, with its actions on the right. */
function Row({
  title,
  detail,
  actions,
}: {
  title: ReactNode;
  detail: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold break-words text-fg">{title}</div>
        <div className="mt-0.5 text-[13px] break-words text-fg-secondary">{detail}</div>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </li>
  );
}

/**
 * Why the association is suspended or closed, what still stops its closing, and where the platform settles it: money
 * received without a place to go, and paid events the association left behind.
 */
export function TenantLifecycleTab({
  tenant,
  lifecycle,
  error,
  onReload,
}: {
  tenant: TenantDetail;
  lifecycle: TenantLifecycleView | null;
  error: AppError | null;
  onReload: () => void;
}) {
  const { tenantId } = tenant;
  const { hash, key: navigationKey } = useLocation();
  const suspended = lifecycle?.status === 'SUSPENDED';
  const paymentsLoader = useCallback(
    (signal: AbortSignal) => billingApi.unreconciledPayments(tenantId, signal),
    [tenantId],
  );
  const unreconciled = useAsyncResource(paymentsLoader);
  const eventsLoader = useCallback(
    (signal: AbortSignal) =>
      suspended ? associationObligationApi.list(tenantId, signal) : Promise.resolve([]),
    [tenantId, suspended],
  );
  const events = useAsyncResource(eventsLoader);
  // A blocker links to the panel that settles it. The lists above it load first, or they push it away.
  const ready = !!lifecycle && events.status !== 'loading' && unreconciled.status !== 'loading';
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, navigationKey, ready]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const action = useSubmitAction((signal, task: (signal: AbortSignal) => Promise<unknown>) =>
    task(signal),
  );

  function reload() {
    onReload();
    unreconciled.reload();
    events.reload();
  }

  async function run(
    task: (signal: AbortSignal) => Promise<unknown>,
    success: string,
    describe: (error: unknown) => string,
  ) {
    setFailure(null);
    setNotice(null);
    const outcome = await action.run(task);
    if (outcome.status === 'skipped') return;
    if (outcome.status === 'error') setFailure(describe(outcome.error));
    else {
      setPending(null);
      setNotice(success);
    }
    reload();
  }

  function open(next: Pending) {
    setFailure(null);
    setNotice(null);
    setPending(next);
  }

  if (!lifecycle)
    return error ? (
      <ErrorBlock error={error} message={platformErrorMessage(error)} onRetry={onReload} />
    ) : (
      <LoadingBlock />
    );

  const closed = lifecycle.status === 'CLOSED';
  const dialog = {
    error: failure,
    busy: action.pending,
    onCancel: () => {
      setPending(null);
      setFailure(null);
    },
  };
  const facts: InfoItem[] = [
    [
      'Trạng thái',
      <StatusBadge
        key="status"
        {...tenantStatus(lifecycle.status, lifecycle.setupCancelled ? null : undefined)}
      />,
    ],
    ...(suspended
      ? ([
          ['Đình chỉ từ', when(lifecycle.suspendedAt)],
          ['Nguồn đình chỉ', suspensionCause(tenant, lifecycle.suspendedByDossier).source, true],
        ] satisfies InfoItem[])
      : []),
    ...(closed
      ? ([
          [
            'Mở lại',
            lifecycle.setupCancelled ? 'Đã hủy khởi tạo, không mở lại được' : 'Có thể mở lại',
            true,
          ],
        ] satisfies InfoItem[])
      : []),
    ['Quyền của quản trị hiệp hội', administratorText(lifecycle), true],
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:h-full lg:overflow-y-auto lg:[scrollbar-width:thin]">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {failure && !pending ? <Alert tone="danger">{failure}</Alert> : null}
      {lifecycle.unavailable.length > 0 ? (
        <Alert
          tone="warning"
          action={
            <Button variant="outline" onClick={reload}>
              Tải lại
            </Button>
          }
        >
          Chưa đọc được dữ liệu {unavailableText(lifecycle.unavailable)}, nên danh sách bên dưới có
          thể thiếu.
        </Alert>
      ) : null}

      <ScrollPanel title="Tình trạng" className="shrink-0">
        <div className="flex flex-col gap-4">
          <InfoGroup title="Hiện tại" items={facts} />
          {lifecycle.blockers.length > 0 ? (
            <Alert tone="danger" title="Cần xử lý trước khi đóng hiệp hội">
              <LifecycleBlockers items={lifecycle.blockers} tenant={tenant} />
            </Alert>
          ) : lifecycle.unavailable.length === 0 && (suspended || lifecycle.status === 'ACTIVE') ? (
            <p className="text-sm text-fg-secondary">Không có việc nào cần xử lý trước khi đóng.</p>
          ) : null}
          {lifecycle.status === 'ACTIVE' ? (
            <p className="text-sm font-medium text-fg">
              Muốn đóng hiệp hội, phải tạm đình chỉ trước.
            </p>
          ) : null}
          {lifecycle.warnings.length > 0 ? (
            <Alert tone="warning" title="Lưu ý">
              <LifecycleItems items={lifecycle.warnings} />
            </Alert>
          ) : null}
        </div>
      </ScrollPanel>

      {suspended ? (
        <ScrollPanel
          id={LIFECYCLE_SECTIONS.events}
          title="Sự kiện có thu phí cần xử lý"
          description="Hiệp hội tự xử lý các mục này. Chỉ làm thay khi hiệp hội không phản hồi; hiệp hội và doanh nghiệp được thông báo."
          className="shrink-0"
          bodyClassName="p-0"
        >
          {events.status === 'error' && !events.data ? (
            <ErrorBlock
              error={events.error}
              message={communityErrorMessage(events.error)}
              onRetry={events.reload}
            />
          ) : !events.data ? (
            <LoadingBlock rows={2} />
          ) : events.data.length === 0 ? (
            <p className="px-5 py-4 text-sm text-fg-secondary">Không có sự kiện cần xử lý.</p>
          ) : (
            <ul>
              {events.data.flatMap((event) => [
                <Row
                  key={event.eventId}
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {event.title}
                      <StatusBadge {...eventDisplayStatus(event)} />
                    </span>
                  }
                  detail={`${when(event.startsAt)} – ${when(event.endsAt)} · ${
                    event.status === 'CANCELLED'
                      ? `${event.missingRefunds.length} khoản phí chưa ghi nhận hoàn`
                      : `${event.paidRegistrations} đăng ký đã xác nhận`
                  }${event.alreadyHeld ? ' · đã có người điểm danh' : ''}`}
                  actions={
                    ['PUBLISHED', 'OPEN', 'CLOSED'].includes(event.status) && !event.alreadyHeld ? (
                      <Button
                        variant="outline"
                        onClick={() => open({ kind: 'cancel-event', event })}
                      >
                        Hủy thay hiệp hội
                      </Button>
                    ) : null
                  }
                />,
                ...event.missingRefunds.map((refund) => (
                  <Row
                    key={refund.registrationId}
                    title={refund.companyName ?? 'Doanh nghiệp không còn trong danh bạ'}
                    detail={`Đã thu ${money(refund.paidAmount)} · ${refund.invoiceNumber}`}
                    actions={
                      <Button
                        variant="outline"
                        onClick={() => open({ kind: 'refund', event, refund })}
                      >
                        Ghi nhận hoàn phí
                      </Button>
                    }
                  />
                )),
              ])}
            </ul>
          )}
        </ScrollPanel>
      ) : null}

      <ScrollPanel
        id={LIFECYCLE_SECTIONS.packageMoney}
        title="Tiền gói nền tảng chưa ghi vào gói"
        description="Tiền đã nhận nhưng hiệp hội đã đóng hoặc kỳ gói không còn khớp."
        className="shrink-0"
        bodyClassName="p-0"
      >
        {lifecycle.unappliedPayments.length === 0 ? (
          <p className="px-5 py-4 text-sm text-fg-secondary">Không có khoản nào.</p>
        ) : (
          <ul>
            {lifecycle.unappliedPayments.map((payment) => (
              <Row
                key={payment.eventId}
                title={
                  <Link
                    className="text-primary underline"
                    to={`/admin/finance/invoices/${payment.invoiceId}`}
                  >
                    Xem hóa đơn
                  </Link>
                }
                detail={`Thanh toán ${when(payment.paidAt)}${
                  closed ? ' · mở lại hiệp hội nếu muốn ghi vào gói' : ''
                }`}
                actions={
                  <>
                    {!closed ? (
                      <Button
                        disabled={action.pending}
                        onClick={() =>
                          void run(
                            (signal) =>
                              platformApi.applyUnappliedPayment(tenantId, payment.eventId, signal),
                            'Đã ghi khoản tiền vào gói.',
                            platformErrorMessage,
                          )
                        }
                      >
                        Ghi vào gói
                      </Button>
                    ) : null}
                    <Button variant="outline" onClick={() => open({ kind: 'settle', payment })}>
                      Đã xử lý bên ngoài
                    </Button>
                  </>
                }
              />
            ))}
          </ul>
        )}
      </ScrollPanel>

      <ScrollPanel
        id={LIFECYCLE_SECTIONS.lateMoney}
        title="Tiền nhận ngoài hóa đơn"
        description="Cổng thanh toán báo đã nhận tiền sau khi hóa đơn đã hủy hoặc đã thu đủ."
        className="shrink-0"
        bodyClassName="p-0"
      >
        {unreconciled.status === 'error' && !unreconciled.data ? (
          <ErrorBlock
            error={unreconciled.error}
            message={platformErrorMessage(unreconciled.error)}
            onRetry={unreconciled.reload}
          />
        ) : !unreconciled.data ? (
          <LoadingBlock rows={1} />
        ) : unreconciled.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-fg-secondary">Không có khoản nào.</p>
        ) : (
          <ul>
            {unreconciled.data.map((payment) => (
              <Row
                key={payment.paymentIntentId}
                title={`${money(payment.receivedAmount)} · ${SOURCE_LABELS[payment.sourceType] ?? payment.sourceType}`}
                detail={
                  <>
                    <Link
                      className="text-primary underline"
                      to={`/admin/finance/invoices/${payment.invoiceId}`}
                    >
                      {payment.invoiceNumber}
                    </Link>
                    {payment.providerReference ? ` · Mã đơn ${payment.providerReference}` : ''}
                    {payment.observedAt ? ` · ${when(payment.observedAt)}` : ''}
                  </>
                }
                actions={
                  <Button variant="outline" onClick={() => open({ kind: 'reconcile', payment })}>
                    Đánh dấu đã xử lý
                  </Button>
                }
              />
            ))}
          </ul>
        )}
      </ScrollPanel>

      {pending?.kind === 'settle' ? (
        <SettleNoteDialog
          {...dialog}
          title="Đánh dấu khoản tiền đã xử lý?"
          description="Khoản tiền không được ghi vào gói. BizConnect chỉ lưu ghi chú, không chuyển tiền."
          onConfirm={(note) =>
            void run(
              (signal) =>
                platformApi.settleUnappliedPayment(tenantId, pending.payment.eventId, note, signal),
              'Đã đánh dấu khoản tiền đã xử lý.',
              platformErrorMessage,
            )
          }
        />
      ) : null}
      {pending?.kind === 'reconcile' ? (
        <SettleNoteDialog
          {...dialog}
          title="Đánh dấu khoản tiền đã xử lý?"
          description={`${money(pending.payment.receivedAmount)} · ${pending.payment.invoiceNumber}. Trạng thái hóa đơn giữ nguyên. BizConnect chỉ lưu ghi chú, không chuyển tiền.`}
          onConfirm={(note) =>
            void run(
              (signal) =>
                billingApi.reconcilePayment(
                  tenantId,
                  pending.payment.paymentIntentId,
                  note,
                  signal,
                ),
              'Đã đánh dấu khoản tiền đã xử lý.',
              platformErrorMessage,
            )
          }
        />
      ) : null}
      {pending?.kind === 'cancel-event' ? (
        <CancelEventDialog
          {...dialog}
          event={pending.event}
          onConfirm={(reason) =>
            void run(
              (signal) =>
                associationObligationApi.cancelEvent(
                  tenantId,
                  pending.event.eventId,
                  { version: pending.event.version, reason },
                  signal,
                ),
              'Đã yêu cầu hủy sự kiện. Danh sách khoản cần ghi nhận hoàn phí có sau khi hủy xong.',
              communityErrorMessage,
            )
          }
        />
      ) : null}
      {pending?.kind === 'refund' ? (
        <RecordRefundForAssociationDialog
          {...dialog}
          refund={pending.refund}
          onConfirm={(body) =>
            void run(
              (signal) =>
                associationObligationApi.recordRefund(
                  tenantId,
                  pending.event.eventId,
                  pending.refund.registrationId,
                  body,
                  signal,
                ),
              'Đã ghi nhận hoàn phí thay hiệp hội.',
              communityErrorMessage,
            )
          }
        />
      ) : null}
    </div>
  );
}
