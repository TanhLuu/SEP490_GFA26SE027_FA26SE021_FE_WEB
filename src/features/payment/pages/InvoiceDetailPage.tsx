import { ReportSupportProblem } from '@/features/support';

import { InvoiceDetailSections } from '../components/InvoiceDetailSections';
import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { paymentLifecycleError } from '@/features/platform';

import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useResource } from '@/shared/hooks/useResource';
import { row, rows, text, version, type Row } from '@/shared/types/records';
import { Alert, Button, ConfirmDialog, ErrorBlock, LoadingBlock, PageHeader } from '@/shared/ui';
import { invoiceApi } from '../api/paymentApi';
import { billingScope } from '../api/paymentExperience';

export function InvoiceDetailPage({ payer = false }: { payer?: boolean }) {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const invoice = useResource<Row>(
    (signal) => invoiceApi.detail(id, selector, signal),
    [id, tenantId],
  );
  const reloadPayment = () => {
    invoice.reload();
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
        <InvoiceDetailSections
          invoice={i}
          history={rows(invoice.data?.history ?? [])}
          scopeType="TENANT"
          scopeId={tenantId}
          onSynchronized={reloadPayment}
        >
          {!payer && i.sourceType === 'EVENT_FEE' && i.status === 'ISSUED' ? (
            <Alert>
              Hủy hóa đơn chưa thu tiền sẽ đóng thanh toán PayOS và cập nhật hủy đăng ký tham dự
              đang chờ.
            </Alert>
          ) : null}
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
        </InvoiceDetailSections>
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
