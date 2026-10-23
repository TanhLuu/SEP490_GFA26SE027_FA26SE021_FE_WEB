import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { Alert, Button, DataTable, PageHeader, Panel, StatusBadge, type Column } from '@/shared/ui';
import { PageControls, ResourceFeedback } from '@/shared/ui/RecordView';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { invoiceStatus, paymentIntentStatus } from '@/features/platform/model/billingLabels';
import { BILLING_API } from '../model/paymentExperience';

interface PayOsEvidence {
  createdAt: string;
  status: string;
  providerStatus: string | null;
  providerAmountPaid: number | null;
  providerSyncedAt: string | null;
}
interface ReconciliationRow {
  invoiceId: string;
  invoiceNumber: string;
  tenantId: string;
  sourceType: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  allocatedAmount: number;
  knownProviderAmountPaid: number;
  providerSnapshotComplete: boolean;
  payOsAttempts: PayOsEvidence[];
  differences: string[];
  assessment: 'MATCHED' | 'DISCREPANCY' | 'NOT_CHECKED';
}
const differenceLabels: Record<string, string> = {
  LEDGER_AMOUNT_MISMATCH: 'Số tiền hóa đơn khác số tiền đã phân bổ.',
  PROVIDER_AMOUNT_MISMATCH: 'Số tiền PayOS khác số tiền đã phân bổ.',
  INVOICE_STATUS_MISMATCH: 'Trạng thái hóa đơn chưa khớp số tiền đã trả.',
  PAYMENT_ON_VOID_INVOICE: 'PayOS ghi nhận thanh toán cho hóa đơn đã hủy.',
};
const money = (value: number) => `${formatMoney(value)} ₫`;
const field =
  'min-h-10 rounded-lg border border-border bg-surface px-3 py-2 text-fg focus-visible:outline-primary';
