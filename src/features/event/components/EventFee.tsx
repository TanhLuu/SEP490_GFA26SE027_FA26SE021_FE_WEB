import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useCallback, useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { communityErrorMessage } from '@/features/community/model/communityErrors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, Panel, TextField } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { PayOsFacts } from '@/features/payment/components/PayOsFacts';
import { eventFeeAdminApi, eventFeePaymentApi, type EventFeeStatus } from '../api/eventFeeApi';

/**
 * Association side of a paid event: the attendance fee lives in Billing as an EVENT_FEE charge rule.
 * Publishing a paid event requires exactly one fee in effect.
 */
export function EventFeePanel({
  tenantId,
  eventId,
  canManage,
}: {
  tenantId: string;
  eventId: string;
  canManage: boolean;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => eventFeeAdminApi.activeRule(tenantId, eventId, signal),
    [tenantId, eventId],
  );
  const fee = useAsyncResource(loader);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = /^[0-9]+$/.test(amount.trim()) ? Number(amount.trim()) : NaN;
    if (!Number.isInteger(value) || value < 1000 || value > 50000000) {
      setMessage({
        tone: 'danger',
        text: 'Phí tham dự phải là số nguyên từ 1.000 đến 50.000.000 đồng, không nhập dấu phân cách.',
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await eventFeeAdminApi.setFee(tenantId, eventId, value, fee.data ?? null);
      setAmount('');
      setMessage({ tone: 'success', text: 'Đã lưu phí tham dự.' });
      fee.reload();
    } catch (error) {
      setMessage({
        tone: 'danger',
        text: communityErrorMessage(normalizeError(error), {
          forbidden: 'Bạn không có quyền cấu hình phí của hiệp hội.',
          conflict: 'Không lưu được phí vì trùng khoảng thời gian áp dụng. Tải lại và thử lại.',
          validation: 'Phí tham dự không hợp lệ.',
        }),
      });
      fee.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Phí tham dự"
      description="Hội viên đăng ký sự kiện có thu phí sẽ nhận hóa đơn và thanh toán qua cổng thanh toán của hiệp hội. Đăng ký được xác nhận khi thanh toán thành công."
    >
      <div className="flex flex-col gap-3">
        {fee.status === 'error' && !fee.data ? (
          <Alert tone="danger">Không tải được phí tham dự từ hệ thống thanh toán.</Alert>
        ) : fee.status === 'loading' && fee.data === null ? (
          <p className="text-body text-fg-secondary">Đang tải phí tham dự…</p>
        ) : fee.data ? (
          <p className="text-body">
            Phí hiện tại: <strong>{formatMoney(fee.data.amount)}</strong>
          </p>
        ) : (
          <Alert tone="warning">Chưa có phí tham dự. Cần đặt phí trước khi công bố sự kiện.</Alert>
        )}
        {canManage ? (
          <form
            noValidate
            onSubmit={(event) => void submit(event)}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[12rem] flex-1">
              <TextField
                label={fee.data ? 'Phí mới (VND)' : 'Phí tham dự (VND)'}
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" disabled={busy || !amount.trim()}>
              {fee.data ? 'Đổi phí' : 'Đặt phí'}
            </Button>
          </form>
        ) : null}
        {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      </div>
    </Panel>
  );
}

/** Business Owner side: pay the invoice of a PENDING_PAYMENT registration through the configured gateway. */
export function EventFeePayment({
  accountId,
  companyId,
  invoiceId,
  onPaid,
}: {
  accountId: string;
  companyId: string;
  invoiceId: string;
  onPaid: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [facts, setFacts] = useState<EventFeeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [started, setStarted] = useState(
    () => eventFeePaymentApi.attempt(accountId, invoiceId) !== null,
  );

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const result = await eventFeePaymentApi.launch(accountId, companyId, invoiceId);
      setStarted(true);
      setStatus(result.intent.status);
      setFacts({ intent: result.intent });
      if (['CANCELLED', 'EXPIRED', 'FAILED'].includes(result.intent.status)) {
        const next = await eventFeePaymentApi.check(
          companyId,
          result.intent.paymentIntentId,
          accountId,
          invoiceId,
        );
        setFacts(next);
        setStatus(next.resolvedStatus);
        setCheckoutUrl(null);
        setStarted(next.resolvedStatus !== 'VOID');
        if (next.resolvedStatus === 'VOID') onPaid();
        return;
      }
      if (result.payUrl) {
        const url = new URL(result.payUrl);
        if (url.protocol !== 'https:' || url.username || url.password)
          throw new Error('Invalid checkout URL');
        setCheckoutUrl(result.payUrl);
        window.open(result.payUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (failure) {
      setError(
        communityErrorMessage(normalizeError(failure), {
          conflict: 'Hóa đơn không còn ở trạng thái có thể thanh toán.',
          unavailable: 'Cổng thanh toán đang gián đoạn. Vui lòng thử lại sau.',
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    const intent = eventFeePaymentApi.attempt(accountId, invoiceId)?.paymentIntentId;
    if (!intent) return;
    setBusy(true);
    setError(null);
    try {
      const inspected = await eventFeePaymentApi.check(companyId, intent, accountId, invoiceId);
      setFacts(inspected);
      const next = inspected.resolvedStatus;
      setStatus(next);
      if (['FAILED', 'CANCELLED', 'EXPIRED', 'VOID'].includes(next)) {
        setCheckoutUrl(null);
        setStarted(eventFeePaymentApi.attempt(accountId, invoiceId) !== null);
      }
      if (next === 'SUCCEEDED' || next === 'VOID') onPaid();
    } catch (failure) {
      setError(communityErrorMessage(normalizeError(failure)));
    } finally {
      setBusy(false);
    }
  }

  const paid = status === 'SUCCEEDED';
  const providerFunds = !paid && Number(facts?.intent.providerAmountPaid ?? 0) > 0;
  usePaymentAutoRefresh(check, { enabled: started && !paid && status !== 'VOID', busy });
  return (
    <div className="flex flex-col gap-2">
      {status === 'VOID' ? (
        <Alert>
          Thanh toán đã hủy. Đăng ký tham dự đang được cập nhật; bạn có thể đăng ký lại khi còn chỗ.
        </Alert>
      ) : paid ? (
        <Alert tone="success">Đã thanh toán. Đăng ký sẽ được xác nhận trong giây lát.</Alert>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={busy || providerFunds} onClick={() => void pay()}>
            {checkoutUrl
              ? 'Mở lại trang thanh toán'
              : started
                ? 'Khôi phục yêu cầu thanh toán'
                : 'Thanh toán phí tham dự'}
          </Button>
          {started ? (
            <Button variant="outline" disabled={busy} onClick={() => void check()}>
              Tôi đã thanh toán — kiểm tra lại
            </Button>
          ) : null}
        </div>
      )}
      {started && !checkoutUrl && !paid && status !== 'VOID' ? (
        <p className="text-caption text-fg-muted">
          Liên kết thanh toán chưa có trong phiên này. Khôi phục cùng yêu cầu hoặc kiểm tra trạng
          thái trước khi tiếp tục.
        </p>
      ) : null}
      {status && !paid && status !== 'VOID' ? (
        <p className="text-caption text-fg-muted">
          {status === 'FAILED'
            ? 'Lần thanh toán trước không thành công.'
            : 'Đang chờ cổng thanh toán xác nhận.'}
        </p>
      ) : null}
      {providerFunds ? (
        <Alert tone="warning">PayOS đã ghi nhận tiền. Khoản thanh toán đang chờ đối soát.</Alert>
      ) : null}
      {facts ? <PayOsFacts intent={facts.intent} invoice={facts.invoice} /> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </div>
  );
}
