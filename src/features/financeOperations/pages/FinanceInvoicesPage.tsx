import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { invoiceStatus, invoiceStatusOptions } from '@/features/platform/model/billingLabels';
import { useResource } from '@/shared/hooks/useResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  Button,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  SelectField,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { BILLING_API } from '@/features/payment/model/paymentExperience';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { AssociationRevenuePanel } from '../components/AssociationRevenuePanel';
import '../styles/adminFinanceInvoices.css';

const PAGE_SIZE = 20;
export function FinanceInvoicesPage() {
  const [search, setSearch] = useSearchParams();
  const association = search.get('tab') === 'associations';
  return (
    <div className="sa-finance-invoices">
      <ManagementWorkspace
        category=""
        icon="payments"
        header={
          <>
            <PageHeader
              title="Hóa đơn & thanh toán"
              description="Theo dõi khoản thu nền tảng và khoản thu của từng hiệp hội; mở hóa đơn để xem chi tiết."
            />
          </>
        }
        toolbar={
          <>
            <nav aria-label="Phạm vi khoản thu" className="flex flex-wrap gap-3">
              <Button
                variant={association ? 'outline' : 'primary'}
                aria-pressed={!association}
                onClick={() => setSearch({})}
              >
                Khoản thu nền tảng
              </Button>
              <Button
                variant={association ? 'primary' : 'outline'}
                aria-pressed={association}
                onClick={() => setSearch({ tab: 'associations' })}
              >
                Khoản thu hiệp hội
              </Button>
            </nav>
          </>
        }
        toolbarLabel="Phạm vi khoản thu"
      >
        {association ? <AssociationRevenuePanel /> : <PlatformInvoiceList />}
      </ManagementWorkspace>
    </div>
  );
}
function PlatformInvoiceList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const resource = useResource<Row>(`${BILLING_API}/invoices`, {
    iamScopeType: 'PLATFORM',
    sourceType: 'PLATFORM_SUBSCRIPTION',
    page,
    pageSize: PAGE_SIZE,
    status: status || null,
  });
  usePaymentAutoRefresh(resource.reload, { busy: resource.loading || resource.busy });
  const items = rows(resource.data?.items ?? []);
  const columns: Column<Row>[] = [
    {
      header: 'Hóa đơn',
      cell: (r) => (
        <Link
          className="font-semibold text-primary hover:underline"
          to={`/admin/finance/invoices/${text(r, 'invoiceId')}`}
        >
          {text(r, 'invoiceNumber')}
        </Link>
      ),
    },
    {
      header: 'Hiệp hội chi trả',
      cell: (r) => <EntityName kind="tenant" id={text(r, 'payerId')} />,
    },
    { header: 'Tổng tiền', align: 'right', cell: (r) => formatMoney(Number(r.totalAmount)) },
    { header: 'Trạng thái', cell: (r) => <StatusBadge {...invoiceStatus(text(r, 'status'))} /> },
    { header: 'Thanh toán lúc', cell: (r) => formatDateTime(text(r, 'paidAt')) ?? '—' },
    {
      header: 'Chi tiết',
      cell: (r) => (
        <Link
          className="text-primary hover:underline"
          to={`/admin/finance/invoices/${text(r, 'invoiceId')}`}
        >
          Xem
        </Link>
      ),
    },
  ];
  return (
    <Panel title="Khoản thu gói nền tảng">
      <p className="sa-finance-list-count" aria-live="polite">
        Trang {page} · Hiển thị {resource.data ? items.length : '—'} hóa đơn trên trang hiện tại.
        Tổng theo bộ lọc: {resource.data ? Number(resource.data.total ?? 0) : '—'}.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label="Trạng thái hóa đơn"
          value={status}
          options={[{ value: '', label: 'Tất cả trạng thái' }, ...invoiceStatusOptions]}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        />
        <Button variant="outline" onClick={resource.reload} disabled={resource.loading}>
          Tải lại
        </Button>
      </div>
      {resource.error ? (
        <ErrorBlock error={resource.error} onRetry={resource.reload} />
      ) : !resource.data ? (
        <LoadingBlock label="Đang tải hóa đơn..." />
      ) : items.length ? (
        <DataTable
          caption="Danh sách hóa đơn"
          columns={columns}
          rows={items}
          rowKey={(r) => text(r, 'invoiceId')}
        />
      ) : (
        <EmptyBlock title="Chưa có hóa đơn phù hợp" />
      )}
      <Pagination
        page={page}
        totalPages={Math.ceil(Number(resource.data?.total ?? 0) / PAGE_SIZE)}
        totalCount={Number(resource.data?.total ?? 0)}
        disabled={resource.loading}
        onPageChange={setPage}
      />
    </Panel>
  );
}