export function AssociationReconciliationPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [page, setPage] = useState(1);
  const [dates, setDates] = useState({ from: '', to: '' });
  const [query, setQuery] = useState<{ from?: string; to?: string }>({});
  const [error, setError] = useState('');
  const resource = useResource<{ items: ReconciliationRow[]; total: number }>(
    tenantId ? `${BILLING_API}/reconciliation` : null,
    { tenantId, ...query, page, pageSize: 20 },
  );
  function apply(event: FormEvent) {
    event.preventDefault();
    const to = dates.to ? new Date(`${dates.to}T00:00:00+07:00`) : new Date();
    if (dates.to) to.setDate(to.getDate() + 1);
    const from = dates.from
      ? new Date(`${dates.from}T00:00:00+07:00`)
      : new Date(to.getTime() - 30 * 86400000);
    const range = to.getTime() - from.getTime();
    if (!Number.isFinite(range) || range <= 0 || range > 366 * 86400000) {
      setError('Chọn khoảng ngày hợp lệ, tối đa 366 ngày.');
      return;
    }
    setError('');
    setPage(1);
    setQuery({ from: from.toISOString(), to: to.toISOString() });
  }
  const columns: Column<ReconciliationRow>[] = [
    {
      header: 'Hóa đơn',
      cell: (row) => (
        <div className="space-y-2">
          <Link
            className="font-medium text-primary"
            to={`/association/billing/invoices/${encodeURIComponent(row.invoiceId)}`}
          >
            {row.invoiceNumber}
          </Link>
          <p>{row.sourceType === 'MEMBERSHIP_FEE' ? 'Phí gói hội viên' : 'Phí sự kiện'}</p>
          <StatusBadge {...invoiceStatus(row.status)} />
          <p>Tổng: {money(row.totalAmount)}</p>
          <p>Đã trả: {money(row.paidAmount)}</p>
          <p>Đã phân bổ: {money(row.allocatedAmount)}</p>
        </div>
      ),
    },
    {
      header: 'Giao dịch PayOS',
      cell: (row) => (
        <div className="space-y-2">
          {row.payOsAttempts.length === 0 ? (
            <p>Chưa có giao dịch PayOS.</p>
          ) : (
            row.payOsAttempts.map((attempt, index) => (
              <div key={`${attempt.createdAt}:${index}`} className="border-b border-border pb-2">
                <p>
                  Lượt {index + 1} · {formatDateTime(attempt.createdAt)}
                </p>
                <p>{paymentIntentStatus(attempt.status).label}</p>
                <p>
                  PayOS ghi nhận:{' '}
                  {attempt.providerAmountPaid === null || attempt.providerSyncedAt === null
                    ? 'Chưa có dữ liệu'
                    : money(attempt.providerAmountPaid)}
                </p>
                <p className="text-caption text-fg-muted">
                  {attempt.providerSyncedAt
                    ? `Đồng bộ: ${formatDateTime(attempt.providerSyncedAt)}`
                    : 'Chưa đồng bộ'}
                </p>
              </div>
            ))
          )}
        </div>
      ),
    },
    {
      header: 'Kiểm tra',
      cell: (row) => (
        <div className="space-y-2">
          <StatusBadge
            tone={
              row.assessment === 'DISCREPANCY'
                ? 'danger'
                : row.assessment === 'MATCHED'
                  ? 'success'
                  : 'neutral'
            }
            label={
              row.assessment === 'DISCREPANCY'
                ? 'Có chênh lệch'
                : row.assessment === 'MATCHED'
                  ? 'Dữ liệu khớp'
                  : 'Chưa đủ dữ liệu'
            }
          />
          {row.differences.map((code) => (
            <p key={code}>{differenceLabels[code] ?? 'Cần kiểm tra dữ liệu thanh toán.'}</p>
          ))}
          {!row.providerSnapshotComplete && row.payOsAttempts.length > 0 ? (
            <p>Chưa kiểm tra đủ các lượt thanh toán.</p>
          ) : null}
          <Button
            variant="outline"
            disabled={!resource.writable || row.payOsAttempts.length === 0}
            onClick={() =>
              void resource.mutate(
                `${BILLING_API}/reconciliation/${encodeURIComponent(row.invoiceId)}/synchronize`,
                undefined,
                'POST',
                { tenantId },
              )
            }
          >
            Đồng bộ lại
          </Button>
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Đối soát PayOS"
        description="So sánh giao dịch PayOS với hóa đơn thu của hiệp hội. Đồng bộ lại để lấy dữ liệu mới nhất; dữ liệu khớp không đồng nghĩa hóa đơn đã được thanh toán."
      />
      <Link className="text-primary" to="/association/billing">
        Về hóa đơn & thanh toán
      </Link>
      <Panel>
        <form className="flex flex-wrap items-end gap-4" onSubmit={apply}>
          <label className="flex flex-col gap-1">
            Từ ngày
            <input
              className={field}
              type="date"
              value={dates.from}
              onChange={(e) => setDates({ ...dates, from: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            Đến hết ngày
            <input
              className={field}
              type="date"
              value={dates.to}
              onChange={(e) => setDates({ ...dates, to: e.target.value })}
            />
          </label>
          <Button type="submit" disabled={resource.loading || resource.busy}>
            Xem giao dịch
          </Button>
          <p className="text-caption text-fg-muted">Mặc định 30 ngày gần nhất.</p>
        </form>
      </Panel>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <ResourceFeedback {...resource} />
      {resource.data ? (
        <Panel>
          <DataTable
            caption="Hóa đơn và giao dịch PayOS của hiệp hội"
            columns={columns}
            rows={resource.data.items}
            rowKey={(row) => row.invoiceId}
          />
          {resource.data.items.length === 0 ? (
            <p className="p-4">Chưa có hóa đơn trong khoảng ngày đã chọn.</p>
          ) : null}
          <PageControls
            page={page}
            total={resource.data.total}
            onPage={setPage}
            disabled={resource.loading || resource.busy}
          />
        </Panel>
      ) : null}
    </div>
  );
}
