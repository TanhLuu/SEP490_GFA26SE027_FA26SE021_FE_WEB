import { ReloadButton } from '@/shared/ui/ReloadButton';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { Link, useParams, useSearchParams } from 'react-router';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { BILLING_API } from '@/features/payment/model/paymentExperience';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useResource } from '@/shared/hooks/useResource';
import { isReference, rows, text, type Row } from '@/shared/types/records';
import {
  Alert,
  DataTable,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Pagination,
  Panel,
  buttonClassName,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  associationReportHref,
  revenuePage,
  revenuePeriod,
} from '../model/associationRevenueNavigation';

const PAGE_SIZE = 20;
export function AssociationInvoicesPage() {
  const { tenantId = '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const { fromDate, toDate, valid } = revenuePeriod(search);
  const reportPage = revenuePage(search.get('reportPage'));
  const page = revenuePage(search.get('invoicePage'));
  const validTenant = isReference(tenantId);
  const backTo = associationReportHref(fromDate, toDate, reportPage);
  const invoices = useResource<Row>(valid && validTenant ? `${BILLING_API}/invoices` : null, {
    iamScopeType: 'PLATFORM',
    tenantId,
    payerType: 'COMPANY',
    status: 'PAID',
    paidFromDate: fromDate,
    paidToDate: toDate,
    page,
    pageSize: PAGE_SIZE,
  });
  usePaymentAutoRefresh(invoices.reload, { enabled: valid && validTenant, busy: invoices.loading });
  const columns: Column<Row>[] = [
    {
      header: 'Hóa đơn',
      cell: (r) => (
        <Link
          className="break-all font-medium text-primary hover:underline"
          to={`/admin/finance/invoices/${text(r, 'invoiceId')}?${new URLSearchParams({ fromDate, toDate, reportPage: String(reportPage), invoicePage: String(page) })}`}
        >
          {text(r, 'invoiceNumber')}
        </Link>
      ),
    },
    {
      header: 'Doanh nghiệp trả tiền',
      cell: (r) => <EntityName kind="company" id={text(r, 'payerId')} />,
    },
    {
      header: 'Khoản thu',
      cell: (r) => (r.sourceType === 'EVENT_FEE' ? 'Phí sự kiện' : 'Phí hội viên'),
    },
    { header: 'Đã thu', align: 'right', cell: (r) => `${formatMoney(Number(r.paidAmount))} đ` },
    {
      header: 'Thanh toán lúc',
      cell: (r) => formatDateTime(text(r, 'paidAt')) ?? 'Chưa có dữ liệu',
    },
  ];
  return (
    <ManagementWorkspace
      category="Khoản thu của hiệp hội"
      icon="payments"
      back={
        <>
          <Link to={backTo} className={buttonClassName('outline')}>
            ← Quay lại báo cáo hiệp hội
          </Link>
        </>
      }
      header={
        <>
          <PageHeader
            title="Hóa đơn đã thanh toán"
            description="Các khoản doanh nghiệp đã thanh toán cho hiệp hội trong kỳ đã chọn."
            breadcrumbs={[
              { label: 'Khoản thu hiệp hội', to: backTo },
              { label: 'Hóa đơn đã thanh toán' },
            ]}
            actions={
              <ReloadButton
                variant="outline"
                disabled={invoices.loading}
                onClick={invoices.reload}
                refreshing={invoices.loading}
              >
                Tải lại hóa đơn
              </ReloadButton>
            }
          />
        </>
      }
      aside={
        <>
          <Panel title="Thông tin khoản thu">
            {validTenant ? (
              <p className="text-title font-semibold">
                <EntityName kind="tenant" id={tenantId} />
              </p>
            ) : null}
            <p className="text-body text-fg-secondary">
              Kỳ thanh toán: {fromDate} – {toDate} (giờ Việt Nam)
            </p>
            {invoices.data ? <p>{Number(invoices.data.total)} hóa đơn đã thanh toán.</p> : null}
          </Panel>
        </>
      }
    >
      {!validTenant || !valid ? (
        <Alert tone="warning">
          Đường dẫn hiệp hội hoặc khoảng ngày không hợp lệ. Quay lại báo cáo để chọn lại.
        </Alert>
      ) : invoices.error ? (
        <ErrorBlock error={invoices.error} onRetry={invoices.reload} />
      ) : !invoices.data ? (
        <LoadingBlock />
      ) : (
        <Panel title="Danh sách hóa đơn">
          {rows(invoices.data.items).length ? (
            <DataTable
              caption="Hóa đơn khoản thu hiệp hội"
              columns={columns}
              rows={rows(invoices.data.items)}
              rowKey={(r) => text(r, 'invoiceId')}
            />
          ) : (
            <EmptyBlock title="Chưa có hóa đơn đã thanh toán trong kỳ" />
          )}
          <Pagination
            page={page}
            totalPages={Math.ceil(Number(invoices.data.total) / PAGE_SIZE)}
            totalCount={Number(invoices.data.total)}
            disabled={invoices.loading}
            onPageChange={(next) => {
              const params = new URLSearchParams(search);
              params.set('invoicePage', String(next));
              setSearch(params);
            }}
          />
        </Panel>
      )}
    </ManagementWorkspace>
  );
}
