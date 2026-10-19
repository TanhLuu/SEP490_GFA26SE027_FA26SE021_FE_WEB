import { ManagementWorkspace, ManagementSection } from '@/shared/ui/ManagementWorkspace';
import { InvoicePromotionSummary } from '@/features/payment/components/InvoicePromotionSummary';
import { ReceiverInvoiceCancellation } from '@/features/payment/components/ReceiverInvoiceCancellation';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  associationInvoicesHref,
  revenuePage,
  revenuePeriod,
} from '../model/associationRevenueNavigation';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { invoiceStatus } from '@/features/platform/model/billingLabels';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, type Row } from '@/shared/types/records';
import {
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { BILLING_API } from '@/features/payment/model/paymentExperience';
import { InvoicePaymentAttempts } from '@/features/payment/components/InvoicePaymentAttempts';
import { FinancialRecordDetails } from '@/features/payment/components/FinancialRecords';

export function FinanceInvoiceDetailPage() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const period = revenuePeriod(search);
  const selector = { iamScopeType: 'PLATFORM' };
  const base = `${BILLING_API}/invoices/${id}`;

  const invoice = useResource<Row>(base, selector);
  const [transactionPage, setTransactionPage] = useState(1);

  const transactions = useResource<Row>(`${base}/transactions`, {
    ...selector,
    pageNumber: transactionPage,
    pageSize: 20,
  });

  const receipts = useResource<Row[]>(`${base}/receipts`, selector);
  const reloadPayment = () => {
    invoice.reload();
    transactions.reload();
    receipts.reload();
  };
  usePaymentAutoRefresh(reloadPayment, { busy: invoice.loading || invoice.busy });

  const i = invoice.data ? row(invoice.data.invoice) : undefined;
  const lineItems = invoice.data ? rows(invoice.data.lines) : [];

  const associationIncome = i?.sourceType !== undefined && i.sourceType !== 'PLATFORM_SUBSCRIPTION';
  const sourceName =
    i?.sourceType === 'EVENT_FEE'
      ? 'Phí sự kiện'
      : associationIncome
        ? 'Phí gói hội viên'
        : 'Gói nền tảng';
  const totalAmount = Number(i?.totalAmount || 0);
  const paidAmount = Number(i?.paidAmount || 0);
  const remainingAmount =
    text(i ?? {}, 'status') === 'ISSUED' ? Math.max(0, totalAmount - paidAmount) : 0;

  return (
    <ManagementWorkspace
      category="Đối chiếu hóa đơn"
      icon="payments"
      back={
        <>
          <div>
            <Link
              to={
                associationIncome
                  ? search.has('fromDate') && search.has('toDate') && period.valid
                    ? associationInvoicesHref(
                        text(i ?? {}, 'tenantId'),
                        period.fromDate,
                        period.toDate,
                        revenuePage(search.get('reportPage')),
                        revenuePage(search.get('invoicePage')),
                      )
                    : '/admin/finance/invoices?tab=associations'
                  : '/admin/finance/invoices'
              }
              className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-secondary hover:text-primary transition-colors"
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>Quay lại danh sách hóa đơn</span>
            </Link>
          </div>
        </>
      }
      header={
        <>
          <p className="text-body text-fg-secondary">Thông tin hóa đơn, giao dịch và chứng từ</p>
        </>
      }
    >
      {invoice.error ? (
        <ErrorBlock error={invoice.error} onRetry={invoice.reload} />
      ) : invoice.loading && !invoice.data ? (
        <LoadingBlock label="Đang tải thông tin hóa đơn..." />
      ) : !i ? (
        <EmptyBlock
          icon="payments"
          title="Không tìm thấy hóa đơn"
          description="Hóa đơn này không tồn tại trong hệ thống."
        />
      ) : (
        <div className="management-content">
          <div className="rounded-xl border border-border bg-surface p-6 shadow-xs space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border">
              <div>
                <h1 className="text-xl font-bold text-fg">Hóa đơn #{text(i, 'invoiceNumber')}</h1>
                <p className="text-xs text-fg-muted mt-0.5">
                  Ngày tạo: {formatDateTime(text(i, 'createdAt') || text(i, 'issuedAt')) || '—'}
                </p>
              </div>
              <div>
                <StatusBadge {...invoiceStatus(text(i, 'status'))} />
              </div>
            </div>

            {/* Quick Facts */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-fg-muted block">
                  {associationIncome ? 'Doanh nghiệp chi trả:' : 'Hiệp hội chi trả:'}
                </span>
                <span className="font-semibold text-fg">
                  <EntityName
                    kind={associationIncome ? 'company' : 'tenant'}
                    id={text(i, 'payerId')}
                  />
                </span>
              </div>
              <div>
                <span className="text-xs text-fg-muted block">Loại khoản thu:</span>
                <span className="font-semibold text-fg">{sourceName}</span>
              </div>
            </div>

            {associationIncome ? (
              <Panel title="Hiệp hội nhận tiền">
                <EntityName kind="tenant" id={text(i, 'tenantId')} />
              </Panel>
            ) : null}
            {!associationIncome &&
            ['DRAFT', 'ISSUED'].includes(text(i, 'status')) &&
            Number(i.paidAmount) === 0 ? (
              <ReceiverInvoiceCancellation
                invoiceId={id}
                tenantId={text(i, 'tenantId')}
                version={Number(i.version)}
                onCancelled={reloadPayment}
                disabled={!invoice.writable}
              />
            ) : null}
            {text(i, 'paidAt') ? (
              <p className="text-body text-fg-secondary">
                Thanh toán lúc {formatDateTime(text(i, 'paidAt'))}
              </p>
            ) : null}
            <InvoicePromotionSummary invoice={i} />
            {/* Financial summary banner */}
            <div className="rounded-lg bg-subtle p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs text-fg-muted block">Tổng tiền:</span>
                <span className="text-xl font-bold text-fg">{formatMoney(totalAmount)}</span>
              </div>
              <div>
                <span className="text-xs text-fg-muted block">Đã thanh toán:</span>
                <span className="text-base font-bold text-emerald-600">
                  {formatMoney(paidAmount)}
                </span>
              </div>
              {remainingAmount > 0 && (
                <div>
                  <span className="text-xs text-fg-muted block">Còn lại:</span>
                  <span className="text-base font-bold text-amber-600">
                    {formatMoney(remainingAmount)}
                  </span>
                </div>
              )}
            </div>

            {/* Line items table */}
            <div className="pt-2">
              <h2 className="text-sm font-semibold text-fg mb-3">Nội dung thanh toán</h2>
              {lineItems.length === 0 ? (
                <p className="text-xs text-fg-muted">Không có chi tiết dòng hóa đơn.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-fg-muted">
                      <tr>
                        <th className="py-2">Nội dung</th>
                        <th className="py-2 text-right">SL</th>
                        <th className="py-2 text-right">Đơn giá</th>
                        <th className="py-2 text-right">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {lineItems.map((line, idx) => (
                        <tr key={text(line, 'invoiceLineId') || idx}>
                          <td className="py-2.5 font-medium text-fg">
                            {text(line, 'descriptionSnapshot') || 'Gói dịch vụ nền tảng'}
                          </td>
                          <td className="py-2.5 text-right text-fg-secondary">
                            {Number(line.quantity) || 1}
                          </td>
                          <td className="py-2.5 text-right text-fg-secondary">
                            {formatMoney(Number(line.unitPrice))}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-fg">
                            {formatMoney(Number(line.amount))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          <div className="management-editor-columns">
            <ManagementSection title="Theo dõi thanh toán">
              <InvoicePaymentAttempts
                onSynchronized={reloadPayment}
                invoiceId={id}
                scopeType="PLATFORM"
              />
            </ManagementSection>
            <ManagementSection title="Giao dịch & chứng từ">
              {transactions.data && rows(transactions.data.items).length > 0 && (
                <Panel title="Giao dịch thanh toán">
                  <div className="space-y-3">
                    {rows(transactions.data.items).map((t) => (
                      <div
                        key={text(t, 'paymentTransactionId')}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-border bg-subtle/30 text-sm"
                      >
                        <div>
                          <span className="font-mono text-xs font-semibold text-fg block">
                            {text(t, 'paymentTransactionId')}
                          </span>
                          <span className="text-xs text-fg-muted">
                            {formatDateTime(text(t, 'verifiedAt') || text(t, 'createdAt')) || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-emerald-600">
                            {formatMoney(Number(t.amount))}
                          </span>
                          <StatusBadge
                            label={
                              text(t, 'status') === 'SUCCEEDED' ? 'Thành công' : text(t, 'status')
                            }
                            tone={text(t, 'status') === 'SUCCEEDED' ? 'success' : 'neutral'}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  {transactions.data && Number(transactions.data.total) > 20 && (
                    <div className="pt-3">
                      <Pagination
                        page={transactionPage}
                        totalPages={Math.ceil(Number(transactions.data.total) / 20)}
                        totalCount={Number(transactions.data.total)}
                        onPageChange={setTransactionPage}
                      />
                    </div>
                  )}
                </Panel>
              )}
              {receipts.data && receipts.data.length > 0 && (
                <Panel title="Biên nhận">
                  <div className="space-y-2">
                    {receipts.data.map((r) => (
                      <div
                        key={text(r, 'receiptId')}
                        className="p-3 rounded-lg border border-border bg-subtle/30 flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-semibold text-fg">
                            Biên nhận #{text(r, 'receiptNumber')}
                          </span>
                          <span className="text-xs text-fg-muted block">
                            {formatDateTime(text(r, 'issuedAt')) || '—'}
                          </span>
                        </div>
                        <FinancialRecordDetails
                          kind="receipts"
                          id={text(r, 'receiptId')}
                          scope={selector}
                        />
                      </div>
                    ))}
                  </div>
                </Panel>
              )}
            </ManagementSection>
          </div>
        </div>
      )}
    </ManagementWorkspace>
  );
}
