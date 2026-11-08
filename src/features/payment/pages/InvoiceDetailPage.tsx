import { ReportSupportProblem } from '@/features/support';

import { InvoicePromotionSummary } from '../components/InvoicePromotionSummary';
import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { paymentLifecycleError, invoiceStatus } from '@/features/platform';

import { EntityName } from '@/features/directory';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { rows, row, text, version, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  DetailList,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
  Timeline,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ResourceFeedback, PageControls } from '@/shared/ui/RecordView';
import { FinancialRecordDetails } from '../components/FinancialRecords';
import { InvoicePaymentAttempts } from '../components/InvoicePaymentAttempts';
import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';
import { remainingAmount, sourceLabel, transactionStatus } from '../model/invoicePresentation';

export function InvoiceDetailPage({ payer = false }: { payer?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const invoice = useResource<Row>(
    (signal) => invoiceApi.detail(id, selector, signal),
    [id, tenantId],
  );
  const [page, setPage] = useState(1);
  const transactions = useResource<Row>(
    (signal) =>
      invoiceApi.transactions(id, { ...selector, pageNumber: page, pageSize: 20 }, signal),
    [id, tenantId, page],
  );
  const receipts = useResource<Row[]>(
    (signal) => invoiceApi.receipts(id, selector, signal),
    [id, tenantId],
  );
  const reloadPayment = () => {
    invoice.reload();
    transactions.reload();
    receipts.reload();
  };
  usePaymentAutoRefresh(reloadPayment, { busy: invoice.loading || invoice.busy });
  const [action, setAction] = useState<'issue' | 'void' | null>(null);
  const i = invoice.data ? row(invoice.data.invoice) : undefined;
  const canIssue = !payer && i?.sourceType !== 'PLATFORM_SUBSCRIPTION' && i?.status === 'DRAFT';
  const canVoid =
    !payer &&
    i?.sourceType !== 'PLATFORM_SUBSCRIPTION' &&
    ['DRAFT', 'ISSUED'].includes(text(i ?? {}, 'status')) &&
    Number(i?.paidAmount) === 0;
  const lineColumns: Column<Row>[] = [
    {
      header: 'Nội dung',
      cell: (line) =>
        text(line, 'descriptionSnapshot').startsWith('Membership Fee for package ') ? (
          <EntityName
            kind="package"
            id={text(line, 'descriptionSnapshot').slice('Membership Fee for package '.length)}
          />
        ) : text(line, 'sourceType') === 'PLATFORM_PLAN_VERSION' ? (
          'Phí gói nền tảng'
        ) : (
          text(line, 'descriptionSnapshot')
        ),
    },
    {
      header: 'Số lượng',
      align: 'right',
      cell: (line) => Number(line.quantity).toLocaleString('vi-VN'),
    },
    { header: 'Đơn giá', align: 'right', cell: (line) => formatMoney(Number(line.unitPrice)) },
    { header: 'Thành tiền', align: 'right', cell: (line) => formatMoney(Number(line.amount)) },
  ];
  return (
    <div className="w-full max-w-6xl space-y-5">
      {payer ? <ReportSupportProblem area="association" /> : null}
      <PageHeader
        title="Chi tiết hóa đơn"
        breadcrumbs={[
          {
            label: payer ? 'Gói đăng ký' : 'Hóa đơn & thanh toán',
            to: payer ? '/association/subscription' : '/association/billing',
          },
          { label: 'Chi tiết' },
        ]}
      />
      {!payer ? (
        <Link className="text-primary hover:underline" to="/association/billing">
          Về Phí & thanh toán
        </Link>
      ) : null}
      {invoice.error ? <ErrorBlock error={invoice.error} onRetry={invoice.reload} /> : null}
      {!invoice.data && invoice.loading ? <LoadingBlock /> : null}
      {i ? (
        <>
          <Panel
            title={text(i, 'invoiceNumber')}
            actions={<StatusBadge {...invoiceStatus(text(i, 'status'))} />}
          >
            <DetailList
              items={[
                {
                  label: 'Bên thanh toán',
                  value: (
                    <EntityName
                      kind={i.payerType === 'TENANT' ? 'tenant' : 'company'}
                      id={text(i, 'payerId')}
                    />
                  ),
                },
                { label: 'Loại khoản thu', value: sourceLabel(text(i, 'sourceType')) },
                {
                  label: 'Ngày phát hành',
                  value: formatDateTime(text(i, 'issuedAt')) ?? 'Chưa phát hành',
                },
              ]}
            />
            <div className="grid gap-4 rounded-lg bg-subtle p-4 sm:grid-cols-3">
              {[
                ['Tổng thanh toán', Number(i.totalAmount)],
                ['Đã xác nhận', Number(i.paidAmount)],
                ['Còn cần thanh toán', remainingAmount(i)],
              ].map(([label, amount]) => (
                <div key={String(label)}>
                  <p className="text-caption text-fg-muted">{label}</p>
                  <p className="mt-1 text-h3 font-semibold text-fg">
                    {formatMoney(Number(amount))}
                  </p>
                </div>
              ))}
            </div>
            <InvoicePromotionSummary invoice={i} />
            {!payer && i.sourceType === 'EVENT_FEE' && i.status === 'ISSUED' ? (
              <Alert>
                Hủy hóa đơn chưa thu tiền sẽ đóng thanh toán PayOS và cập nhật hủy đăng ký tham dự
                đang chờ.
              </Alert>
            ) : null}
            {i.status === 'VOID' ? <Alert>Hóa đơn đã hủy, không cần thanh toán.</Alert> : null}
            {canIssue || canVoid ? (
              <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                {canIssue ? (
                  <Button
                    disabled={!invoice.writable}
                    onClick={() => {
                      setAction('issue');
                    }}
                  >
                    Phát hành hóa đơn
                  </Button>
                ) : null}
                {canVoid ? (
                  <Button
                    variant="danger"
                    disabled={!invoice.writable}
                    onClick={() => {
                      setAction('void');
                    }}
                  >
                    Hủy hóa đơn
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Panel>
          <Panel title="Nội dung thanh toán" flush>
            <DataTable
              caption="Nội dung hóa đơn"
              columns={lineColumns}
              rows={rows(invoice.data?.lines ?? [])}
              rowKey={(line) => text(line, 'invoiceLineId')}
            />
          </Panel>
          <InvoicePaymentAttempts
            onSynchronized={reloadPayment}
            invoiceId={id}
            scopeType="TENANT"
            scopeId={tenantId}
          />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Giao dịch đã ghi nhận">
              <ResourceFeedback {...transactions} />
              {transactions.data && rows(transactions.data.items).length === 0 ? (
                <p className="text-fg-muted">Chưa có giao dịch được ghi nhận.</p>
              ) : null}
              {rows(transactions.data?.items ?? []).map((t) => (
                <div
                  key={text(t, 'paymentTransactionId')}
                  className="space-y-3 rounded-lg border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-h3 font-semibold">{formatMoney(Number(t.amount))}</span>
                    <StatusBadge {...transactionStatus(text(t, 'status'))} />
                  </div>
                  <p className="text-caption text-fg-muted">
                    {t.verifiedAt
                      ? `Xác minh lúc ${formatDateTime(text(t, 'verifiedAt'))}`
                      : 'Chưa xác minh thanh toán'}
                  </p>
                </div>
              ))}
              {transactions.data ? (
                <PageControls
                  page={page}
                  total={Number(transactions.data.total)}
                  disabled={transactions.loading}
                  onPage={setPage}
                />
              ) : null}
            </Panel>
            <Panel title="Biên nhận">
              <ResourceFeedback {...receipts} />
              {receipts.data?.length === 0 ? (
                <p className="text-fg-muted">
                  Chưa có biên nhận. Biên nhận chỉ được phát hành cho giao dịch đã xác minh.
                </p>
              ) : null}
              {receipts.data?.map((r) => (
                <div
                  key={text(r, 'receiptId')}
                  className="space-y-3 rounded-lg border border-border p-4"
                >
                  <p className="font-semibold">{text(r, 'receiptNumber')}</p>
                  <p className="text-caption text-fg-muted">
                    {formatDateTime(text(r, 'issuedAt'))}
                  </p>
                  <FinancialRecordDetails
                    kind="receipts"
                    id={text(r, 'receiptId')}
                    scope={selector}
                  />
                </div>
              ))}
            </Panel>
          </div>
          <Panel title="Lịch sử hóa đơn">
            <Timeline
              label="Thay đổi trạng thái hóa đơn"
              entries={rows(invoice.data?.history ?? []).map((h) => ({
                id: text(h, 'invoiceStatusHistoryId'),
                title: (
                  <span>
                    {h.fromStatus ? `${invoiceStatus(text(h, 'fromStatus')).label} → ` : ''}
                    {invoiceStatus(text(h, 'toStatus')).label}
                  </span>
                ),
                meta: formatDateTime(text(h, 'changedAt')),
                description: text(h, 'reason') || undefined,
              }))}
            />
            {rows(invoice.data?.history ?? []).length === 0 ? (
              <p className="text-fg-muted">Chưa có lịch sử thay đổi.</p>
            ) : null}
          </Panel>
        </>
      ) : null}
      <ConfirmDialog
        open={action !== null}
        title={action === 'issue' ? 'Phát hành hóa đơn?' : 'Hủy hóa đơn?'}
        confirmLabel={action === 'issue' ? 'Phát hành' : 'Hủy hóa đơn'}
        cancelLabel="Quay lại"
        confirmVariant={action === 'void' ? 'danger' : 'primary'}
        busy={invoice.busy}
        confirmDisabled={!invoice.writable || !(action === 'issue' ? canIssue : canVoid)}
        description={
          action === 'void'
            ? 'Chỉ hủy hóa đơn chưa nhận tiền. Doanh nghiệp sẽ không thể thanh toán hóa đơn này.'
            : 'Nội dung và số tiền được giữ cố định sau khi phát hành.'
        }
        onCancel={() => setAction(null)}
        onConfirm={async () => {
          if (!action || !i) return;
          const outcome = await invoice.mutate((context) =>
            invoiceApi.act(id, action, version(i), selector, context),
          );
          if (outcome.status === 'success') setAction(null);
        }}
      >
        {invoice.error ? (
          <Alert tone="danger">
            {paymentLifecycleError(invoice.error) ??
              'Thao tác chưa thành công. Quay lại và tải lại hóa đơn trước khi thử lại.'}
          </Alert>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
