import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, LoadingBlock, StatusBadge } from '@/shared/ui';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { payoutAccountApi } from '../api/paymentApi';
import { REVIEW_STATUS, type PayoutAccount } from '../model/payoutContracts';
import { bankLabel } from '../model/vietnamBanks';
import { PayoutReviewDialog } from './PayoutReviewDialog';

/** Super Admin, association detail: the account receiving money, the request waiting for review, and earlier ones. */
export function TenantPayoutPanel({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => payoutAccountApi.payoutRequests<PayoutAccount[]>({ tenantId }, signal),
    [tenantId],
  );
  const accounts = useAsyncResource(loader);
  const [open, setOpen] = useState<PayoutAccount | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = accounts.data ?? [];
  const receiving = rows.find((row) => row.status === 'ACTIVE') ?? rows.find((row) => row.lockedAt);
  const pending = rows.find((row) => row.reviewStatus === 'PENDING');
  const earlier = rows.filter(
    (row) => row !== receiving && row !== pending && row.reviewStatus !== 'WITHDRAWN',
  );

  return (
    <ScrollPanel title="Tài khoản nhận tiền" className="shrink-0">
      {!accounts.data ? (
        accounts.status === 'error' ? (
          <p className="text-sm text-fg-secondary">Chưa tải được tài khoản nhận tiền.</p>
        ) : (
          <LoadingBlock rows={2} />
        )
      ) : (
        <div className="flex flex-col gap-3">
          {notice ? <Alert tone="success">{notice}</Alert> : null}
          {receiving ? (
            <button
              type="button"
              onClick={() => setOpen(receiving)}
              className="flex flex-col items-start gap-0.5 rounded-[10px] text-left hover:bg-subtle"
            >
              {receiving.lockedAt ? (
                <span className="text-xs text-danger">● Đang bị khóa — bấm để mở khóa</span>
              ) : (
                <span className="text-xs text-success">
                  ● Đang nhận tiền — bấm để xem hoặc khóa
                </span>
              )}
              <span className="text-sm font-semibold text-fg">
                {receiving.accountNumber
                  ? `${bankLabel(receiving.bankBin, receiving.bankName)} · ${receiving.accountNumber}`
                  : `Client ID ${receiving.merchantId}`}
              </span>
              <span className="text-xs text-fg-secondary">
                {receiving.accountHolder ?? 'Chưa khai báo ngân hàng'}
              </span>
            </button>
          ) : (
            <p className="text-sm text-fg-secondary">
              Hiệp hội chưa có tài khoản nhận tiền đang hoạt động.
            </p>
          )}
          {pending ? (
            <div className="flex flex-col gap-2 rounded-[10px] border border-warning/40 bg-warning/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge {...REVIEW_STATUS.PENDING} pulse />
                <span className="text-xs text-fg-secondary tabular-nums">
                  {formatDateTime(pending.submittedAt)}
                </span>
              </div>
              <p className="text-sm font-medium text-fg">
                {bankLabel(pending.bankBin, pending.bankName)} · {pending.accountNumber}
              </p>
              <Button variant="primary" onClick={() => setOpen(pending)}>
                Xem và duyệt
              </Button>
            </div>
          ) : null}
          {earlier.length ? (
            <details className="text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-fg-secondary">
                Yêu cầu trước ({earlier.length})
              </summary>
              <ul className="mt-2 flex flex-col gap-1">
                {earlier.map((row) => (
                  <li key={row.payoutAccountId}>
                    <button
                      type="button"
                      onClick={() => setOpen(row)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-subtle"
                    >
                      <span className="truncate">
                        {row.accountNumber
                          ? `${bankLabel(row.bankBin, row.bankName)} · ${row.accountNumber}`
                          : row.merchantId}
                      </span>
                      <span className="shrink-0 text-xs text-fg-secondary">
                        {REVIEW_STATUS[row.reviewStatus ?? 'APPROVED'].label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      )}
      {open ? (
        <PayoutReviewDialog
          request={open}
          onClose={() => setOpen(null)}
          onReviewed={(message) => {
            setOpen(null);
            setNotice(message);
            accounts.reload();
          }}
        />
      ) : null}
    </ScrollPanel>
  );
}
