import { paymentConfigurationError } from '../model/paymentConfigurationError';
import {
  MerchantConfigurationCard,
  type MerchantChannel,
} from '../components/MerchantConfigurationCard';
import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, row, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { RecordForm } from '@/shared/ui/RecordForm';
import { RecordPanel, ResourceFeedback, PageControls, ConfirmAction } from '@/shared/ui/RecordView';
import { FinancialRecordDetails, ReceiptIssueButton } from '../components/FinancialRecords';
import { InvoicePaymentAttempts } from '../components/InvoicePaymentAttempts';
import { BILLING_API, billingScope } from '../model/paymentExperience';

export function BillingCatalogPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const [page, setPage] = useState(1);
  const base = `${BILLING_API}/tenant-payment-configurations`;
  const resource = useResource<Row>(base, { ...selector, page, pageSize: 20 });
  const channel = useResource<MerchantChannel[]>(
    `${BILLING_API}/payment-channels/available`,
    selector,
  );
  const channels = (channel.data ?? []).filter((c) => c.providerCode === 'PAYOS');
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Cấu hình nhận tiền</h1>
      <BillingNav />
      <Alert>
        Lưu tài khoản PayOS, sau đó kích hoạt và chọn kênh nhận phí hội viên, sự kiện. Tài khoản này
        thuộc riêng hiệp hội của bạn.
      </Alert>
      <ResourceFeedback
        {...resource}
        message={resource.error ? paymentConfigurationError(resource.error) : resource.message}
      />
      <ResourceFeedback {...channel} />
      {channels.map((c) => (
        <RecordPanel key={c.paymentChannelId} title={c.displayName}>
          <MerchantConfigurationCard
            key={`${tenantId}-${c.paymentChannelId}`}
            channel={c}
            tenantId={tenantId}
            onSaved={() => {
              if (page === 1) resource.reload();
              else setPage(1);
            }}
          />
        </RecordPanel>
      ))}
      {resource.data
        ? rows(resource.data.items)
            .filter((r) => channels.some((c) => c.paymentChannelId === r.paymentChannelId))
            .map((r) => (
              <RecordPanel
                key={text(r, 'tenantPaymentConfigurationId')}
                title={`${channels.find((c) => c.paymentChannelId === r.paymentChannelId)?.displayName ?? 'Kênh đã lưu'} · ${text(r, 'destinationReference')}`}
              >
                <RecordFacts
                  value={r}
                  fields={{ status: 'Trạng thái', isDefault: 'Đang nhận thanh toán mới' }}
                />
                <div className="my-4 flex flex-wrap gap-3">
                  {r.status === 'ACTIVE' ? (
                    <ConfirmAction
                      title="Ngừng nhận thanh toán"
                      disabled={!resource.writable}
                      onConfirm={() =>
                        void resource.mutate(
                          `${base}/${r.tenantPaymentConfigurationId}/deactivate`,
                          {},
                          'POST',
                          selector,
                        )
                      }
                    />
                  ) : (
                    <Button
                      disabled={!resource.writable || !r.secretReferenceConfigured}
                      onClick={() =>
                        void resource.mutate(
                          `${base}/${r.tenantPaymentConfigurationId}/activate`,
                          {},
                          'POST',
                          selector,
                        )
                      }
                    >
                      Kích hoạt
                    </Button>
                  )}
                  {r.status === 'ACTIVE' && !r.isDefault ? (
                    <Button
                      disabled={!resource.writable}
                      onClick={() =>
                        void resource.mutate(
                          `${base}/${r.tenantPaymentConfigurationId}/default`,
                          {},
                          'POST',
                          selector,
                        )
                      }
                    >
                      Dùng để nhận thanh toán mới
                    </Button>
                  ) : null}
                </div>
              </RecordPanel>
            ))
        : null}
      {resource.data ? (
        <PageControls page={page} total={Number(resource.data.total)} onPage={setPage} />
      ) : null}
    </div>
  );
}
function BillingNav() {
  return (
    <nav className="flex flex-wrap gap-4">
      <Link className="text-primary underline" to="/association/billing">
        Hóa đơn & thanh toán
      </Link>
      <Link className="text-primary underline" to="/association/membership-packages">
        Gói hội viên
      </Link>
      <Link className="text-primary underline" to="/association/billing/receiving">
        Cấu hình nhận tiền
      </Link>
    </nav>
  );
}
/** Receivables of the association: everything member companies owe it (membership and event fees). */
const SOURCE_FILTERS = [
  { value: '', label: 'Tất cả khoản thu' },
  { value: 'MEMBERSHIP_FEE', label: 'Hội phí' },
  { value: 'EVENT_FEE', label: 'Phí sự kiện' },
];
export function InvoiceListPage() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [sourceType, setSourceType] = useState('');
  const resource = useResource<Row>(`${BILLING_API}/invoices`, {
    ...billingScope('TENANT', tenantId),
    tenantId,
    payerType: 'COMPANY',
    sourceType: sourceType || null,
    page,
    pageSize: 20,
    status: status || null,
  });
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Hóa đơn & thanh toán</h1>
      <BillingNav />
      <div className="flex flex-wrap gap-4">
        <label>
          Loại khoản thu{' '}
          <select
            value={sourceType}
            onChange={(e) => {
              setSourceType(e.target.value);
              setPage(1);
            }}
          >
            {SOURCE_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trạng thái{' '}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả</option>
            {['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <ResourceFeedback {...resource} />
      {resource.data
        ? rows(resource.data.items).map((r) => (
            <RecordPanel key={text(r, 'invoiceId')} title={text(r, 'invoiceNumber')}>
              <RecordFacts
                value={{ ...r, companyId: r.payerId }}
                fields={{
                  status: 'Trạng thái',
                  companyId: 'Doanh nghiệp',
                  sourceType: 'Loại khoản thu',
                  totalAmount: 'Tổng',
                  paidAmount: 'Đã trả',
                  dueAt: 'Hạn trả',
                }}
              />
              <Link
                className="text-primary underline"
                to={`/association/billing/invoices/${r.invoiceId}`}
              >
                Chi tiết, các lần thanh toán và biên nhận
              </Link>
            </RecordPanel>
          ))
        : null}
      {resource.data && rows(resource.data.items).length === 0 ? (
        <p>Chưa có hóa đơn khớp bộ lọc.</p>
      ) : null}
      {resource.data ? (
        <PageControls page={page} total={Number(resource.data.total)} onPage={setPage} />
      ) : null}
    </div>
  );
}
export function InvoiceDetailPage({ payer = false }: { payer?: boolean }) {
  const [now] = useState(() => Date.now());
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector: Record<string, string> = { ...billingScope('TENANT', tenantId), tenantId };
  const base = `${BILLING_API}/invoices/${id}`;
  const invoice = useResource<Row>(base, selector);
  const [page, setPage] = useState(1);
  const transactions = useResource<Row>(`${base}/transactions`, {
    ...selector,
    pageNumber: page,
    pageSize: 20,
  });
  const receipts = useResource<Row[]>(`${base}/receipts`, selector);
  const i = invoice.data ? row(invoice.data.invoice) : undefined;
  const membershipInvoice = !payer && i?.sourceType === 'MEMBERSHIP_FEE';
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Chi tiết hóa đơn</h1>
      {payer ? (
        <Link className="text-primary underline" to="/association/subscription">
          Gói đăng ký
        </Link>
      ) : (
        <BillingNav />
      )}
      <ResourceFeedback {...invoice} />
      {i ? (
        <>
          <RecordPanel title={text(i, 'invoiceNumber')}>
            <RecordFacts
              value={{ ...i, [i.payerType === 'TENANT' ? 'tenantId' : 'companyId']: i.payerId }}
              fields={{
                sourceType: 'Loại khoản thu',
                [i.payerType === 'TENANT' ? 'tenantId' : 'companyId']: 'Bên thanh toán',
                status: 'Trạng thái',
                totalAmount: 'Tổng',
                paidAmount: 'Đã trả',
                dueAt: 'Hạn trả',
              }}
            />
            {payer ? (
              <Alert>Thanh toán do Billing xác nhận; không tự thay đổi kỳ đăng ký.</Alert>
            ) : null}
            {membershipInvoice ? (
              <RecordForm
                fields={[
                  {
                    key: 'action',
                    label: 'Thao tác',
                    required: true,
                    options: {
                      ...(i.status === 'DRAFT' ? { issue: 'Phát hành' } : {}),
                      ...(['DRAFT', 'ISSUED', 'OVERDUE'].includes(text(i, 'status')) &&
                      Number(i.paidAmount) === 0
                        ? { void: 'Hủy hóa đơn' }
                        : {}),
                      ...(i.status === 'ISSUED' && i.dueAt && Date.parse(String(i.dueAt)) < now
                        ? { 'mark-overdue': 'Đánh dấu quá hạn' }
                        : {}),
                    },
                  },
                  { key: 'reason', label: 'Lý do', max: 500 },
                ]}
                busy={!invoice.writable}
                onSave={async (f) => {
                  if (window.confirm(`Xác nhận ${f.action} hóa đơn?`))
                    await invoice.mutate(
                      `${base}/${f.action}`,
                      { reason: f.reason, version: version(i) },
                      'POST',
                      selector,
                    );
                }}
              />
            ) : null}
          </RecordPanel>
          <RecordPanel title="Dòng hóa đơn">
            {rows(invoice.data?.lines).map((r) => (
              <RecordFacts
                key={text(r, 'invoiceLineId')}
                value={r}
                fields={{
                  descriptionSnapshot: 'Nội dung',
                  quantity: 'Số lượng',
                  unitPrice: 'Đơn giá',
                  amount: 'Thành tiền',
                }}
              />
            ))}
          </RecordPanel>
          <RecordPanel title="Lịch sử">
            {rows(invoice.data?.history).map((r) => (
              <RecordFacts
                key={text(r, 'invoiceStatusHistoryId')}
                value={r}
                fields={{
                  fromStatus: 'Từ',
                  toStatus: 'Đến',
                  reason: 'Lý do',
                  changedAt: 'Thời gian',
                }}
              />
            ))}
          </RecordPanel>
        </>
      ) : null}
      <InvoicePaymentAttempts invoiceId={id} scopeType="TENANT" scopeId={tenantId} />
      <RecordPanel title="Giao dịch">
        <ResourceFeedback {...transactions} />
        {transactions.data
          ? rows(transactions.data.items).map((t) => (
              <div
                key={text(t, 'paymentTransactionId')}
                className="space-y-4 border-t border-border py-4"
              >
                <RecordFacts
                  value={t}
                  fields={{
                    paymentTransactionId: 'Mã giao dịch',
                    transactionType: 'Loại',
                    amount: 'Số tiền',
                    status: 'Trạng thái',
                    verifiedAt: 'Đã xác minh',
                  }}
                />
                {['PAID', 'PARTIALLY_PAID'].includes(text(i ?? {}, 'status')) &&
                !receipts.data?.some((r) => r.paymentTransactionId === t.paymentTransactionId) ? (
                  <ReceiptIssueButton
                    invoiceId={id}
                    transaction={t}
                    scope={selector}
                    disabled={!invoice.writable || !transactions.writable || !receipts.writable}
                    onIssued={receipts.reload}
                  />
                ) : null}
              </div>
            ))
          : null}
        {transactions.data ? (
          <PageControls page={page} total={Number(transactions.data.total)} onPage={setPage} />
        ) : null}
      </RecordPanel>

      <RecordPanel title="Biên nhận">
        <ResourceFeedback {...receipts} />
        {receipts.data?.map((r) => (
          <div key={text(r, 'receiptId')} className="space-y-3 border-t border-border py-4">
            <RecordFacts
              value={r}
              fields={{ receiptNumber: 'Số biên nhận', issuedAt: 'Phát hành' }}
            />
            <FinancialRecordDetails kind="receipts" id={text(r, 'receiptId')} scope={selector} />
          </div>
        ))}
        <p>Biên nhận hiện có thông tin xác nhận thanh toán; chưa hỗ trợ tải tệp.</p>
      </RecordPanel>
    </div>
  );
}
