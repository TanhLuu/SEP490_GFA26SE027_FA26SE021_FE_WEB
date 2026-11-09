import { Link, useParams, useSearchParams } from 'react-router';
import { InvoiceDetailSections, ReceiverInvoiceCancellation, financeApi } from '@/features/payment';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useResource } from '@/shared/hooks/useResource';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/shared/ui';
import { type FinanceInvoiceDetail } from '../model/financeContracts';
import {
  associationInvoicesHref,
  revenuePage,
  revenuePeriod,
} from '../model/associationRevenueNavigation';

export function FinanceInvoiceDetailPage() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const record = useResource<FinanceInvoiceDetail>(
    (signal) => financeApi.invoice<FinanceInvoiceDetail>(id, { iamScopeType: 'PLATFORM' }, signal),
    [id],
  );
  const data = record.data;
  const invoice = data?.invoice.invoice;
  const period = revenuePeriod(search);
  const back =
    search.has('reportPage') && period.valid && invoice
      ? associationInvoicesHref(
          invoice.tenantId,
          period.fromDate,
          period.toDate,
          revenuePage(search.get('reportPage')),
          revenuePage(search.get('invoicePage')),
        )
      : `/admin/finance/invoices${search.size ? '?' + search.toString() : ''}`;
  return (
    <ManagementWorkspace
      className="sa-finance-invoice-detail"
      category="Hồ sơ thanh toán"
      icon="payments"
      back={
        <Link className="font-medium text-primary" to={back}>
          ← Quay lại danh sách hóa đơn
        </Link>
      }
      header={<PageHeader title="Chi tiết hóa đơn" />}
    >
      {record.error ? (
        <ErrorBlock error={record.error} onRetry={record.reload} />
      ) : !data || !invoice ? (
        <LoadingBlock label="Đang tải hồ sơ thanh toán..." />
      ) : (
        <div className="sa-invoice-sections space-y-5">
          <InvoiceDetailSections
            invoice={{ ...invoice }}
            history={data.invoice.history}
            scopeType="PLATFORM"
            onSynchronized={record.reload}
          >
            {data.canCancel ? (
              <div className="border-t border-border pt-4">
                <ReceiverInvoiceCancellation
                  invoiceId={id}
                  tenantId={invoice.tenantId}
                  version={invoice.version}
                  onCancelled={record.reload}
                  disabled={!record.writable}
                />
              </div>
            ) : null}
          </InvoiceDetailSections>
        </div>
      )}
    </ManagementWorkspace>
  );
}
