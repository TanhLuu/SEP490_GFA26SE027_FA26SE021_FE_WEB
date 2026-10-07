import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { normalizeError } from '@/core/errors';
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
  const registrationId = registration.associationRegistrationId;
  const key = attemptKey(registrationId);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.initialInvoice(registrationId, signal),
    [registrationId],
  );
  const invoice = useAsyncResource(loader);
  const [storedAttempt, setAttempt] = useState(() => paymentAttempts.current(key));
  const [launch, setLaunch] = useState<PaymentLaunch | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'warning' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const polls = useRef(0);
  const [pollingDone, setPollingDone] = useState(false);

  const status = invoice.data?.invoice.status;
  const paid = status === 'PAID';

  // An authoritative PAID invoice ends the attempt; the provider redirect never does.
  const attempt = paid ? null : storedAttempt;
  useEffect(() => {
    if (paid) paymentAttempts.finish(key);
  }, [paid, key]);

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

  const pay = useSubmitAction((signal, clientRequestId: string) =>
    platformApi.startInitialPayment(registrationId, clientRequestId, signal),
  );

  async function startPayment() {
    setNotice(null);
    // Same logical attempt → same clientRequestId, so a retry can never create a second payment.
    const current = paymentAttempts.begin(key);
    setAttempt(current);
    const result = await pay.run(current.clientRequestId);
    if (result.status === 'skipped') return;
    if (result.status === 'success') {
      const value = result.value;
      setLaunch(value);
      paymentAttempts.recordIntent(key, value.intent.paymentIntentId);
      if (isFailedIntent(value.intent.status)) {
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
      paymentAttempts.finish(key);
      setAttempt(null);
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

  function newAttempt() {
    paymentAttempts.finish(key);
    setAttempt(null);
    setLaunch(null);
    setNotice(null);
  }

  if (invoice.status === 'error' && !invoice.data) {
    return (
      <Panel title="Hóa đơn kỳ đầu" flush>
        <ErrorBlock
          error={invoice.error}
          message={platformErrorMessage(invoice.error, {
            unavailable:
              'Hóa đơn kỳ đầu chưa sẵn sàng hoặc dịch vụ thanh toán tạm thời không khả dụng. Hóa đơn được tạo tự động sau khi hồ sơ được duyệt; vui lòng thử lại sau ít phút.',
            conflict: 'Hồ sơ chưa ở trạng thái được duyệt nên chưa có hóa đơn kỳ đầu.',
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
      {attempt && !paid ? (
        <Alert tone="info" title="Đang chờ xác nhận thanh toán">
          Kết quả chỉ được ghi nhận khi hệ thống thanh toán xác minh giao dịch với nhà cung cấp —
          việc quay lại từ trang thanh toán không có nghĩa là đã thanh toán thành công.
          {pollingDone
            ? ' Chưa ghi nhận kết quả. Bạn có thể kiểm tra lại sau ít phút.'
            : ' Trang đang tự động kiểm tra lại trạng thái hóa đơn.'}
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
              value: formatMoney(detail.invoice.totalAmount, detail.invoice.currency),
            },
            {
              label: 'Đã thanh toán',
              value: formatMoney(detail.invoice.paidAmount, detail.invoice.currency),
            },
            { label: 'Còn lại', value: formatMoney(remaining, detail.invoice.currency) },
            { label: 'Hạn thanh toán', value: formatDate(detail.invoice.dueAt) },
          ]}
        />
        {detail.lines.length > 0 ? (
          <ul className="divide-y divide-border rounded-md border border-border">
            {detail.lines.map((line) => (
              <li key={line.invoiceLineId} className="flex flex-wrap justify-between gap-2 p-3">
                <span className="text-body text-fg">{line.descriptionSnapshot}</span>
                <span className="text-body font-medium text-fg">
                  {formatMoney(line.amount, detail.invoice.currency)}
                </span>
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
        {payable ? (
          <div className="flex flex-wrap gap-3">
            <Button loading={pay.pending} onClick={() => void startPayment()}>
              {attempt ? 'Tiếp tục thanh toán' : 'Thanh toán qua MoMo'}
            </Button>
            {attempt && pollingDone ? (
              <Button variant="outline" disabled={pay.pending} onClick={newAttempt}>
                Bắt đầu lần thanh toán mới
              </Button>
            ) : null}
          </div>
        ) : null}
        {payable ? (
          <p className="text-caption text-fg-muted">
            Bạn sẽ được chuyển tới trang thanh toán của MoMo. Số tiền do hệ thống thanh toán xác
            định.
          </p>
        ) : null}
      </Panel>
      {paid && registration.approvedTenantId ? (
        <Panel title="Khởi tạo hiệp hội">
          <p className="text-body text-fg-secondary">
            Thanh toán kỳ đầu đã được xác nhận. Hệ thống đang khởi tạo hiệp hội và cấp quyền Quản
            trị hiệp hội cho tài khoản của bạn.
          </p>
          <ActivationCheck tenantId={registration.approvedTenantId} />
        </Panel>
      ) : null}
    </>
  );
}

/**
 * `/association-registration/:registrationId/payment`: initial Platform subscription payment of an
 * APPROVED registration. Also the page to come back to after the provider redirect.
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
        description="Thanh toán kỳ đầu của gói dịch vụ để BizConnect khởi tạo hiệp hội của bạn."
        breadcrumbs={[
          { label: 'Đăng ký hiệp hội', to: onboardingPaths.registrations },
          data
            ? { label: data.legalName, to: onboardingPaths.registration(registrationId) }
            : { label: 'Hồ sơ' },
          { label: 'Thanh toán' },
        ]}
      />
      {registration.status === 'error' && !data ? (
        <Panel flush>
          <ErrorBlock
            error={registration.error}
            message={platformErrorMessage(registration.error, {
              notFound: 'Không tìm thấy hồ sơ.',
            })}
            onRetry={registration.reload}
          />
        </Panel>
      ) : !data ? (
        <Panel flush>
          <LoadingBlock />
        </Panel>
      ) : data.status !== 'APPROVED' ? (
        <Alert
          tone="warning"
          title="Chưa thể thanh toán"
          action={
            <Link
              to={onboardingPaths.registration(registrationId)}
              className={buttonClassName('outline')}
            >
              Xem hồ sơ
            </Link>
          }
        >
          Thanh toán kỳ đầu chỉ mở sau khi hồ sơ được Quản trị nền tảng duyệt.
        </Alert>
      ) : (
        <InitialPayment registration={data} />
      )}
    </div>
  );
}
