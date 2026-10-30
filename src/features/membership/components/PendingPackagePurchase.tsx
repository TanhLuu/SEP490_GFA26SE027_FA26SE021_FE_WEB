import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import {
  membershipCheckout,
  membershipCheckoutError,
  createdMembershipCheckout,
} from '@/features/payment/model/membershipCheckout';
import { apiRequest } from '@/core/api';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { row, text, type Row } from '@/shared/types/records';
import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorBlock,
  StatusBadge,
  buttonClassName,
} from '@/shared/ui';
import { formatMoney, formatDate } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { BILLING_API, billingScope } from '@/features/payment/model/paymentExperience';
import { usePaymentAutoRefresh } from '@/features/payment/model/usePaymentAutoRefresh';

function usePendingInvoice(
  companyId: string,
  invoiceId: string,
  base: string,
  onChanged: () => void,
) {
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  const loader = useCallback(
    async (signal: AbortSignal) => {
      if (!invoiceId) return null;
      const summary = await apiRequest<Row>(
        `${BILLING_API}/invoices/${encodeURIComponent(invoiceId)}/checkout-summary`,
        {
          authenticated: true,
          signal,
          query: billingScope('COMPANY', companyId),
        },
      );
      if (summary.status === 'VOID' || summary.status === 'PAID') {
        await apiRequest(`${base}/reconcile`, {
          method: 'POST',
          authenticated: true,
          replayOnUnauthorized: false,
          signal,
        });
        if (!signal.aborted) changed.current();
      }
      return summary;
    },
    [companyId, invoiceId, base],
  );
  return useAsyncResource(loader);
}

