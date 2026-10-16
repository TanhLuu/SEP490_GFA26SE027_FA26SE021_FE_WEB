import { NamedRecordFacts as RecordFacts } from '@/features/directory/components/DisplayNames';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { Alert, Button } from '@/shared/ui';
import { row, text } from '@/shared/types/records';
import { RecordPanel, PageControls } from '@/shared/ui/RecordView';
import { FinancialRecordDetails, ReceiptIssueButton } from '../components/FinancialRecords';
import { billingScope } from '../model/paymentExperience';
import { PaymentExperience } from '../model/paymentExperience';
export function PaymentPage() {
  const { id = '' } = useParams();
  const { account, accessContext } = useAuth();
  const [experience] = useState(
    () =>
      new PaymentExperience(
        account?.id ?? '',
        accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '',
        id,
      ),
  );
  const scope = billingScope(
    'COMPANY',
    accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '',
  );
  const state = useSyncExternalStore(experience.subscribe, experience.getSnapshot);
  // No new payment while the platform has suspended the company; checking an earlier one stays possible.
  const { suspended } = useCompanyStanding();
  useEffect(() => {
    void experience.reload();
    const reload = () => {
      if (document.visibilityState === 'visible') void experience.reload();
    };
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', reload);
    return () => {
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [experience]);
  let payUrl: string | undefined;
  try {
    if (state.payUrl && new URL(state.payUrl).protocol === 'https:') payUrl = state.payUrl;
  } catch {
    /* Invalid provider links are never opened. */
  }
  return (
    <div className="w-full max-w-4xl space-y-6">
      <h1 className="text-h1 font-bold">Thanh toán phí hội viên</h1>
      <Link className="text-primary underline" to={`/business/memberships/${id}`}>
        Về hội viên
      </Link>
      <Alert>
        Quay về từ nhà cung cấp chưa xác nhận thanh toán. Trạng thái thanh toán và hội viên lấy từ
        backend.
      </Alert>
      {state.error ? (
        <Alert tone="danger">
          {state.error.code === 'PAYER_ON_HOLD'
            ? 'Doanh nghiệp đang bị quản trị nền tảng đình chỉ nên chưa thể bắt đầu thanh toán mới.'
            : state.error.code === 'TENANT_ON_HOLD'
              ? 'Hiệp hội đang tạm đình chỉ nên chưa thể bắt đầu thanh toán mới.'
              : state.error.code === 'PAYMENT_ACTIVITY_UNAVAILABLE'
                ? 'Chưa kiểm tra được trạng thái hoạt động. Vui lòng thử lại sau.'
                : `${state.error.message} Tải lại trạng thái trước khi tiếp tục.`}
        </Alert>
      ) : null}
      {suspended ? (
        <Alert tone="warning">
          Doanh nghiệp đang bị đình chỉ nên chưa thể bắt đầu thanh toán mới. Khoản đã thanh toán
          trước đó vẫn được ghi nhận và gói sẽ được kích hoạt khi doanh nghiệp được khôi phục.
        </Alert>
      ) : null}
      {state.busy ? <p role="status">Đang kiểm tra…</p> : null}
      <Button disabled={state.busy} onClick={() => void experience.reload(state.page)}>
        Tải lại trạng thái
      </Button>
      {state.member ? (
        <RecordPanel title="Nghĩa vụ hội viên">
          <RecordFacts
            value={state.member}
            fields={{
              status: 'Trạng thái hội viên',
              billingInvoiceId: 'Hóa đơn',
              startsAt: 'Bắt đầu',
              endsAt: 'Kết thúc',
            }}
          />
          {!state.member.billingInvoiceId ? (
            <Alert>
              Chưa có hóa đơn. Nếu hội viên đang chờ phí, liên hệ hiệp hội; trạng thái này không xác
              nhận miễn phí.
            </Alert>
          ) : null}
          {state.member.status === 'PENDING_FEE' &&
          state.member.billingInvoiceId &&
          !state.attempt &&
          !suspended ? (
            <Button disabled={state.busy || !!state.error} onClick={() => void experience.launch()}>
              Bắt đầu thanh toán
            </Button>
          ) : null}
        </RecordPanel>
      ) : null}
      {state.attempt ? (
        <RecordPanel title="Yêu cầu thanh toán">
          <RecordFacts
            value={state.attempt}
            fields={{ clientRequestId: 'Mã yêu cầu', paymentIntentId: 'Mã thanh toán' }}
          />
          {!state.attempt.paymentIntentId ? (
            <>
              <Alert>
                Chưa nhận được kết quả. Khôi phục dùng cùng mã yêu cầu để tránh tạo giao dịch mới.
              </Alert>
              <Button
                disabled={state.busy || suspended}
                onClick={() => void experience.launch(true)}
              >
                Khôi phục cùng yêu cầu
              </Button>
            </>
          ) : (
            <Button disabled={state.busy} onClick={() => void experience.refresh()}>
              Kiểm tra với nhà cung cấp
            </Button>
          )}
          {payUrl && !suspended ? (
            <a className="my-4 block text-primary underline" href={payUrl} rel="noreferrer">
              Mở trang thanh toán của nhà cung cấp
            </a>
          ) : null}
          {state.result ? (
            <>
              <RecordFacts
                value={row(state.result.intent)}
                fields={{
                  status: 'Trạng thái thanh toán',
                  requestedAmount: 'Số tiền',
                  expiresAt: 'Hết hạn',
                }}
              />
              <RecordFacts
                value={row(state.result.invoice)}
                fields={{
                  status: 'Hóa đơn',
                  totalAmount: 'Tổng',
                  paidAmount: 'Đã trả',
                  remainingAmount: 'Còn lại',
                }}
              />
            </>
          ) : null}
        </RecordPanel>
      ) : null}
      <RecordPanel title="Giao dịch">
        {state.transactions.length === 0 ? (
          <p>Chưa có giao dịch.</p>
        ) : (
          state.transactions.map((r) => (
            <div
              key={text(r, 'paymentTransactionId')}
              className="space-y-3 border-t border-border py-4"
            >
              <RecordFacts
                value={r}
                fields={{
                  transactionType: 'Loại',
                  amount: 'Số tiền',
                  status: 'Trạng thái',
                  occurredAt: 'Thời gian',
                }}
              />
              {state.member?.billingInvoiceId &&
              !state.receipts.some(
                (receipt) => receipt.paymentTransactionId === r.paymentTransactionId,
              ) ? (
                <ReceiptIssueButton
                  invoiceId={String(state.member.billingInvoiceId)}
                  transaction={r}
                  scope={scope}
                  disabled={state.busy || !!state.error}
                  onIssued={() => void experience.reload(state.page)}
                />
              ) : null}
            </div>
          ))
        )}
        <PageControls
          page={state.page}
          total={state.total}
          onPage={(p) => void experience.reload(p)}
          disabled={state.busy}
        />
      </RecordPanel>
      <RecordPanel title="Biên nhận">
        {state.receipts.length === 0 ? (
          <p>Chưa có biên nhận.</p>
        ) : (
          state.receipts.map((r) => (
            <div key={text(r, 'receiptId')} className="space-y-3 border-t border-border py-4">
              <RecordFacts
                value={r}
                fields={{ receiptNumber: 'Số biên nhận', issuedAt: 'Phát hành' }}
              />
              <FinancialRecordDetails kind="receipts" id={text(r, 'receiptId')} scope={scope} />
            </div>
          ))
        )}
        <p className="text-fg-muted">API trả metadata; chưa có tải tệp biên nhận.</p>
      </RecordPanel>
    </div>
  );
}
