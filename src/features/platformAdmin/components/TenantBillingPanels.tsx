import { InvoicePaymentAttempts } from '@/features/payment';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  Pagination,
  Panel,
  StatusBadge,
} from '@/shared/ui';

import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import {
  billingApi,
  platformApi,
  invoiceStatus,
  billingPeriodLabel,
  subscriptionStatus,
  platformErrorMessage,
} from '@/features/platform';

import type { BillingInvoice, Subscription } from '@/features/platform';

export function SubscriptionsPanel({ tenantId }: { tenantId: string }) {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminTenantSubscriptions(tenantId, { page, pageSize: 10 }, signal),
    [tenantId, page],
  );
  const subscriptions = useAsyncResource(loader);
  return (
    <Panel title="Các kỳ đăng ký gói" flush>
      {subscriptions.status === 'error' && !subscriptions.data ? (
        <ErrorBlock
          error={subscriptions.error}
          message={platformErrorMessage(subscriptions.error)}
          onRetry={subscriptions.reload}
        />
      ) : !subscriptions.data ? (
        <LoadingBlock rows={2} />
      ) : subscriptions.data.items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có kỳ đăng ký nào.</p>
      ) : (
        <>
          <DataTable<Subscription>
            caption="Các kỳ đăng ký"
            rows={subscriptions.data.items}
            rowKey={(row) => row.subscriptionId}
            columns={[
              {
                header: 'Kỳ đăng ký',
                cell: (row) => (
                  <div className="py-1">
                    <p className="font-semibold text-fg">
                      {formatDate(row.startsAt)} – {formatDate(row.endsAt)}
                    </p>
                    <p className="text-xs text-fg-secondary mt-0.5">
                      Phiên bản v{row.planVersion.versionNo} ·{' '}
                      <span className="font-medium text-fg">
                        {formatMoney(row.planVersion.priceAmount)}
                      </span>{' '}
                      / {billingPeriodLabel(row.planVersion.billingPeriod).toLowerCase()}
                    </p>
                  </div>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (row) => (
                  <div className="flex flex-col gap-1">
                    <StatusBadge
                      {...subscriptionStatus(row.status, row.paymentVerified, row.operation)}
                    />
                  </div>
                ),
              },
              {
                header: 'Thanh toán',
                hideOnMobile: true,
                cell: (row) => (
                  <span
                    className={
                      row.paymentVerified
                        ? 'text-xs font-semibold text-emerald-600'
                        : 'text-xs text-fg-muted'
                    }
                  >
                    {row.paymentVerified ? '✓ Đã xác nhận' : 'Chưa xác nhận'}
                  </span>
                ),
              },
            ]}
          />
          {subscriptions.data.totalPages > 1 ? (
            <div className="border-t border-border px-4 py-3">
              <Pagination
                page={subscriptions.data.page}
                totalPages={subscriptions.data.totalPages}
                totalCount={subscriptions.data.totalCount}
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}

export function PlatformInvoicesPanel({ tenantId }: { tenantId: string }) {
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const loader = useCallback(
    (signal: AbortSignal) =>
      billingApi.subscriptionInvoices({ iamScopeType: 'PLATFORM' }, tenantId, undefined, signal),
    [tenantId],
  );
  const invoices = useAsyncResource(loader);
  return (
    <Panel
      title="Hóa đơn phí nền tảng"
      description="Dữ liệu chỉ đọc từ hệ thống thanh toán. Trạng thái đã thanh toán chỉ do hệ thống thanh toán xác nhận."
      flush
    >
      {invoices.status === 'error' && !invoices.data ? (
        <ErrorBlock
          error={invoices.error}
          message={platformErrorMessage(invoices.error, {
            unavailable: 'Hệ thống thanh toán tạm thời không khả dụng.',
          })}
          onRetry={invoices.reload}
        />
      ) : !invoices.data ? (
        <LoadingBlock rows={2} />
      ) : invoices.data.items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có hóa đơn phí nền tảng nào.</p>
      ) : (
        <>
          <DataTable<BillingInvoice>
            caption="Hóa đơn phí nền tảng"
            rows={invoices.data.items}
            rowKey={(row) => row.invoiceId}
            columns={[
              {
                header: 'Số hóa đơn',
                cell: (row) => (
                  <Link
                    className="font-semibold text-primary hover:underline"
                    to={`/admin/finance/invoices/${row.invoiceId}`}
                  >
                    {row.invoiceNumber}
                  </Link>
                ),
              },
              {
                header: 'Tổng tiền',
                align: 'right',
                cell: (row) => (
                  <span className="font-semibold text-fg">{formatMoney(row.totalAmount)}</span>
                ),
              },
              {
                header: 'Đã thu',
                align: 'right',
                hideOnMobile: true,
                cell: (row) => (
                  <span
                    className={
                      row.paidAmount > 0 ? 'text-emerald-600 font-medium' : 'text-fg-muted'
                    }
                  >
                    {formatMoney(row.paidAmount)}
                  </span>
                ),
              },
              {
                header: 'Hạn thanh toán',
                hideOnMobile: true,
                cell: (row) => (
                  <span className="text-sm text-fg-secondary">{formatDate(row.dueAt) ?? '—'}</span>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (row) => (
                  <div className="space-y-2">
                    <StatusBadge {...invoiceStatus(row.status)} />
                    <Button
                      variant="ghost"
                      aria-expanded={selectedInvoice === row.invoiceId}
                      onClick={() =>
                        setSelectedInvoice((current) =>
                          current === row.invoiceId ? null : row.invoiceId,
                        )
                      }
                    >
                      {selectedInvoice === row.invoiceId
                        ? 'Ẩn các lần thanh toán'
                        : 'Xem các lần thanh toán'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
          {selectedInvoice ? (
            <div className="mt-6">
              <InvoicePaymentAttempts
                key={selectedInvoice}
                invoiceId={selectedInvoice}
                scopeType="PLATFORM"
              />
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}
