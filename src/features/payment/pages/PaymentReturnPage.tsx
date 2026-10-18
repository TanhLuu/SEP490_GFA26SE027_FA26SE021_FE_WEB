import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useCallback } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { apiRequest, billingPath } from '@/core/api';
import { useAuth } from '@/core/auth';
import { Alert, Button, Icon, PageHeader, Panel, buttonClassName } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { getErrorMessage } from '@/core/errors';
import { PayOsFacts, type PayOsIntentFacts } from '../components/PayOsFacts';
import { platformTenantPath } from '@/core/api';
import { paymentLifecycleError } from '../model/paymentConfigurationError';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { isGuid } from '@/shared/types/serverRecords';
import { safePaymentReturnPath } from '../model/paymentAttempt';

interface PaymentStatus {
  intent: PayOsIntentFacts & {
    paymentIntentId: string;
    status: string;
    requestedAmount: number;
    providerAmountPaid?: number;
  };
  invoice: {
    invoiceId: string;
    invoiceNumber?: string;
    issuedAt?: string | null;
    dueAt?: string | null;
    status: string;
    remainingAmount: number;
    paidAmount?: number;
    sourceType?: string;
    sourceId?: string;
    tenantId?: string;
  };
}
export function PaymentReturnPage() {
  const { account, accessContext } = useAuth();
  const [search] = useSearchParams();
  const id = search.get('paymentIntentId') ?? '';
  const registrationId = search.get('registrationId') ?? '';
  const returnPath = safePaymentReturnPath(search.get('returnPath'));
  if (account && isGuid(id) && isGuid(registrationId))
    return (
      <Navigate
        replace
        to={`/association-registration/${registrationId}/payment?paymentIntentId=${encodeURIComponent(id)}`}
      />
    );
  if (!account || accessContext.status !== 'resolved' || !accessContext.scopeId || !isGuid(id)) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <PageHeader title="Kết quả thanh toán" description="Thông tin giao dịch PayOS của bạn" />
        <Panel title="Chưa thể tra cứu giao dịch">
          <p className="text-fg-secondary">
            Đường dẫn chưa đủ thông tin hoặc phiên đăng nhập chưa có phạm vi phù hợp. Mở trang của
            bạn để kiểm tra khoản thanh toán.
          </p>
          <Link className={buttonClassName('primary')} to="/app">
            Về trang của tôi
          </Link>
        </Panel>
      </div>
    );
  }
  return (
    <Result
      key={`${account.id}:${accessContext.scopeId}:${id}`}
      returnPath={returnPath}
      id={id}
      scopeType={accessContext.scopeType}
      scopeId={accessContext.scopeId}
    />
  );
}
function Result({
  id,
  scopeType,
  scopeId,
  returnPath,
}: {
  id: string;
  scopeType: string;
  scopeId: string;
  returnPath: string | null;
}) {
  const { pathname } = useLocation();
  const fromCancellation = pathname === '/payment/cancel';
  const path = billingPath(`/api/billing/payment-intents/${encodeURIComponent(id)}`);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const query = { iamScopeType: scopeType, iamScopeId: scopeId };
      await apiRequest(`${path}/refresh`, {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        query,
        signal,
      });
      const result = await apiRequest<PaymentStatus>(path, { authenticated: true, query, signal });
      if (
        result.invoice.status === 'VOID' &&
        result.invoice.sourceType === 'PLATFORM_SUBSCRIPTION' &&
        result.invoice.sourceId &&
        result.invoice.tenantId &&
        scopeType === 'TENANT'
      ) {
        await apiRequest(
          platformTenantPath(
            `/api/tenants/${result.invoice.tenantId}/subscriptions/${result.invoice.sourceId}/reconcile`,
          ),
          {
            method: 'POST',
            authenticated: true,
            replayOnUnauthorized: false,
            signal,
          },
        );
      }
      return result;
    },
    [path, scopeType, scopeId],
  );
  const resource = useAsyncResource(loader);
  const paid = resource.data?.invoice.status === 'PAID';
  const destination =
    returnPath ??
    {
      PLATFORM_SUBSCRIPTION: '/association/subscription',
      MEMBERSHIP_FEE: '/business/payments',
      EVENT_FEE: '/business/community/events',
    }[resource.data?.invoice.sourceType ?? ''] ??
    '/app';
  const loading = resource.status === 'loading';
  const failedCheck = resource.status === 'error';
  const voided = resource.data?.invoice.status === 'VOID';
  const ended = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(resource.data?.intent.status ?? '');
  usePaymentAutoRefresh(resource.reload, { enabled: !paid && !voided, busy: loading });
  const collected =
    !paid &&
    (Number(resource.data?.intent.providerAmountPaid ?? 0) > 0 ||
      Number(resource.data?.invoice.paidAmount ?? 0) > 0);
  if (
    !loading &&
    !failedCheck &&
    voided &&
    resource.data?.invoice.sourceType === 'MEMBERSHIP_FEE' &&
    scopeType === 'COMPANY'
  ) {
    const membershipCheckout =
      returnPath && /^\/business\/payments\/membership\/[^/?#]+$/.test(returnPath)
        ? returnPath
        : '/business/payments';
    return <Navigate replace to={membershipCheckout} state={{ paymentCancelled: true }} />;
  }
  if (
    !loading &&
    !failedCheck &&
    voided &&
    resource.data?.invoice.sourceType === 'PLATFORM_SUBSCRIPTION' &&
    scopeType === 'TENANT'
  )
    return <Navigate replace to="/association/subscription" state={{ paymentCancelled: true }} />;
  const title = failedCheck
    ? 'Chưa kiểm tra được giao dịch'
    : loading
      ? 'Đang kiểm tra thanh toán'
      : paid
        ? 'Thanh toán thành công'
        : voided
          ? 'Hóa đơn đã hủy'
          : collected
            ? 'Cần kiểm tra khoản đã nhận'
            : ended
              ? 'Lần thanh toán đã kết thúc'
              : fromCancellation
                ? 'Bạn đã rời trang thanh toán'
                : 'Thanh toán đang chờ xác nhận';
  const description = paid
    ? 'Đã thanh toán.'
    : voided
      ? 'Bạn không cần thanh toán hóa đơn này. Quay lại để chọn gói hoặc xem yêu cầu của mình.'
      : collected
        ? 'PayOS đã ghi nhận tiền. Yêu cầu được giữ lại để kiểm tra và chưa thể hủy.'
        : ended
          ? 'Yêu cầu thanh toán vẫn được giữ vì chưa xác nhận có thể hủy an toàn. Quay lại để kiểm tra các giao dịch còn mở.'
          : fromCancellation
            ? 'Hóa đơn chưa được xác nhận thanh toán đủ. Bạn có thể quay lại để tiếp tục hoặc hủy yêu cầu mua gói.'
            : 'Chưa xác nhận thanh toán đủ. Hãy kiểm tra lại sau ít phút.';
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageHeader
        title="Kết quả thanh toán"
        description="Theo dõi giao dịch của bạn sau khi quay về từ PayOS."
      />
      <section
        aria-label="Kết quả giao dịch"
        aria-busy={loading}
        className="overflow-hidden rounded-xl border border-border bg-surface shadow-card"
      >
        <div className="flex flex-col items-center gap-4 border-b border-border px-5 py-8 text-center sm:px-8">
          <span
            className={`flex h-16 w-16 items-center justify-center rounded-full ${paid && !failedCheck ? 'bg-success/10 text-success' : failedCheck ? 'bg-danger/10 text-danger' : 'bg-primary-subtle text-primary'}`}
          >
            <Icon
              name={
                loading
                  ? 'refresh'
                  : paid && !failedCheck
                    ? 'check'
                    : voided || ended
                      ? 'close'
                      : 'payments'
              }
              className={`h-8 w-8 ${loading ? 'animate-spin' : ''}`}
            />
          </span>
          <h2 className="text-h2 font-bold text-fg">{title}</h2>
          {loading ? (
            <p role="status" className="text-body text-fg-secondary">
              Đang đối chiếu với hệ thống thanh toán…
            </p>
          ) : !failedCheck ? (
            <p className="max-w-lg text-body text-fg-secondary">{description}</p>
          ) : null}
        </div>
        <div className="space-y-5 p-5 sm:p-8">
          {resource.error ? (
            <Alert tone="danger">
              {paymentLifecycleError(resource.error) ?? getErrorMessage(resource.error)}
            </Alert>
          ) : null}
          {resource.data ? (
            <dl className="grid gap-4 rounded-lg border border-border bg-subtle p-4 sm:grid-cols-2">
              <div>
                <dt className="text-caption text-fg-secondary">
                  {paid ? 'Số tiền giao dịch' : 'Số tiền yêu cầu'}
                </dt>
                <dd className="mt-1 text-title font-semibold">
                  {formatMoney(resource.data.intent.requestedAmount)} đ
                </dd>
              </div>
              <div>
                <dt className="text-caption text-fg-secondary">
                  {voided ? 'Trạng thái hóa đơn' : 'Còn phải thanh toán'}
                </dt>
                <dd className="mt-1 text-title font-semibold">
                  {voided ? 'Đã hủy' : `${formatMoney(resource.data.invoice.remainingAmount)} đ`}
                </dd>
              </div>
            </dl>
          ) : null}
          {resource.data ? (
            <PayOsFacts intent={resource.data.intent} invoice={resource.data.invoice} />
          ) : null}
          {paid && !loading && !failedCheck ? (
            <p className="text-body text-fg-secondary">
              Quyền sử dụng gói hoặc đăng ký sự kiện sẽ được hệ thống cập nhật sau khi ghi nhận
              thanh toán.
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link className={`${buttonClassName('primary')} flex-1`} to={destination}>
              Quay lại trang thanh toán
            </Link>
            <Button
              variant="outline"
              disabled={loading}
              loading={loading}
              onClick={resource.reload}
            >
              Kiểm tra lại thanh toán
            </Button>
          </div>
          <p className="text-caption text-fg-muted">
            Trạng thái được xác minh từ hệ thống. Việc quay về từ PayOS không tự xác nhận đã thanh
            toán hoặc đã hủy hóa đơn.
          </p>
        </div>
      </section>
    </div>
  );
}
