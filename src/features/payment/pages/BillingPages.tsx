import { tabSessionStore } from '@/core/storage';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, row, text, version, type Row } from '@/shared/types/records';
import { Button, Alert } from '@/shared/ui';
import { RecordForm, type Field } from '@/shared/ui/RecordForm';
import {
  RecordPanel,
  RecordFacts,
  ResourceFeedback,
  PageControls,
  ConfirmAction,
} from '@/shared/ui/RecordView';
import { FinancialRecordDetails, ReceiptIssueButton } from '../components/FinancialRecords';
import { BILLING_API, billingScope } from '../model/paymentExperience';

const price: Field[] = [
  { key: 'amount', label: 'Phí', kind: 'number', required: true },
  { key: 'effectiveTo', label: 'Kết thúc (ISO 8601)', kind: 'instant' },
];
const config: Field[] = [
  {
    key: 'destinationReference',
    label: 'Tham chiếu tài khoản nhận tiền',
    required: true,
    max: 200,
  },
  {
    key: 'secretReference',
    label: 'Tham chiếu bí mật đã cấu hình (không nhập khóa bí mật)',
    max: 500,
  },
  {
    key: 'verificationMethod',
    label: 'Cách xác minh',
    required: true,
    options: { WEBHOOK: 'Webhook', PROVIDER_API: 'API nhà cung cấp' },
  },
];
export function BillingCatalogPage({ configuration = false }: { configuration?: boolean }) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector = { ...billingScope('TENANT', tenantId), tenantId };
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>();
  const base = `${BILLING_API}/${configuration ? 'tenant-payment-configurations' : 'charge-rules'}`;
  const resource = useResource<Row>(base, {
    ...selector,
    page,
    pageSize: 20,
    ...(!configuration ? { chargeType: 'MEMBERSHIP_FEE' } : {}),
  });
  const channel = useResource<Row>(
    configuration ? `${BILLING_API}/payment-channels` : null,
    billingScope('TENANT', tenantId),
  );
  const fields: Field[] = configuration
    ? [
        ...config,
        ...(editing
          ? [
              {
                key: 'clearSecretReference',
                label: 'Xóa tham chiếu bí mật',
                kind: 'toggle' as const,
              },
            ]
          : []),
      ]
    : editing
      ? price
      : [
          { key: 'sourceRefId', label: 'Mã hạng hội viên', kind: 'reference', required: true },
          ...price,
          {
            key: 'billingCycle',
            label: 'Chu kỳ',
            required: true,
            options: { ONE_TIME: 'Một lần', MONTHLY: 'Tháng', YEARLY: 'Năm', TERM: 'Kỳ' },
          },
          { key: 'effectiveFrom', label: 'Bắt đầu (ISO 8601)', required: true, kind: 'instant' },
        ];
  const idKey = configuration ? 'tenantPaymentConfigurationId' : 'chargeRuleId';
  const detail = useResource<Row>(editing ? `${base}/${editing[idKey]}` : null, selector);
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">
        {configuration ? 'Cấu hình nhận tiền' : 'Quy tắc phí hội viên'}
      </h1>
      <BillingNav />
      <ResourceFeedback {...resource} />
      {configuration ? <ResourceFeedback {...channel} /> : null}
      <Alert>
        {configuration
          ? 'Chỉ dùng tham chiếu tới cấu hình bí mật đã được quản lý. Cấu hình nhận tiền không tự xác nhận thanh toán.'
          : 'Quy tắc phí là cấu hình của hiệp hội; backend quyết định khoản phải trả theo nghĩa vụ. Giá đã có hiệu lực không được sửa tùy ý.'}
      </Alert>
      <Button
        disabled={!resource.writable || (configuration && !channel.data)}
        onClick={() => setEditing(null)}
      >
        Thêm cấu hình
      </Button>
      {resource.data
        ? rows(resource.data.items).map((r) => (
            <RecordPanel
              key={text(r, idKey)}
              title={
                configuration ? text(r, 'destinationReference') : `Phí ${text(r, 'sourceRefId')}`
              }
            >
              <RecordFacts
                value={r}
                fields={
                  configuration
                    ? {
                        status: 'Trạng thái',
                        verificationMethod: 'Xác minh',
                        isDefault: 'Mặc định',
                        secretReferenceConfigured: 'Đã có tham chiếu bí mật',
                      }
                    : {
                        amount: 'Phí',
                        billingCycle: 'Chu kỳ',
                        effectiveFrom: 'Bắt đầu',
                        effectiveTo: 'Kết thúc',
                        status: 'Trạng thái',
                      }
                }
              />
              <div className="my-4 flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  disabled={!resource.writable}
                  onClick={() => setEditing(r)}
                >
                  Sửa
                </Button>
                {r.status === 'ACTIVE' ? (
                  <ConfirmAction
                    title="Ngừng cấu hình"
                    disabled={!resource.writable}
                    onConfirm={() =>
                      void resource.mutate(`${base}/${r[idKey]}/deactivate`, {}, 'POST', selector)
                    }
                  />
                ) : (
                  <Button
                    disabled={!resource.writable}
                    onClick={() =>
                      void resource.mutate(`${base}/${r[idKey]}/activate`, {}, 'POST', selector)
                    }
                  >
                    Kích hoạt
                  </Button>
                )}
                {configuration && r.status === 'ACTIVE' && !r.isDefault ? (
                  <Button
                    disabled={!resource.writable}
                    onClick={() =>
                      void resource.mutate(`${base}/${r[idKey]}/default`, {}, 'POST', selector)
                    }
                  >
                    Đặt mặc định
                  </Button>
                ) : null}
              </div>
            </RecordPanel>
          ))
        : null}
      {editing !== undefined ? (
        <RecordPanel title="Thông tin cấu hình">
          {editing ? <ResourceFeedback {...detail} /> : null}
          {!editing || (detail.data && !detail.error && !detail.loading) ? (
            <RecordForm
              key={editing ? text(editing, idKey) : 'new'}
              fields={fields}
              initial={editing ? detail.data : { amount: 0 }}
              busy={
                !resource.writable ||
                (configuration && !channel.data) ||
                (!!editing && !detail.writable)
              }
              onSave={async (f) => {
                const payload = editing
                  ? f
                  : configuration
                    ? {
                        ...f,
                        tenantId,
                        paymentChannelId: channel.data?.paymentChannelId,
                        destinationType: 'MERCHANT_ACCOUNT',
                      }
                    : { ...f, tenantId, chargeType: 'MEMBERSHIP_FEE' };
                const result = await resource.mutate(
                  `${base}${editing ? `/${editing[idKey]}` : ''}`,
                  payload,
                  editing ? 'PUT' : 'POST',
                  selector,
                );
                if (result.status === 'success') setEditing(undefined);
              }}
            />
          ) : null}
          <Button variant="ghost" onClick={() => setEditing(undefined)}>
            Đóng
          </Button>
        </RecordPanel>
      ) : null}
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
        Hóa đơn
      </Link>
      <Link className="text-primary underline" to="/association/billing/fee-rules">
        Quy tắc phí
      </Link>
      <Link className="text-primary underline" to="/association/billing/receiving">
        Cấu hình nhận tiền
      </Link>
    </nav>
  );
}
export function InvoiceListPage({ platform = false }: { platform?: boolean }) {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const resource = useResource<Row>(`${BILLING_API}/invoices`, {
    ...(platform
      ? { iamScopeType: 'PLATFORM' }
      : { ...billingScope('TENANT', tenantId), tenantId }),
    sourceType: platform ? 'PLATFORM_SUBSCRIPTION' : 'MEMBERSHIP_FEE',
    page,
    pageSize: 20,
    status: status || null,
  });
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">
        {platform ? 'Hóa đơn gói nền tảng' : 'Hóa đơn hội viên'}
      </h1>
      {!platform ? <BillingNav /> : null}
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
          {['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID', 'REFUNDED'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <ResourceFeedback {...resource} />
      {resource.data
        ? rows(resource.data.items).map((r) => (
            <RecordPanel key={text(r, 'invoiceId')} title={text(r, 'invoiceNumber')}>
              <RecordFacts
                value={r}
                fields={{
                  status: 'Trạng thái',
                  payerId: platform ? 'Hiệp hội' : 'Doanh nghiệp',
                  sourceId: 'Nghĩa vụ',
                  totalAmount: 'Tổng',
                  paidAmount: 'Đã trả',
                  dueAt: 'Hạn trả',
                }}
              />
              <Link
                className="text-primary underline"
                to={`${platform ? '/admin/finance/invoices' : '/association/billing/invoices'}/${r.invoiceId}`}
              >
                Chi tiết và lịch sử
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
export function InvoiceDetailPage({
  platform = false,
  payer = false,
}: {
  platform?: boolean;
  payer?: boolean;
}) {
  const [now] = useState(() => Date.now());
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const selector: Record<string, string> = platform
    ? { iamScopeType: 'PLATFORM' }
    : { ...billingScope('TENANT', tenantId), tenantId };
  const base = `${BILLING_API}/invoices/${id}`;
  const invoice = useResource<Row>(base, selector);
  const [page, setPage] = useState(1);
  const transactions = useResource<Row>(`${base}/transactions`, {
    ...selector,
    pageNumber: page,
    pageSize: 20,
  });
  const receipts = useResource<Row[]>(`${base}/receipts`, selector);
  const refunds = useResource<Row[]>(`${base}/refunds`, selector);
  const i = invoice.data ? row(invoice.data.invoice) : undefined;
  const membershipInvoice = !platform && !payer && i?.sourceType === 'MEMBERSHIP_FEE';
  const managesRefunds =
    membershipInvoice || (platform && i?.sourceType === 'PLATFORM_SUBSCRIPTION');
  const writable = invoice.writable && refunds.writable && transactions.writable && managesRefunds;
  async function refundAction(target: string) {
    await refunds.mutate(target, undefined, 'POST', selector);
    invoice.reload();
    transactions.reload();
  }
  return (
    <div className="w-full max-w-5xl space-y-6">
      <h1 className="text-h1 font-bold">Chi tiết hóa đơn</h1>
      {platform ? (
        <Link className="text-primary underline" to="/admin/finance/invoices">
          Hóa đơn gói nền tảng
        </Link>
      ) : payer ? (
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
              value={i}
              fields={{
                sourceType: 'Nguồn',
                sourceId: 'Nghĩa vụ',
                payerId: platform || payer ? 'Hiệp hội thanh toán' : 'Doanh nghiệp',
                status: 'Trạng thái',
                totalAmount: 'Tổng',
                paidAmount: 'Đã trả',
                dueAt: 'Hạn trả',
              }}
            />
            {platform || payer ? (
              <Alert>
                Thanh toán và hoàn tiền do Billing xác nhận; không tự thay đổi kỳ đăng ký.
              </Alert>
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
                {['PAID', 'PARTIALLY_PAID', 'REFUNDED'].includes(text(i ?? {}, 'status')) &&
                !receipts.data?.some((r) => r.paymentTransactionId === t.paymentTransactionId) ? (
                  <ReceiptIssueButton
                    invoiceId={id}
                    transaction={t}
                    scope={selector}
                    disabled={!invoice.writable || !transactions.writable || !receipts.writable}
                    onIssued={receipts.reload}
                  />
                ) : null}
                {writable &&
                ['PAID', 'PARTIALLY_PAID'].includes(text(i ?? {}, 'status')) &&
                t.transactionType === 'PAYMENT' &&
                t.status === 'SUCCEEDED' &&
                t.verifiedAt ? (
                  <RefundRequestForm
                    key={text(t, 'paymentTransactionId')}
                    base={`${base}/transactions/${t.paymentTransactionId}/refunds`}
                    resource={refunds}
                    selector={selector}
                    maxAmount={Number(t.amount)}
                    onRefresh={() => {
                      invoice.reload();
                      transactions.reload();
                    }}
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
      <RecordPanel title="Hoàn tiền">
        <ResourceFeedback {...refunds} />
        <Alert>
          Hoàn tiền lấy kết quả từ nhà cung cấp qua backend. Không tự thay đổi trạng thái hội viên.
        </Alert>
        {refunds.data?.map((r) => (
          <div className="space-y-3 border-t border-border py-4" key={text(r, 'refundId')}>
            <RecordFacts
              value={r}
              fields={{
                refundId: 'Mã',
                originalTransactionId: 'Giao dịch gốc',
                amount: 'Số tiền',
                reason: 'Lý do',
                status: 'Trạng thái',
                completedAt: 'Hoàn tất',
              }}
            />
            <FinancialRecordDetails kind="refunds" id={text(r, 'refundId')} scope={selector} />
            {managesRefunds ? (
              <div className="flex flex-wrap gap-3">
                {(r.status === 'REQUESTED'
                  ? ['approve', 'reject']
                  : r.status === 'APPROVED'
                    ? ['execute']
                    : r.status === 'PROCESSING'
                      ? ['refresh']
                      : []
                ).map((a) => (
                  <ConfirmAction
                    key={a}
                    disabled={!writable}
                    title={
                      a === 'approve'
                        ? 'Duyệt hoàn tiền'
                        : a === 'reject'
                          ? 'Từ chối hoàn tiền'
                          : a === 'execute'
                            ? 'Gửi hoàn tiền đến nhà cung cấp'
                            : 'Kiểm tra kết quả hoàn tiền'
                    }
                    onConfirm={() => void refundAction(`${BILLING_API}/refunds/${r.refundId}/${a}`)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </RecordPanel>
    </div>
  );
}
function RefundRequestForm({
  base,
  resource,
  selector,
  maxAmount,
  onRefresh,
}: {
  base: string;
  resource: ReturnType<typeof useResource<Row[]>>;
  selector: Record<string, string>;
  maxAmount: number;
  onRefresh: () => void;
}) {
  const { account } = useAuth();
  const storageKey = `bizconnect.refund.${account?.id}.${selector.tenantId}.${base}`;
  const [pending, setPending] = useState<Row | undefined>(() => {
    const value = tabSessionStore.get(storageKey);
    try {
      return value ? row(JSON.parse(value)) : undefined;
    } catch {
      return undefined;
    }
  });
  const [storageError, setStorageError] = useState(false);
  const confirmed = pending && resource.data?.some((r) => r.refundId === pending.refundId);
  async function send(fields: Row) {
    const request = pending ?? { ...fields, refundId: crypto.randomUUID() };
    const encoded = JSON.stringify(request);
    tabSessionStore.set(storageKey, encoded);
    if (tabSessionStore.get(storageKey) !== encoded) {
      setStorageError(true);
      return;
    }
    setPending(request);
    await resource.mutate(base, request, 'POST', selector);
    onRefresh();
  }
  return (
    <details>
      <summary>Đề nghị hoàn tiền cho giao dịch này</summary>
      <p>Giới hạn giao dịch: {maxAmount}; backend kiểm tra phần còn được hoàn.</p>
      {storageError ? (
        <Alert tone="danger">
          Không thể lưu mã yêu cầu. Cho phép lưu trữ trước khi gửi hoàn tiền.
        </Alert>
      ) : null}
      {pending ? (
        <>
          <RecordFacts
            value={pending}
            fields={{ refundId: 'Mã yêu cầu', amount: 'Số tiền', reason: 'Lý do' }}
          />
          <Alert>
            Yêu cầu được giữ trong tab. Kiểm tra danh sách; khôi phục dùng cùng mã và nội dung.
          </Alert>
          {confirmed ? (
            <Button
              disabled={!resource.writable}
              onClick={() => {
                tabSessionStore.remove(storageKey);
                setPending(undefined);
              }}
            >
              Đề nghị hoàn tiền khác
            </Button>
          ) : (
            <ConfirmAction
              title="Khôi phục cùng yêu cầu hoàn tiền"
              disabled={!resource.writable}
              onConfirm={() => void send(pending)}
            />
          )}
        </>
      ) : (
        <RecordForm
          fields={[
            {
              key: 'amount',
              label: 'Số tiền hoàn',
              required: true,
              kind: 'number',
              minValue: 1000,
              maxValue: Math.min(maxAmount, 50000000),
              integer: true,
            },
            { key: 'reason', label: 'Lý do', required: true, max: 500 },
          ]}
          busy={!resource.writable}
          label="Tạo yêu cầu hoàn tiền"
          onSave={async (fields) => {
            if (window.confirm(`Đề nghị hoàn ${fields.amount}?`)) await send(fields);
          }}
        />
      )}
    </details>
  );
}
