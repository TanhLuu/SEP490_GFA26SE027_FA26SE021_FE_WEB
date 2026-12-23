import { normalizeError } from '@/core/errors';
import { PayOsFacts, type PayOsIntentFacts } from './PayOsFacts';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { payOsStatus } from '../model/payOsStatus';
import { paymentIntentStatus } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, ErrorBlock, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatVnd } from '@/shared/utils/formatMoney';
import { invoiceApi, paymentIntentApi } from '../api/paymentApi';

/** One checkout of an invoice (Billing `GET invoices/{id}/payment-attempts`), cancelled or failed ones included. */
interface PaymentAttempt extends PayOsIntentFacts {
  paymentIntentId: string;
  amount: number;
  status: string;
  provider: string;
  providerReference: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  providerStatus?: string | null;
  providerAmountPaid?: number | null;
}

/** Internal receipt issued automatically for a verified payment (not a VAT invoice). */
interface Receipt {
  receiptNumber: string;
  issuedAt: string;
  paymentTransactionId: string;
}

const PROVIDER_LABELS: Record<string, string> = { PAYOS: 'PayOS' };

/** Every payment attempt of one invoice and its receipt, so the invoice page alone answers "was it paid, and how". */
export function InvoicePaymentAttempts({
  invoiceId,
  scopeType,
  scopeId,
  onSynchronized,
  bare = false,
}: {
  invoiceId: string;
  /** Without its own card and heading, for a dialog that already names the invoice. */
  bare?: boolean;
  /** IAM evaluation scope: PLATFORM for SA, TENANT for AA, COMPANY for the payer. */
  scopeType: 'PLATFORM' | 'TENANT' | 'COMPANY';
  scopeId?: string;
  onSynchronized?: () => void;
}) {
  const onSync = useRef(onSynchronized);
  useEffect(() => {
    onSync.current = onSynchronized;
  }, [onSynchronized]);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const query = {
        iamScopeType: scopeType,
        iamScopeId: scopeType !== 'PLATFORM' ? scopeId : undefined,
      };
      const read = () => invoiceApi.paymentAttempts<PaymentAttempt[]>(invoiceId, query, signal);
      const receiptOf = async (items: PaymentAttempt[]) =>
        items.some((item) => item.status === 'SUCCEEDED')
          ? invoiceApi.receipt<Receipt>(invoiceId, query, signal).catch(() => null)
          : null;
      const known = await read();
      const realOrders = known.filter(
        (item) => item.provider === 'PAYOS' && /^\d{1,16}$/.test(item.providerReference ?? ''),
      );
      if (realOrders.length === 0)
        return { items: known, synchronizationError: null, receipt: await receiptOf(known) };
      const synchronized = await Promise.allSettled(
        realOrders.map((item) =>
          paymentIntentApi.refresh(item.paymentIntentId, query, {
            signal,
            replayOnUnauthorized: false,
          }),
        ),
      );
      const latest = await read();
      if (!signal.aborted) onSync.current?.();
      const rejected = synchronized.find((item) => item.status === 'rejected');
      return {
        items: latest,
        synchronizationError:
          rejected?.status === 'rejected' ? normalizeError(rejected.reason) : null,
        receipt: await receiptOf(latest),
      };
    },
    [invoiceId, scopeType, scopeId],
  );
  const attempts = useAsyncResource(loader);
  usePaymentAutoRefresh(attempts.reload, { busy: attempts.status === 'loading' });
  const items = attempts.data?.items;
  const Frame = bare ? BareFrame : AttemptsPanel;
  return (
    <Frame>
      <p className="text-sm text-fg-muted">
        Trạng thái được đối chiếu với PayOS. Hóa đơn chưa nhận tiền được hủy khi các lần thanh toán
        đã đóng; khoản đã nhận tiền được giữ để kiểm tra.
      </p>
      {attempts.data?.synchronizationError ? (
        <ErrorBlock error={attempts.data.synchronizationError} onRetry={attempts.reload} />
      ) : null}
      {attempts.status === 'error' && attempts.data ? (
        <ErrorBlock error={attempts.error} onRetry={attempts.reload} />
      ) : null}
      {attempts.status === 'error' && !attempts.data ? (
        <ErrorBlock error={attempts.error} onRetry={attempts.reload} />
      ) : !items ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <p className="text-sm text-fg-muted">Chưa có lần thanh toán nào cho hóa đơn này.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((attempt) => (
            <li
              key={attempt.paymentIntentId}
              className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-subtle/30 p-3 text-sm sm:flex-row sm:items-center"
            >
              <div>
                <span className="block font-semibold text-fg">
                  {PROVIDER_LABELS[attempt.provider] ?? attempt.provider}
                  {attempt.providerReference ? ` · Mã đơn ${attempt.providerReference}` : ''}
                </span>
                <span className="text-xs text-fg-muted">
                  Khởi tạo trên hệ thống {formatDateTime(attempt.createdAt) ?? '—'}
                  {attempt.paidAt ? ` · Trả lúc ${formatDateTime(attempt.paidAt)}` : ''}
                </span>
                <PayOsFacts intent={attempt} />
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-fg">{formatVnd(attempt.amount)}</span>
                <StatusBadge
                  {...(attempt.providerStatus
                    ? payOsStatus(attempt.providerStatus)
                    : paymentIntentStatus(attempt.status))}
                />
                {Number(attempt.providerAmountPaid) > 0 && attempt.status !== 'SUCCEEDED' ? (
                  <Alert tone="warning">
                    Cần đối soát: nhà cung cấp ghi nhận{' '}
                    {formatVnd(Number(attempt.providerAmountPaid))}.
                  </Alert>
                ) : null}
                {attempt.status === 'SUCCEEDED' &&
                Number(attempt.providerAmountPaid) > Number(attempt.amount) ? (
                  <Alert tone="warning">
                    Nhận thừa{' '}
                    {formatVnd(Number(attempt.providerAmountPaid) - Number(attempt.amount))}. Bên
                    nhận tiền tự chuyển trả bên ngoài hệ thống.
                  </Alert>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {items?.some((item) => item.status === 'SUCCEEDED') ? (
        <div className="rounded-lg border border-border p-3 text-sm">
          <span className="block font-semibold text-fg">Biên nhận</span>
          {attempts.data?.receipt ? (
            <span className="text-xs text-fg-muted">
              Số {attempts.data.receipt.receiptNumber} · Phát hành{' '}
              {formatDateTime(attempts.data.receipt.issuedAt)} · Mã giao dịch{' '}
              {attempts.data.receipt.paymentTransactionId}
            </span>
          ) : (
            <span className="text-xs text-fg-muted">Biên nhận đang được phát hành.</span>
          )}
          <span className="block text-xs text-fg-muted">
            Biên nhận nội bộ do hệ thống tự phát hành, không phải hóa đơn GTGT.
          </span>
        </div>
      ) : null}
    </Frame>
  );
}

function AttemptsPanel({ children }: { children: ReactNode }) {
  return <Panel title="Các lần thanh toán">{children}</Panel>;
}

function BareFrame({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>;
}