/** A pending purchase is separate from the membership's current paid period. */
export function PendingPackagePurchase({
  companyId,
  membershipId,
  item,
  writable,
  canPay,
  onChanged,
}: {
  companyId: string;
  membershipId: string;
  item: Row;
  writable: boolean;
  canPay: boolean;
  onChanged: () => void;
}) {
  const term = row(item.subscription);
  const { account } = useAuth();
  const offer = row(item.packageVersion);
  const id = typeof term.subscriptionId === 'string' ? term.subscriptionId : '';
  const invoiceId = typeof term.billingInvoiceId === 'string' ? term.billingInvoiceId : '';
  const renewal = term.operation !== 'CHANGE_PLAN' && term.purchaseKind === 'RENEWAL';
  const changing = term.operation === 'CHANGE_PLAN';
  const base = `/company-membership/api/companies/${companyId}/memberships/${membershipId}/package-subscriptions/${id}`;
  const invoice = usePendingInvoice(companyId, invoiceId, base, onChanged);
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);
  const [failure, setFailure] = useState<string>();
  usePaymentAutoRefresh(invoice.reload, {
    enabled: !!invoiceId,
    busy: invoice.status === 'loading' || busy || cancelling,
  });
  const status = text(invoice.data ?? {}, 'status');
  const discount = Number(term.discountAmount ?? 0);
  const price = Number(offer.price);
  const amount =
    typeof invoice.data?.totalAmount === 'number' ? invoice.data.totalAmount : price - discount;
  async function mutate(action: 'cancel' | 'billing-invoice/retry') {
    if (acting.current || !writable) return;
    acting.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      const outcome = await apiRequest(`${base}/${action}`, {
        method: 'POST',
        authenticated: true,
        replayOnUnauthorized: false,
        body: {},
      });
      setCancelling(false);
      if (action === 'billing-invoice/retry') {
        const request = createdMembershipCheckout(outcome);
        if (request) {
          const url = await membershipCheckout(account?.id ?? '', companyId, membershipId, request);
          if (url) {
            window.location.assign(url);
            return;
          }
        }
      }
      changed.current();
    } catch (error) {
      setFailure(getErrorMessage(normalizeError(error)));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }
  async function pay() {
    if (acting.current || !canPay) return;
    acting.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      const url = await membershipCheckout(account?.id ?? '', companyId, membershipId, {
        invoiceId,
        subscriptionId: id,
        expectedAmount: amount,
      });
      if (url) window.location.assign(url);
      else {
        invoice.reload();
        changed.current();
      }
    } catch (error) {
      setFailure(membershipCheckoutError(error));
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      aria-label={renewal ? 'Yêu cầu gia hạn đang chờ' : 'Yêu cầu mua gói đang chờ'}
      className="space-y-4 rounded-xl border border-border bg-subtle p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">
            {changing
              ? 'Đổi gói ngay — chờ thanh toán'
              : renewal
                ? 'Yêu cầu gia hạn đang chờ'
                : 'Yêu cầu mua gói đang chờ'}
          </h3>
          <p className="mt-1 text-body text-fg-secondary">
            {text(offer, 'name')} · {offer.billingCycle === 'YEARLY' ? '12 tháng' : '1 tháng'}
          </p>
        </div>
        <StatusBadge
          label={
            status === 'PAID'
              ? 'Đã thanh toán'
              : status === 'VOID'
                ? 'Đã hủy'
                : !invoiceId
                  ? 'Chưa có hóa đơn'
                  : status === 'ISSUED'
                    ? 'Chờ thanh toán'
                    : 'Đang kiểm tra'
          }
          tone={status === 'PAID' ? 'success' : 'warning'}
        />
      </div>
      <p className="text-body text-fg-secondary">
        {changing
          ? 'Gói mới áp dụng ngay khi xác nhận thanh toán; trước đó gói cũ vẫn hoạt động. Thời gian còn lại không hoàn tiền hoặc quy đổi.'
          : renewal
            ? 'Yêu cầu này gia hạn thêm một kỳ, không thay đổi gói đang sử dụng khi chưa thanh toán.'
            : 'Quyền hội viên được kích hoạt sau khi hệ thống xác nhận đã thanh toán đủ.'}
      </p>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-caption text-fg-muted">Số tiền cần thanh toán</dt>
          <dd className="mt-1 text-title font-semibold">{formatMoney(amount)} đ</dd>
          {discount > 0 ? (
            <p className="text-caption text-fg-secondary">
              {text(term, 'promotionName')} · giảm {formatMoney(discount)} đ
            </p>
          ) : null}
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Tạo yêu cầu lúc</dt>
          <dd className="mt-1">{formatDateTime(text(term, 'createdAt')) || 'Chưa có thông tin'}</dd>
        </div>
        <div>
          <dt className="text-caption text-fg-muted">Hạn thanh toán</dt>
          <dd className="mt-1">{formatDate(text(term, 'dueAt')) || 'Chưa có thông tin'}</dd>
        </div>
      </dl>
      {invoice.status === 'error' ? (
        <ErrorBlock error={invoice.error} onRetry={invoice.reload} />
      ) : null}
      {failure && !cancelling ? <Alert tone="danger">{failure}</Alert> : null}
      {status === 'PAID' ? (
        <Alert>
          Đã nhận tiền. Hệ thống đang cập nhật kỳ gói; nếu hội viên hoặc doanh nghiệp đang tạm
          ngưng, kỳ gói sẽ chờ khôi phục.
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {status === 'ISSUED' && invoice.status === 'success' && canPay ? (
          <Button disabled={busy} onClick={() => void pay()}>
            {renewal ? 'Thanh toán gia hạn' : 'Thanh toán gói'}
          </Button>
        ) : null}
        {!invoiceId ? (
          <Button disabled={!writable || busy} onClick={() => void mutate('billing-invoice/retry')}>
            Thử lại thanh toán
          </Button>
        ) : null}
        {status !== 'PAID' && status !== 'VOID' ? (
          <Button
            variant="outline"
            disabled={!writable || busy}
            onClick={() => {
              setFailure(undefined);
              setCancelling(true);
            }}
          >
            Hủy yêu cầu {renewal ? 'gia hạn' : 'mua gói'}
          </Button>
        ) : null}
        {invoiceId ? (
          <Link
            className={buttonClassName('ghost')}
            to={`/business/payments/membership/${membershipId}`}
          >
            Chi tiết thanh toán
          </Link>
        ) : null}
        {invoiceId ? (
          <Button
            variant="ghost"
            disabled={busy || invoice.status === 'loading'}
            onClick={invoice.reload}
          >
            Kiểm tra trạng thái
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={cancelling}
        title={renewal ? 'Hủy yêu cầu gia hạn?' : 'Hủy yêu cầu mua gói?'}
        description={
          renewal
            ? 'Gói đang sử dụng và thời hạn đã thanh toán được giữ nguyên. Chỉ yêu cầu gia hạn chưa trả tiền bị hủy.'
            : 'Chỉ hủy yêu cầu chưa thanh toán. Khoản đã nhận tiền sẽ không thể hủy.'
        }
        confirmLabel="Xác nhận hủy yêu cầu"
        cancelLabel="Giữ lại yêu cầu"
        busy={busy}
        onCancel={() => setCancelling(false)}
        onConfirm={() => mutate('cancel')}
      >
        {failure ? <Alert tone="danger">{failure}</Alert> : null}
      </ConfirmDialog>
    </section>
  );
}
