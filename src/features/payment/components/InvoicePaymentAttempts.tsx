import { useCallback } from 'react';
import { apiRequest } from '@/core/api';
import { paymentIntentStatus } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, ErrorBlock, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { BILLING_API } from '../model/paymentExperience';

/** One checkout of an invoice (Billing `GET invoices/{id}/payment-attempts`), cancelled or failed ones included. */
interface PaymentAttempt {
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

const PROVIDER_LABELS: Record<string, string> = { PAYOS: 'PayOS' };

/** Every payment attempt of one invoice, so the invoice page alone answers "was it paid, and how". */
export function InvoicePaymentAttempts({
  invoiceId,
  scopeType,
  scopeId,
}: {
  invoiceId: string;
  /** IAM evaluation scope of the page: PLATFORM for SA, the association's TENANT for AA. */
  scopeType: 'PLATFORM' | 'TENANT';
  scopeId?: string;
}) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      apiRequest<PaymentAttempt[]>(
        `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/payment-attempts`,
        {
          authenticated: true,
          signal,
          query: {
            iamScopeType: scopeType,
            iamScopeId: scopeType === 'TENANT' ? scopeId : undefined,
          },
        },
      ),
    [invoiceId, scopeType, scopeId],
  );
  const attempts = useAsyncResource(loader);
  return (
    <Panel
      title="Các lần thanh toán"
      actions={
        <Button variant="ghost" disabled={attempts.status === 'loading'} onClick={attempts.reload}>
          Tải lại giao dịch
        </Button>
      }
    >
      <p className="text-sm text-fg-muted">
        Hủy hoặc hết hạn một lần thanh toán không hủy hóa đơn. Hóa đơn vẫn chờ thanh toán nếu chưa
        thu đủ tiền.
      </p>
      {attempts.status === 'error' && !attempts.data ? (
        <ErrorBlock error={attempts.error} onRetry={attempts.reload} />
      ) : !attempts.data ? (
        <LoadingBlock />
      ) : attempts.data.length === 0 ? (
        <p className="text-sm text-fg-muted">Chưa có lần thanh toán nào cho hóa đơn này.</p>
      ) : (
        <ul className="space-y-2">
          {attempts.data.map((attempt) => (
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
                  Tạo lúc {formatDateTime(attempt.createdAt) ?? '—'}
                  {attempt.paidAt ? ` · Trả lúc ${formatDateTime(attempt.paidAt)}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-fg">{formatMoney(attempt.amount)}</span>
                <StatusBadge {...paymentIntentStatus(attempt.status)} />
                {Number(attempt.providerAmountPaid) > 0 && attempt.status !== 'SUCCEEDED' ? (
                  <Alert tone="warning">
                    Cần đối soát: nhà cung cấp ghi nhận{' '}
                    {formatMoney(Number(attempt.providerAmountPaid))}.
                  </Alert>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
