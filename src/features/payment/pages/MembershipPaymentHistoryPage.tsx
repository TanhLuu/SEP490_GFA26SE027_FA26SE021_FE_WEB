import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { row, text, type Row } from '@/shared/types/records';
import { Button, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { PayerInvoiceDetails } from '../components/PayerInvoiceDetails';

/** Purchase history is independent of the current checkout, including cancelled and older paid purchases. */
export function MembershipPaymentHistoryPage() {
  const { id = '' } = useParams();
  const { accessContext } = useAuth();
  const companyId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [expanded, setExpanded] = useState<string>();
  const loader = useCallback(
    async (signal: AbortSignal) => {
      if (!companyId) return null;
      const base = `/company-membership/api/companies/${encodeURIComponent(companyId)}/memberships/${encodeURIComponent(id)}`;
      const options = { authenticated: true, signal };
      const [member, purchases] = await Promise.all([
        apiRequest<Row>(base, options),
        apiRequest<Row[]>(`${base}/package-subscriptions`, options),
      ]);
      return { member, purchases };
    },
    [companyId, id],
  );
  const history = useAsyncResource(loader);
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <PageHeader
        title="Lịch sử thanh toán"
        description="Các lần mua gói hội viên và giao dịch PayOS được lưu trên hệ thống."
        breadcrumbs={[
          { label: 'Lịch sử giao dịch', to: '/business/payments' },
          { label: 'Lịch sử thanh toán' },
        ]}
        actions={
          <Button
            variant="outline"
            disabled={history.status === 'loading'}
            onClick={history.reload}
          >
            Tải lại lịch sử
          </Button>
        }
      />
      {history.status === 'error' ? (
        <ErrorBlock error={history.error} onRetry={history.reload} />
      ) : null}
      {!history.data && history.status === 'loading' ? <LoadingBlock /> : null}
      {history.data ? (
        <Panel title="Các lần mua gói">
          <p className="font-medium">
            <EntityName kind="tenant" id={text(history.data.member, 'tenantId')} />
          </p>
          {history.data.purchases.length === 0 ? <p>Chưa có lần mua gói nào.</p> : null}
          {history.data.purchases.map((purchase) => {
            const term = row(purchase.subscription);
            const offer = row(purchase.packageVersion);
            const subscriptionId = text(term, 'subscriptionId');
            const invoiceId = text(term, 'billingInvoiceId');
            const status = text(term, 'status');
            return (
              <article key={subscriptionId} className="space-y-4 border-t border-border py-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{text(offer, 'name')}</h2>
                    <p className="text-caption text-fg-muted">
                      Đăng ký {formatDateTime(text(term, 'createdAt'))}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-semibold">
                      {formatMoney(Number(offer.price) - Number(term.discountAmount ?? 0))} đ
                    </p>
                    <p>
                      {status === 'PAID'
                        ? 'Đã kích hoạt gói'
                        : status === 'VOID'
                          ? 'Đã hủy yêu cầu mua'
                          : 'Chờ xác nhận và kích hoạt'}
                    </p>
                  </div>
                </div>
                {term.startsAt ? (
                  <p>
                    Thời hạn: {formatDateTime(text(term, 'startsAt'))} –{' '}
                    {formatDateTime(text(term, 'endsAt'))}
                  </p>
                ) : null}
                {invoiceId ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setExpanded(expanded === subscriptionId ? undefined : subscriptionId)
                    }
                  >
                    {expanded === subscriptionId ? 'Thu gọn chi tiết' : 'Xem hóa đơn và giao dịch'}
                  </Button>
                ) : (
                  <p>Chưa phát hành hóa đơn.</p>
                )}
                {expanded === subscriptionId && invoiceId && companyId ? (
                  <PayerInvoiceDetails
                    key={invoiceId}
                    invoiceId={invoiceId}
                    companyId={companyId}
                  />
                ) : null}
              </article>
            );
          })}
        </Panel>
      ) : null}
      <Link className="text-primary underline" to={`/business/payments/membership/${id}`}>
        Quản lý gói và thanh toán
      </Link>
    </div>
  );
}
