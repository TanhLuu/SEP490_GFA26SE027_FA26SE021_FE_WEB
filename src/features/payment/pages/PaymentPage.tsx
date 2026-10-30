import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useCompanyStanding } from '@/features/company/model/useCompanyStanding';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { AssociationAvailabilityNotice } from '@/features/tenant/components/AssociationAvailabilityNotice';
import { MembershipPackagePanel } from '@/features/membership/components/MembershipPackagePanel';
import { Alert, Button, ConfirmDialog, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { row, text } from '@/shared/types/records';
import { formatMoney, formatDate } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { getErrorMessage } from '@/core/errors';
import { paymentLifecycleError } from '../model/paymentConfigurationError';
import { PayOsFacts } from '../components/PayOsFacts';
import { FinancialRecordDetails } from '../components/FinancialRecords';
import { PageControls } from '@/shared/ui/RecordView';
import { PaymentExperience, billingScope } from '../model/paymentExperience';
import { membershipCheckout, membershipCheckoutError } from '../model/membershipCheckout';

export function PaymentPage() {
  const [cancelling, setCancelling] = useState(false);
  const [opening, setOpening] = useState(false);
  const acting = useRef(false);
  const [checkoutFailure, setCheckoutFailure] = useState<string>();
  const { id = '' } = useParams();
  const location = useLocation();
  const { account, accessContext } = useAuth();
  const companyId = accessContext.status === 'resolved' ? (accessContext.scopeId ?? '') : '';
  const [experience] = useState(() => new PaymentExperience(account?.id ?? '', companyId, id));
  const state = useSyncExternalStore(experience.subscribe, experience.getSnapshot);
  const { suspended } = useCompanyStanding();
  const member = state.member;
  const invoice = state.invoice ?? {};
  const intent = row(state.result?.intent ?? {});
  const pending = !!member?.paymentPending;
  const needsPackage = !!member && !pending && invoice.status !== 'PAID';
  const providerFunds = Number(intent.providerAmountPaid ?? 0) > 0 && invoice.status !== 'PAID';
  const remaining =
    invoice.remainingAmount ??
    Math.max(0, Number(invoice.totalAmount ?? 0) - Number(invoice.paidAmount ?? 0));
  const canCancel = state.purchase?.status === 'PENDING' && invoice.status !== 'PAID';
  async function pay() {
    if (acting.current || opening || state.busy || suspended || providerFunds) return;
    acting.current = true;
    setOpening(true);
    setCheckoutFailure(undefined);
    try {
      if (state.purchase?.subscriptionId && member?.paymentInvoiceId) {
        const url = await membershipCheckout(account?.id ?? '', companyId, id, {
          subscriptionId: text(state.purchase, 'subscriptionId'),
          invoiceId: text(member, 'paymentInvoiceId'),
          expectedAmount: Number(invoice.totalAmount),
        });
        if (url) {
          window.location.assign(url);
          return;
        }
      } else {
        // Preserve the legacy unpaid membership invoice flow.
        await experience.launch(!!state.attempt);
        const fresh = experience.getSnapshot();
        if (fresh.payUrl && !fresh.error && fresh.invoice?.status === 'ISSUED') {
          const url = new URL(fresh.payUrl);
          if (
            url.protocol === 'https:' &&
            !url.username &&
            !url.password &&
            (url.hostname === 'payos.vn' || url.hostname.endsWith('.payos.vn'))
          ) {
            window.location.assign(url.href);
            return;
          }
        }
      }
      await experience.reload();
    } catch (error) {
      setCheckoutFailure(membershipCheckoutError(error));
    } finally {
      acting.current = false;
      setOpening(false);
    }
  }

  useEffect(() => {
    void experience.reload();
  }, [experience]);
  usePaymentAutoRefresh(
    () => (state.attempt?.paymentIntentId ? experience.refresh() : experience.reload()),
    {
      enabled: pending || state.purchase?.status === 'PENDING',
      busy: state.busy || cancelling || opening,
    },
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Thanh toán phí hội viên"
        description="Chọn gói phù hợp và thanh toán an toàn qua PayOS."
        breadcrumbs={[
          { label: 'Lịch sử giao dịch', to: '/business/payments' },
          { label: 'Gói hội viên' },
        ]}
        actions={
          <Button variant="outline" disabled={state.busy} onClick={() => void experience.reload()}>
            Tải lại trạng thái
          </Button>
        }
      />
      {member ? <ReportSupportProblem area="business" tenantId={text(member, 'tenantId')} /> : null}
      <ol aria-label="Các bước thanh toán" className="grid grid-cols-3 gap-3 text-caption">
        {['Chọn gói', 'Thanh toán', 'Kích hoạt'].map((label, index) => (
          <li
            key={label}
            aria-current={
              (invoice.status === 'PAID' ? index === 2 : pending ? index === 1 : index === 0)
                ? 'step'
                : undefined
            }
            className="rounded-lg border border-border bg-surface px-3 py-3 text-fg-secondary aria-[current=step]:border-primary aria-[current=step]:bg-primary-subtle aria-[current=step]:font-semibold aria-[current=step]:text-primary"
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      {state.notice ? (
        <Alert tone="success">{state.notice}</Alert>
      ) : location.state?.paymentCancelled && needsPackage && !state.busy && !state.error ? (
        <Alert tone="success">Đã hủy yêu cầu mua gói trên PayOS. Bạn có thể chọn gói khác.</Alert>
      ) : null}
      {state.error ? (
        <Alert tone="danger">
          {paymentLifecycleError(state.error) ?? getErrorMessage(state.error)}
        </Alert>
      ) : null}
      {checkoutFailure ? <Alert tone="warning">{checkoutFailure}</Alert> : null}
      {suspended ? (
        <Alert tone="warning">
          Doanh nghiệp đang bị đình chỉ. Bạn vẫn xem được thông tin nhưng chưa thể mua gói hoặc bắt
          đầu thanh toán mới.
        </Alert>
      ) : null}
      {!member && !state.error ? <LoadingBlock rows={3} /> : null}
      {member ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
            <div>
              <p className="text-caption text-fg-muted">Hiệp hội nhận phí</p>
              <h2 className="text-title">
                <EntityName kind="tenant" id={text(member, 'tenantId')} />
              </h2>
              {member.status === 'ACTIVE' ? (
                <p className="mt-1 text-caption text-fg-secondary">
                  {text(member, 'packageName') || 'Gói hội viên hiện tại đang hoạt động'}
                  {member.endsAt ? ` · Đến ${formatDate(String(member.endsAt))}` : ''}
                </p>
              ) : null}
            </div>
            <Link
              className="text-body font-medium text-primary hover:underline"
              to={`/business/memberships/${id}`}
            >
              Thông tin hội viên
            </Link>
          </div>
          <Link
            className="text-primary underline"
            to={`/business/payments/membership/${id}/history`}
          >
            Lịch sử thanh toán
          </Link>
          <AssociationAvailabilityNotice tenantId={text(member, 'tenantId')} />
          {invoice.status === 'PAID' ? (
            <Alert tone="success">
              Đã thanh toán. Hệ thống đang cập nhật quyền sử dụng gói hội viên.
            </Alert>
          ) : null}
          {pending ? (
            <div className="grid items-start gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Panel
                  title={text(state.package ?? {}, 'name') || 'Gói hội viên đã chọn'}
                  description="Thông tin khoản đang chờ thanh toán"
                >
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-caption text-fg-muted">Chu kỳ</dt>
                      <dd className="font-medium">
                        {state.package?.billingCycle === 'MONTHLY'
                          ? 'Hàng tháng'
                          : state.package?.billingCycle === 'YEARLY'
                            ? 'Hàng năm'
                            : 'Theo gói đã chọn'}
                      </dd>
                    </div>
                    {invoice.dueAt ? (
                      <div>
                        <dt className="text-caption text-fg-muted">Thanh toán trước</dt>
                        <dd>{formatDate(String(invoice.dueAt))}</dd>
                      </div>
                    ) : null}
                    {Number(invoice.discountAmount) > 0 ? (
                      <div>
                        <dt className="text-caption text-fg-muted">Ưu đãi</dt>
                        <dd>−{formatMoney(Number(invoice.discountAmount))} đ</dd>
                      </div>
                    ) : null}
                  </dl>
                  <p className="text-body text-fg-secondary">
                    Gói được kích hoạt sau khi hệ thống xác nhận đã nhận đủ tiền.
                  </p>
                  {canCancel ? (
                    <Button
                      variant="ghost"
                      disabled={state.busy || opening || !!state.error}
                      onClick={() => setCancelling(true)}
                    >
                      Hủy yêu cầu mua gói
                    </Button>
                  ) : null}
                </Panel>
              </div>
              <Panel title="Thanh toán">
                <div>
                  <p className="text-caption text-fg-secondary">Số tiền cần trả</p>
                  <p className="text-h2 font-bold text-primary">
                    {formatMoney(Number(remaining))} đ
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-subtle p-3">
                  <p className="font-semibold">PayOS · Chuyển khoản VietQR</p>
                  <p className="mt-1 text-caption text-fg-secondary">
                    Mở trang PayOS để quét QR hoặc chuyển khoản theo hướng dẫn.
                  </p>
                </div>
                {providerFunds ? (
                  <Alert tone="warning">
                    Đã ghi nhận tiền nhưng chưa xác nhận thanh toán đủ. Kiểm tra trạng thái hoặc
                    liên hệ hiệp hội trước khi chuyển thêm.
                  </Alert>
                ) : null}
                {!providerFunds && !suspended ? (
                  <Button
                    disabled={state.busy || opening || !!state.error || invoice.status !== 'ISSUED'}
                    onClick={() => void pay()}
                  >
                    {opening
                      ? 'Đang mở PayOS…'
                      : `${state.attempt ? 'Tiếp tục thanh toán' : 'Thanh toán'} ${formatMoney(Number(remaining))} đ`}
                  </Button>
                ) : null}
                {state.attempt?.paymentIntentId ? (
                  <Button
                    variant="outline"
                    disabled={state.busy}
                    onClick={() => void experience.refresh()}
                  >
                    Kiểm tra thanh toán
                  </Button>
                ) : null}
                {state.busy ? (
                  <p role="status" className="text-caption text-fg-secondary">
                    Đang cập nhật thanh toán…
                  </p>
                ) : null}
              </Panel>
            </div>
          ) : null}
          {needsPackage || (state.purchase?.status === 'PENDING' && !pending) ? (
            <>
              {!state.purchase ? (
                <p className="text-fg-secondary">
                  Bạn chưa có khoản chờ thanh toán. Chọn gói bên dưới để tiếp tục.
                </p>
              ) : null}
              <MembershipPackagePanel
                companyId={companyId}
                membership={member}
                checkout
                onChanged={() => void experience.reload()}
              />
              {canCancel ? (
                <Button
                  variant="ghost"
                  disabled={state.busy || !!state.error}
                  onClick={() => setCancelling(true)}
                >
                  Hủy yêu cầu mua gói
                </Button>
              ) : null}
            </>
          ) : null}
          {Object.keys(intent).length ? (
            <details className="rounded-xl border border-border bg-surface p-5">
              <summary className="cursor-pointer font-semibold">Thông tin đối soát PayOS</summary>
              <PayOsFacts intent={intent} invoice={invoice} />
            </details>
          ) : null}
          {state.transactions.length > 0 || state.receipts.length > 0 ? (
            <details className="rounded-xl border border-border bg-surface p-5">
              <summary className="cursor-pointer font-semibold">Giao dịch và biên nhận</summary>
              <div className="mt-4 space-y-4">
                {state.transactions.map((transaction) => (
                  <div
                    key={text(transaction, 'paymentTransactionId')}
                    className="flex flex-wrap justify-between gap-2 border-t border-border py-3"
                  >
                    <span>{formatDateTime(text(transaction, 'occurredAt'))}</span>
                    <strong>{formatMoney(Number(transaction.amount))} đ</strong>
                  </div>
                ))}
                <PageControls
                  page={state.page}
                  total={state.total}
                  disabled={state.busy}
                  onPage={(page) => void experience.reload(page)}
                />
                {state.receipts.map((receipt) => (
                  <div key={text(receipt, 'receiptId')}>
                    <p>{text(receipt, 'receiptNumber')}</p>
                    <FinancialRecordDetails
                      kind="receipts"
                      id={text(receipt, 'receiptId')}
                      scope={billingScope('COMPANY', companyId)}
                    />
                  </div>
                ))}
              </div>
            </details>
          ) : null}
        </>
      ) : null}
      <ConfirmDialog
        open={cancelling}
        title="Hủy yêu cầu mua gói?"
        description="Hủy khoản chưa thanh toán và chọn lại gói khác. Khoản đã nhận tiền sẽ không thể hủy."
        confirmLabel="Hủy yêu cầu mua gói"
        cancelLabel="Giữ lại"
        busy={state.busy}
        onCancel={() => setCancelling(false)}
        onConfirm={async () => {
          await experience.cancel();
          if (!experience.getSnapshot().error) setCancelling(false);
        }}
      >
        {state.error ? (
          <Alert tone="danger">
            {paymentLifecycleError(state.error) ?? getErrorMessage(state.error)}
          </Alert>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
