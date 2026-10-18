import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { PayOsFacts } from '@/features/payment/components/PayOsFacts';
import { apiRequest, platformTenantPath } from '@/core/api';
import { Link } from 'react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeError } from '@/core/errors';
import { paymentAttemptFinished } from '@/features/payment/model/paymentAttempt';
import { usePlatformPaymentChannel } from '@/features/payment/model/usePlatformPaymentChannel';
import { PlatformPaymentChannelInfo } from '@/features/payment/components/PlatformPaymentChannelInfo';
import {
  billingApi,
  invoiceStatus,
  isPayable,
  isSafePayUrl,
  isUnknownOutcome,
  paymentAttempts,
  paymentIntentStatus,
  platformErrorMessage,
  type BillingScope,
  type PaymentStatus,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, DetailList, LoadingBlock, StatusBadge } from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';

const POLL_INTERVAL_MS = 5000;
const POLL_LIMIT = 12;

/**
 * Payment of a pending Platform subscription term by its tenant (Tenant payer). Billing selects the
 * amount and destination; the browser only launches the backend-issued provider page and then
 * reads Billing's authoritative status. A provider redirect never marks the term as paid.
 */
export function TermPayment({
  tenantId,
  subscriptionId,
  onSettled,
}: {
  tenantId: string;
  subscriptionId: string;
  /** Called after Billing reports the invoice PAID so the subscription view reloads. */
  onSettled: () => void;
}) {
  const channel = usePlatformPaymentChannel();
  const scope: BillingScope = { iamScopeType: 'TENANT', iamScopeId: tenantId };
  const key = `term:${subscriptionId}`;
  const loader = useCallback(
    (signal: AbortSignal) =>
      billingApi.subscriptionInvoices(
        { iamScopeType: 'TENANT', iamScopeId: tenantId },
        tenantId,
        subscriptionId,
        signal,
      ),
    [tenantId, subscriptionId],
  );
  const invoices = useAsyncResource(loader);
  const [storedAttempt, setAttempt] = useState(() => paymentAttempts.current(key));
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'info' | 'warning' | 'danger' | 'success';
    text: string;
  } | null>(null);
  const polls = useRef(0);
  const [pollingDone, setPollingDone] = useState(false);

  const invoice = invoices.data?.items[0] ?? null;
  const paid = invoice?.status === 'PAID' || status?.invoice.status === 'PAID';
  const attempt = paid ? null : storedAttempt;

  const reloadInvoices = invoices.reload;
  const readStatus = useCallback(
    async (refresh: boolean) => {
      const intentId = paymentAttempts.current(key)?.paymentIntentId;
      if (!intentId) {
        reloadInvoices();
        return;
      }
      try {
        if (refresh)
          await billingApi.refreshPayment(
            { iamScopeType: 'TENANT', iamScopeId: tenantId },
            intentId,
          );
        const value = await billingApi.paymentStatus(
          { iamScopeType: 'TENANT', iamScopeId: tenantId },
          intentId,
        );
        setStatus(value);
        if (value.invoice.status === 'VOID') {
          await apiRequest(
            platformTenantPath(
              `/api/tenants/${tenantId}/subscriptions/${subscriptionId}/reconcile`,
            ),
            {
              method: 'POST',
              authenticated: true,
              replayOnUnauthorized: false,
            },
          );
          reloadInvoices();
          onSettled();
        }
        if (paymentAttemptFinished(value.intent, value.invoice.status)) {
          paymentAttempts.finish(key);
          setAttempt(null);
          setNotice(
            value.invoice.status === 'PAID'
              ? { tone: 'success', text: 'Hệ thống đã xác nhận thanh toán đủ.' }
              : value.invoice.status === 'VOID'
                ? { tone: 'info', text: 'Hóa đơn đã hủy, không cần thanh toán.' }
                : {
                    tone: 'warning',
                    text: `Giao dịch đã kết thúc (${paymentIntentStatus(value.intent.status).label.toLowerCase()}). Bạn có thể thanh toán lại.`,
                  },
          );
        }
      } catch (error) {
        setNotice({
          tone: 'danger',
          text: platformErrorMessage(error, {
            unavailable: 'Hệ thống thanh toán tạm thời không khả dụng.',
          }),
        });
      }
    },
    [reloadInvoices, key, tenantId, subscriptionId, onSettled],
  );

  // Only an authoritative PAID answer ends the attempt; a provider redirect never does.
  useEffect(() => {
    if (paid) paymentAttempts.finish(key);
  }, [paid, key]);

  useEffect(() => {
    if (!attempt || pollingDone) return;
    const timer = window.setTimeout(() => {
      polls.current += 1;
      if (polls.current >= POLL_LIMIT) setPollingDone(true);
      void readStatus(true);
    }, POLL_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [attempt, pollingDone, readStatus, status]);
  usePaymentAutoRefresh(() => readStatus(true), { enabled: !!attempt, poll: pollingDone });

  useEffect(() => {
    if (paid) onSettled();
  }, [paid, onSettled]);

  const pay = useSubmitAction((signal, invoiceId: string, clientRequestId: string) =>
    billingApi.startPayment(scope, invoiceId, clientRequestId, signal),
  );

  async function start() {
    if (!invoice) return;
    setNotice(null);
    const current = paymentAttempts.begin(key);
    if (!current) {
      setNotice({
        tone: 'danger',
        text: 'Không thể lưu mã yêu cầu thanh toán. Cho phép lưu trữ trên trình duyệt trước khi tiếp tục.',
      });
      return;
    }
    setAttempt(current);
    const result = await pay.run(invoice.invoiceId, current.clientRequestId);
    if (result.status === 'skipped') return;
    if (result.status === 'success') {
      paymentAttempts.recordIntent(
        key,
        result.value.intent.paymentIntentId,
        result.value.intent.clientRequestId,
      );
      if (paymentAttemptFinished(result.value.intent)) {
        paymentAttempts.finish(key);
        setAttempt(null);
        setNotice({
          tone: 'warning',
          text: 'Giao dịch trước đã kết thúc. Bạn có thể thanh toán lại.',
        });
        return;
      }
      if (isSafePayUrl(result.value.payUrl)) {
        window.location.assign(result.value.payUrl);
        return;
      }
      polls.current = 0;
      setPollingDone(false);
      setNotice({ tone: 'info', text: 'Giao dịch đang được xử lý.' });
      return;
    }
    const error = normalizeError(result.error);
    if (isUnknownOutcome(error)) {
      setNotice({
        tone: 'warning',
        text: 'Chưa xác định được kết quả khởi tạo thanh toán. Thử lại sẽ dùng lại cùng giao dịch, không tạo giao dịch mới.',
      });
      return;
    }
    if (error.status === 409 || error.status === 422) {
      invoices.reload();
    }
    setNotice({
      tone: 'danger',
      text: platformErrorMessage(error, {
        conflict: 'Hóa đơn không còn ở trạng thái có thể thanh toán. Dữ liệu đã được tải lại.',
        forbidden: 'Tài khoản không có quyền thanh toán hóa đơn của hiệp hội này.',
      }),
    });
  }

  if (invoices.status === 'error' && !invoices.data) {
    return (
      <Alert
        tone="danger"
        action={
          <Button variant="outline" onClick={invoices.reload}>
            Thử lại
          </Button>
        }
      >
        {platformErrorMessage(invoices.error, {
          unavailable: 'Hệ thống thanh toán tạm thời không khả dụng.',
        })}
      </Alert>
    );
  }
  if (!invoices.data) return <LoadingBlock rows={1} label="Đang tải hóa đơn…" />;
  if (!invoice) {
    return (
      <Alert
        tone="info"
        action={
          <Button variant="outline" onClick={invoices.reload}>
            Kiểm tra lại
          </Button>
        }
      >
        Hóa đơn của kỳ này đang được tạo. Vui lòng kiểm tra lại sau ít phút.
      </Alert>
    );
  }

  const meta = invoiceStatus(status?.invoice.status ?? invoice.status);
  const remaining =
    status?.invoice.remainingAmount ?? Math.max(invoice.totalAmount - invoice.paidAmount, 0);

  return (
    <div className="flex flex-col gap-3">
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {attempt && !paid ? (
        <Alert tone="info" title="Đang chờ xác nhận thanh toán">
          Kết quả chỉ được ghi nhận khi hệ thống thanh toán xác minh giao dịch.
          {' Trang tự động đồng bộ với PayOS khi đang mở.'}
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-caption text-fg-secondary">{invoice.invoiceNumber}</span>
        <StatusBadge {...meta} />
      </div>
      <DetailList
        items={[
          { label: 'Tổng tiền', value: formatMoney(invoice.totalAmount) },
          { label: 'Còn lại', value: formatMoney(remaining) },
          { label: 'Hạn thanh toán', value: formatDate(invoice.dueAt) },
        ]}
      />
      {status ? <PayOsFacts intent={status.intent} /> : null}
      <Link
        className="text-primary underline"
        to={`/association/billing/subscription-invoices/${invoice.invoiceId}`}
      >
        Giao dịch, biên nhận
      </Link>
      {isPayable(status?.invoice.status ?? invoice.status) ? (
        <PlatformPaymentChannelInfo resource={channel} />
      ) : null}
      <div className="flex flex-wrap gap-3">
        {isPayable(status?.invoice.status ?? invoice.status) ? (
          <Button
            disabled={!attempt && (channel.status !== 'success' || !channel.data?.available)}
            loading={pay.pending}
            onClick={() => void start()}
          >
            {attempt
              ? 'Tiếp tục thanh toán'
              : channel.data?.available
                ? `Thanh toán qua ${channel.data.displayName || channel.data.providerCode}`
                : 'Thanh toán gói'}
          </Button>
        ) : null}
        {attempt ? (
          <Button
            variant="outline"
            onClick={() => {
              polls.current = 0;
              setPollingDone(false);
              void readStatus(true);
            }}
          >
            Kiểm tra lại
          </Button>
        ) : null}
      </div>
    </div>
  );
}
