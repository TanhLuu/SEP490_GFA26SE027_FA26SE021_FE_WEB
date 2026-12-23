import { usePaymentAutoRefresh } from '../model/usePaymentAutoRefresh';
import { useCallback } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { platformApi, paymentLifecycleError, safePaymentReturnPath } from '@/features/platform';
import { paymentIntentApi } from '../api/paymentApi';
import { isBusinessAccess, useAuth } from '@/core/auth';
import { Alert, Button, Icon, PageHeader, Panel, buttonClassName } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { getErrorMessage } from '@/core/errors';
import { PayOsFacts, type PayOsIntentFacts } from '../components/PayOsFacts';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { isGuid } from '@/shared/types/serverRecords';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';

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
  // Businesses pay in the mobile app and PayOS returns them here without a Web session.
  if (!account || isBusinessAccess(accessContext)) return <MobilePayerNotice />;
  if (accessContext.status !== 'resolved' || !accessContext.scopeId || !isGuid(id)) {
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
/** PayOS return for a payer without a Web session: the mobile app shows the confirmed result. */
function MobilePayerNotice() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageHeader title="Kết quả thanh toán" description="Thông tin giao dịch PayOS của bạn" />
      <Panel title="Quay lại ứng dụng BizConnect">
        <p className="text-fg-secondary">
          Nếu bạn thanh toán trên ứng dụng BizConnect, hãy quay lại ứng dụng để xem kết quả. Ứng
          dụng tự cập nhật khi PayOS xác nhận giao dịch. Quản trị hiệp hội đăng nhập để kiểm tra
          giao dịch của hiệp hội.
        </p>
        <div className="flex flex-wrap gap-3">
          <a className={buttonClassName('primary')} href={MOBILE_APP_DOWNLOAD_URL} download>
            Tải ứng dụng BizConnect
          </a>
          <Link className={buttonClassName('outline')} to="/login">
            Đăng nhập
          </Link>
        </div>
      </Panel>
    </div>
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
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const query = { iamScopeType: scopeType, iamScopeId: scopeId };
      await paymentIntentApi.refresh(id, query, { signal, replayOnUnauthorized: false });
      const result = await paymentIntentApi.get<PaymentStatus>(id, query, signal);
      if (
        result.invoice.status === 'VOID' &&
        result.invoice.sourceType === 'PLATFORM_SUBSCRIPTION' &&
        result.invoice.sourceId &&
        result.invoice.tenantId &&
        scopeType === 'TENANT'
      ) {
        await platformApi.reconcileSubscription(
          result.invoice.tenantId,
          result.invoice.sourceId,
          signal,
        );
      }
      return result;
    },
    [id, scopeType, scopeId],
  );
  const resource = useAsyncResource(loader);
  const paid = resource.data?.invoice.status === 'PAID';
  const destination =
    returnPath ??
    {
      PLATFORM_SUBSCRIPTION: '/association/subscription',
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
    : voided && collected
      ? 'Hóa đơn đã hủy nhưng PayOS đã nhận tiền. Liên hệ bên nhận tiền để được chuyển trả bên ngoài hệ thống.'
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
