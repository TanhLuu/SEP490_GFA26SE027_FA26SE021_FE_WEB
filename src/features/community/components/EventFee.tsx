import { usePaymentAutoRefresh, PayOsFacts } from '@/features/payment';
import { useState } from 'react';
import { normalizeError } from '@/core/errors';
import { communityErrorMessage } from '../model/communityErrors';
import { Alert, Button } from '@/shared/ui';
import { eventFeePaymentApi, type EventFeeStatus } from '../api/eventPaymentApi';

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
