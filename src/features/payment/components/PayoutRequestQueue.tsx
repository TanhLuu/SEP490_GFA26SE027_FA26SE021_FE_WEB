import { TableRow } from '@/shared/ui/TableRow';
import { useCallback, useState } from 'react';
import { EntityName } from '@/features/directory';
import { paymentConfigurationError } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, EmptyBlock, ErrorBlock, Icon, LoadingBlock, StatusBadge } from '@/shared/ui';
import {
  FilterTabs,
  LIST_SCROLL,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
} from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { normalizeError } from '@/core/errors';
import { payoutAccountApi } from '../api/paymentApi';
import {
  REVIEW_STATUS,
  type PayoutAccount,
  type PayoutReviewStatus,
} from '../model/payoutContracts';
import { bankLabel } from '../model/vietnamBanks';
import { PayoutReviewDialog } from './PayoutReviewDialog';

const VIEWS = [
  ['PENDING', 'Chờ duyệt'],
  ['APPROVED', 'Đã duyệt'],
  ['REJECTED', 'Từ chối'],
  ['', 'Tất cả'],
] as const;

/** Super Admin queue of association receiving accounts; a row opens the review dialog. */
export function PayoutRequestQueue() {
  const [status, setStatus] = useState<PayoutReviewStatus | ''>('PENDING');
  const [open, setOpen] = useState<PayoutAccount | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) =>
      payoutAccountApi.payoutRequests<PayoutAccount[]>(status ? { status } : {}, signal),
    [status],
  );
  const requests = useAsyncResource(loader);
  const rows = requests.data ?? [];

  return (
    <ListPanel label="Tài khoản nhận tiền của hiệp hội">
      <ListToolbar>
        <FilterTabs
          label="Trạng thái duyệt"
          value={status}
          options={VIEWS}
          onChange={(value) => setStatus(value as PayoutReviewStatus | '')}
        />
        <p className="ml-auto text-xs text-fg-muted">
          Hiệp hội chỉ nhận tiền vào tài khoản đã được duyệt.
        </p>
      </ListToolbar>
      {notice ? (
        <div className="px-4 pt-3">
          <Alert tone="success">{notice}</Alert>
        </div>
      ) : null}
      <div className={LIST_SCROLL}>
        {requests.status === 'error' && !requests.data ? (
          <ErrorBlock
            error={requests.error}
            message={paymentConfigurationError(normalizeError(requests.error))}
            onRetry={requests.reload}
          />
        ) : !requests.data ? (
          <LoadingBlock rows={4} />
        ) : rows.length === 0 ? (
          <EmptyBlock
            icon="payments"
            title={status === 'PENDING' ? 'Không có yêu cầu nào chờ duyệt' : 'Chưa có yêu cầu'}
            description="Yêu cầu xuất hiện khi hiệp hội thiết lập hoặc đổi tài khoản nhận tiền."
          />
        ) : (
          <table className="stack-table w-full min-w-[56rem] border-separate border-spacing-0">
            <thead>
              <tr>
                <th className={LIST_TH}>Hiệp hội</th>
                <th className={LIST_TH}>Ngân hàng · Số tài khoản</th>
                <th className={LIST_TH}>Chủ tài khoản (PayOS)</th>
                <th className={LIST_TH}>Gửi lúc</th>
                <th className={LIST_TH}>Trạng thái</th>
                <th className={LIST_TH}>
                  <span className="sr-only">Mở</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const review = REVIEW_STATUS[row.reviewStatus ?? 'APPROVED'];
                return (
                  <TableRow key={row.payoutAccountId} onOpen={() => setOpen(row)}>
                    <td data-label="Hiệp hội" className={`${LIST_TD} font-medium`}>
                      <button
                        type="button"
                        className="text-left font-semibold hover:text-primary"
                        onClick={() => setOpen(row)}
                      >
                        <EntityName kind="tenant" id={row.tenantId ?? ''} />
                      </button>
                    </td>
                    <td data-label="Ngân hàng · Số tài khoản" className={LIST_TD}>
                      {row.accountNumber ? (
                        <>
                          {bankLabel(row.bankBin, row.bankName)} ·{' '}
                          <span className="font-mono tabular-nums">{row.accountNumber}</span>
                        </>
                      ) : (
                        <span className="text-fg-muted">Client ID {row.merchantId}</span>
                      )}
                    </td>
                    <td data-label="Chủ tài khoản (PayOS)" className={LIST_TD}>
                      {row.providerAccountName ?? row.accountHolder ?? '—'}
                      {row.holderMatches === false ? (
                        <span className="ml-1.5 text-xs font-semibold text-warning">
                          khác tên khai báo
                        </span>
                      ) : null}
                    </td>
                    <td data-label="Gửi lúc" className={`${LIST_TD} tabular-nums`}>
                      {formatDateTime(row.submittedAt ?? row.createdAt)}
                    </td>
                    <td data-label="Trạng thái" className={LIST_TD}>
                      <div className="flex items-center gap-2">
                        <StatusBadge label={review.label} tone={review.tone} />
                        {row.lockedAt ? (
                          <span className="text-xs text-danger">đang bị khóa</span>
                        ) : row.status === 'ACTIVE' ? (
                          <span className="text-xs text-success">đang nhận tiền</span>
                        ) : null}
                      </div>
                    </td>
                    <td data-label="Mở" className={`${LIST_TD} w-10 text-fg-muted`}>
                      <Icon name="chevronRight" className="h-4 w-4" />
                    </td>
                  </TableRow>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {open ? (
        <PayoutReviewDialog
          request={open}
          onClose={() => setOpen(null)}
          onReviewed={(message) => {
            setOpen(null);
            setNotice(message);
            requests.reload();
          }}
        />
      ) : null}
    </ListPanel>
  );
}
