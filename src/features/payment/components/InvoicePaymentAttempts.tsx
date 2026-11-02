import { ReloadButton } from '@/shared/ui/ReloadButton';
import { normalizeError } from '@/core/errors';
import { PayOsFacts, type PayOsIntentFacts } from './PayOsFacts';
import { useCallback, useEffect, useRef } from 'react';
import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { payOsStatus } from '../model/payOsStatus';
import { apiRequest } from '@/core/api';
import { paymentIntentStatus } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, ErrorBlock, LoadingBlock, Panel, StatusBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { BILLING_API } from '../model/paymentExperience';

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

const PROVIDER_LABELS: Record<string, string> = { PAYOS: 'PayOS' };

/** Every payment attempt of one invoice, so the invoice page alone answers "was it paid, and how". */
export function InvoicePaymentAttempts({
  invoiceId,
  scopeType,
  scopeId,
  onSynchronized,
}: {
  invoiceId: string;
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
      const read = () =>
        apiRequest<PaymentAttempt[]>(
          `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/payment-attempts`,
          {
            authenticated: true,
            signal,
            query: {
              iamScopeType: scopeType,
              iamScopeId: scopeType !== 'PLATFORM' ? scopeId : undefined,
            },
          },
        );
      const known = await read();
      const realOrders = known.filter(
        (item) => item.provider === 'PAYOS' && /^\d{1,16}$/.test(item.providerReference ?? ''),
      );
      if (realOrders.length === 0) return { items: known, synchronizationError: null };
      const synchronized = await Promise.allSettled(
        realOrders.map((item) =>
          apiRequest(
            `${BILLING_API}/payment-intents/${encodeURIComponent(item.paymentIntentId)}/refresh`,
            {
              method: 'POST',
              authenticated: true,
              replayOnUnauthorized: false,
              signal,
              query: {
                iamScopeType: scopeType,
                iamScopeId: scopeType !== 'PLATFORM' ? scopeId : undefined,
              },
            },
          ),
        ),
      );
      const latest = await read();
      if (!signal.aborted) onSync.current?.();
      const rejected = synchronized.find((item) => item.status === 'rejected');
      return {
        items: latest,
        synchronizationError:
          rejected?.status === 'rejected' ? normalizeError(rejected.reason) : null,
      };
    },
    [invoiceId, scopeType, scopeId],
  );
  const attempts = useAsyncResource(loader);
  usePaymentAutoRefresh(attempts.reload, { busy: attempts.status === 'loading' });
  const items = attempts.data?.items;
  return (
    <Panel
      title="Các lần thanh toán"
      actions={
        scopeType !== 'TENANT' ? (
          <ReloadButton
            variant="ghost"
            disabled={attempts.status === 'loading'}
            onClick={attempts.reload}
            refreshing={attempts.status === 'loading'}
          >
            Tải lại giao dịch
          </ReloadButton>
        ) : null
      }
    >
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
                <span className="font-bold text-fg">{formatMoney(attempt.amount)}</span>
                <StatusBadge
                  {...(attempt.providerStatus
                    ? payOsStatus(attempt.providerStatus)
                    : paymentIntentStatus(attempt.status))}
                />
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
