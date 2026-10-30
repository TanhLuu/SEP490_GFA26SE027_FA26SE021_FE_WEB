import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PayOsFacts } from '@/features/payment/components/PayOsFacts';
import { normalizeError } from '@/core/errors';
import { usePlatformPaymentChannel } from '@/features/payment/model/usePlatformPaymentChannel';
import { PlatformPaymentChannelInfo } from '@/features/payment/components/PlatformPaymentChannelInfo';
import {
  invoiceStatus,
  isFailedIntent,
  isPayable,
  isSafePayUrl,
  isUnknownOutcome,
  paymentAttempts,
  paymentIntentStatus,
  platformApi,
  platformErrorMessage,
  type AssociationRegistration,
  type PaymentLaunch,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  ConfirmDialog,
  Button,
  buttonClassName,
  DetailList,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { ActivationCheck } from '../components/ActivationCheck';
import { onboardingPaths } from '../onboardingPaths';

/** Bounded polling after returning from the provider: every 5 s, at most 12 times (1 minute). */
const POLL_INTERVAL_MS = 5000;
const POLL_LIMIT = 12;

const attemptKey = (registrationId: string) => `initial:${registrationId}`;

/** Leaves the app for the provider page returned by Billing (HTTPS only). */
function openProviderPage(url: string) {
  window.location.assign(url);
}

function InitialPayment({ registration }: { registration: AssociationRegistration }) {
  const channel = usePlatformPaymentChannel();
  const registrationId = registration.associationRegistrationId;
  const key = attemptKey(registrationId);
  const [search] = useSearchParams();
  const callbackIntent = search.get('paymentIntentId');
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const detail = await platformApi.initialInvoice(registrationId, signal);
      const intentId = callbackIntent ?? paymentAttempts.current(key)?.paymentIntentId;
      const lastIntent =
        intentId && detail.invoice.status !== 'PAID'
          ? await platformApi.refreshInitialPayment(registrationId, intentId, signal)
          : null;
      return {
        ...(lastIntent ? await platformApi.initialInvoice(registrationId, signal) : detail),
        lastIntent,
      };
    },
    [registrationId, key, callbackIntent],
  );
  const invoice = useAsyncResource(loader);
  const [storedAttempt, setAttempt] = useState(() => paymentAttempts.current(key));
  const [launch, setLaunch] = useState<PaymentLaunch | null>(null);
  const navigate = useNavigate();
  const [cancelOpen, setCancelOpen] = useState(false);
  const cancel = useSubmitAction((signal, subscriptionId: string) =>
    platformApi.cancelInitialPayment(registrationId, subscriptionId, signal),
  );
  const [notice, setNotice] = useState<{
    tone: 'warning' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const polls = useRef(0);
  const [pollingDone, setPollingDone] = useState(false);

  const status = invoice.data?.invoice.status;
  const paid = status === 'PAID';

  // An authoritative PAID invoice ends the attempt; the provider redirect never does.
  const lastIntent = invoice.data?.lastIntent;
  const terminal =
    !!lastIntent &&
    isFailedIntent(lastIntent.status) &&
    !(Number(lastIntent.providerAmountPaid) > 0);
  const ended =
    terminal && (!storedAttempt || storedAttempt.paymentIntentId === lastIntent.paymentIntentId);
  const attempt = paid || ended ? null : storedAttempt;
  useEffect(() => {
    if (paid || ended || status === 'VOID') paymentAttempts.finish(key);
    if (status === 'VOID')
      navigate(onboardingPaths.registration(registrationId), { replace: true });
  }, [paid, ended, key, status, navigate, registrationId]);

  // While an attempt is outstanding, re-read the invoice a bounded number of times.
  const reloadInvoice = invoice.reload;
  const invoiceState = invoice.status;
  useEffect(() => {
    if (!attempt || invoiceState !== 'success' || pollingDone) return;
    const timer = window.setTimeout(() => {
      polls.current += 1;
      if (polls.current >= POLL_LIMIT) setPollingDone(true);
      reloadInvoice();
    }, POLL_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [attempt, invoiceState, reloadInvoice, pollingDone]);
  usePaymentAutoRefresh(reloadInvoice, {
    enabled: !!attempt,
    busy: invoiceState === 'loading',
    poll: pollingDone,
  });

  const pay = useSubmitAction((signal, clientRequestId: string) =>
    platformApi.startInitialPayment(registrationId, clientRequestId, signal),
  );

  async function startPayment() {
    setNotice(null);
    // Same logical attempt → same clientRequestId, so a retry can never create a second payment.
    const current = paymentAttempts.begin(key);
    if (!current) {
      setNotice({
        tone: 'danger',
        text: 'Không thể lưu mã yêu cầu thanh toán. Cho phép lưu trữ trên trình duyệt trước khi tiếp tục.',
      });
      return;
    }
    setAttempt(current);
    const result = await pay.run(current.clientRequestId);
    if (result.status === 'skipped') return;
    if (result.status === 'success') {
      const value = result.value;
      setLaunch(value);
      paymentAttempts.recordIntent(key, value.intent.paymentIntentId, value.intent.clientRequestId);
      if (isFailedIntent(value.intent.status) && !(Number(value.intent.providerAmountPaid) > 0)) {
        paymentAttempts.finish(key);
        setAttempt(null);
        setNotice({
          tone: 'warning',
          text: `Lần thanh toán trước đã kết thúc (${paymentIntentStatus(value.intent.status).label.toLowerCase()}). Bạn có thể bắt đầu lần thanh toán mới.`,
        });
        return;
      }
      if (isSafePayUrl(value.payUrl)) {
        openProviderPage(value.payUrl);
        return;
      }
      setNotice({
        tone: 'info',
        text: 'Giao dịch đang được xử lý. Hệ thống sẽ cập nhật khi Billing xác nhận kết quả.',
      });
      polls.current = 0;
      setPollingDone(false);
      invoice.reload();
      return;
    }
    const error = normalizeError(result.error);
    if (error.status === 409) {
      setNotice({
        tone: 'warning',
        text: 'Thanh toán kỳ đầu không còn khả dụng (có thể đã được thanh toán hoặc hiệp hội đã chuyển trạng thái). Dữ liệu đã được tải lại.',
      });
      invoice.reload();
      return;
    }
    if (isUnknownOutcome(error)) {
      // Keep the attempt: retrying reuses the same clientRequestId and returns the same intent.
      setNotice({
        tone: 'warning',
        text: 'Chưa xác định được kết quả khởi tạo thanh toán. Nhấn “Tiếp tục thanh toán” để thử lại an toàn — hệ thống sẽ không tạo thêm giao dịch mới.',
      });
      return;
    }
    setNotice({ tone: 'danger', text: platformErrorMessage(error) });
  }

  if (invoice.status === 'error' && !invoice.data) {
    return (
      <Panel title="Hóa đơn kỳ đầu" flush>
        <ErrorBlock
          error={invoice.error}
          message={platformErrorMessage(invoice.error, {
            unavailable:
              'Hóa đơn kỳ đầu chưa sẵn sàng hoặc dịch vụ thanh toán tạm thời không khả dụng. Hóa đơn được tạo tự động sau khi quản trị hiệp hội chọn gói; vui lòng thử lại sau ít phút.',
            conflict: 'Chưa có gói đăng ký kỳ đầu để tạo hóa đơn.',
          })}
          onRetry={invoice.reload}
        />
      </Panel>
    );
  }
  if (!invoice.data) {
    return (
      <Panel title="Hóa đơn kỳ đầu" flush>
        <LoadingBlock label="Đang tải hóa đơn…" />
      </Panel>
    );
  }

  const detail = invoice.data;
  const meta = invoiceStatus(detail.invoice.status);
  const remaining = Math.max(detail.invoice.totalAmount - detail.invoice.paidAmount, 0);
  const payable = isPayable(detail.invoice.status);

  return (
    <>
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {ended && lastIntent ? (
        <Alert tone="warning">
          Lần thanh toán đã kết thúc ({paymentIntentStatus(lastIntent.status).label.toLowerCase()}).
          Bạn có thể thanh toán lại.
        </Alert>
      ) : null}
      {attempt && !paid ? (
        <Alert tone="info" title="Đang chờ xác nhận thanh toán">
          Kết quả chỉ được ghi nhận khi hệ thống thanh toán xác minh giao dịch với nhà cung cấp —
          việc quay lại từ trang thanh toán không có nghĩa là đã thanh toán thành công.
          {' Trang tự động đồng bộ với PayOS khi đang mở.'}
        </Alert>
      ) : null}
      <Panel
        title="Hóa đơn kỳ đầu"
        actions={
          <Button
            variant="ghost"
            disabled={invoice.status === 'loading'}
            onClick={() => {
              polls.current = 0;
              setPollingDone(false);
              invoice.reload();
            }}
          >
            Kiểm tra lại
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body text-fg-secondary">Số hóa đơn {detail.invoice.invoiceNumber}</p>
          <StatusBadge label={meta.label} tone={meta.tone} />
        </div>
        <DetailList
          items={[
            {
              label: 'Tổng tiền',
              value: formatMoney(detail.invoice.totalAmount),
            },
            {
              label: 'Đã thanh toán',
              value: formatMoney(detail.invoice.paidAmount),
            },
            { label: 'Còn lại', value: formatMoney(remaining) },
            { label: 'Hạn thanh toán', value: formatDate(detail.invoice.dueAt) },
          ]}
        />
        {detail.lines.length > 0 ? (
          <ul className="divide-y divide-border rounded-md border border-border">
            {detail.lines.map((line) => (
              <li key={line.invoiceLineId} className="flex flex-wrap justify-between gap-2 p-3">
                <span className="text-body text-fg">{line.descriptionSnapshot}</span>
                <span className="text-body font-medium text-fg">{formatMoney(line.amount)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {launch ? (
          <p className="text-caption text-fg-muted">
            Giao dịch gần nhất: {paymentIntentStatus(launch.intent.status).label} · tạo lúc{' '}
            {formatDateTime(launch.intent.createdAt)}
          </p>
        ) : null}
        {payable ? <PlatformPaymentChannelInfo resource={channel} /> : null}
        {payable ? (
          <div className="flex flex-wrap gap-3">
            <Button
              loading={pay.pending}
              disabled={
                cancel.pending ||
                (!attempt && (channel.status !== 'success' || !channel.data?.available))
              }
              onClick={() => void startPayment()}
            >
              {attempt
                ? 'Tiếp tục thanh toán'
                : channel.data?.available
                  ? `Thanh toán qua ${channel.data.displayName || channel.data.providerCode}`
                  : 'Thanh toán gói'}
            </Button>
            <Button
              variant="outline"
              disabled={pay.pending || cancel.pending}
              onClick={() => {
                setCancelOpen(true);
              }}
            >
              Hủy kỳ chưa thanh toán
            </Button>
          </div>
        ) : null}
        {payable ? (
          <p className="text-caption text-fg-muted">
            Bạn sẽ được chuyển tới trang thanh toán của kênh nền tảng đang sử dụng. Số tiền do hệ
            thống xác định.
          </p>
        ) : null}
      </Panel>
      {lastIntent ? <PayOsFacts intent={lastIntent} invoice={detail.invoice} /> : null}
      <ConfirmDialog
        open={cancelOpen}
        title="Hủy kỳ gói đầu chưa thanh toán"
        confirmLabel="Hủy kỳ này"
        busy={cancel.pending}
        onCancel={() => setCancelOpen(false)}
        onConfirm={() => {
          void cancel.run(detail.invoice.sourceId).then((result) => {
            if (result.status === 'success') {
              paymentAttempts.finish(key);
              navigate(onboardingPaths.registration(registrationId), { replace: true });
            } else if (result.status === 'error')
              setNotice({ tone: 'danger', text: platformErrorMessage(result.error) });
          });
        }}
        description="Chỉ hủy khi chưa thu tiền. Sau khi hủy, bạn có thể chọn gói khác."
      >
        {notice?.tone === 'danger' ? <Alert tone="danger">{notice.text}</Alert> : null}
      </ConfirmDialog>
      {paid && registration.approvedTenantId ? (
        <Panel title="Khởi tạo hiệp hội">
          <p className="text-body text-fg-secondary">
            Thanh toán kỳ đầu đã được xác nhận. Kiểm tra quyền truy cập sau khi hệ thống cấp quyền
            Quản trị hiệp hội cho tài khoản của bạn.
          </p>
          <ActivationCheck tenantId={registration.approvedTenantId} />
        </Panel>
      ) : null}
    </>
  );
}

/**
 * `/association-registration/:registrationId/payment`: initial Platform subscription payment of an
 * association established by Super Admin. Also the page to come back to after the provider redirect.
 */
export function RegistrationPaymentPage() {
  const { registrationId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getMyRegistration(registrationId, signal),
    [registrationId],
  );
  const registration = useAsyncResource(loader);
  const data = registration.data;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Thanh toán kỳ đầu"
        description="Thanh toán gói dịch vụ để kích hoạt hiệp hội và các quyền lợi đã chọn."
        breadcrumbs={[
          { label: 'Hiệp hội được cấp', to: onboardingPaths.registrations },
          data
            ? { label: data.legalName, to: onboardingPaths.registration(registrationId) }
            : { label: 'Hiệp hội' },
          { label: 'Thanh toán' },
        ]}
      />
      {registration.status === 'error' && !data ? (
        <Panel flush>
          <ErrorBlock
            error={registration.error}
            message={platformErrorMessage(registration.error, {
              notFound: 'Không tìm thấy hiệp hội được cấp.',
            })}
            onRetry={registration.reload}
          />
        </Panel>
      ) : !data ? (
        <Panel flush>
          <LoadingBlock />
        </Panel>
      ) : data.status !== 'ESTABLISHED' || !data.requestedPlanVersion ? (
        <Alert
          tone="warning"
          title="Chưa thể thanh toán"
          action={
            <Link
              to={onboardingPaths.registration(registrationId)}
              className={buttonClassName('outline')}
            >
              Xem hiệp hội
            </Link>
          }
        >
          Thanh toán kỳ đầu chỉ mở sau khi Super Admin tạo hiệp hội và bạn chọn gói.
        </Alert>
      ) : (
        <InitialPayment registration={data} />
      )}
    </div>
  );
}
