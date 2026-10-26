import { ReportSupportProblem } from '@/features/platform/components/ReportSupportProblem';
import { useCallback } from 'react';
import { useAuth } from '@/core/auth';
import { Link, useParams } from 'react-router';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { tenantPaths, useTenantId } from '@/features/tenant';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, ErrorBlock, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { TermSummary } from '../components/TermSummary';
import { TermPayment } from '../components/TermPayment';

function Detail({ tenantId, subscriptionId }: { tenantId: string; subscriptionId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.subscription(tenantId, subscriptionId, signal),
    [tenantId, subscriptionId],
  );
  const term = useAsyncResource(loader);
  const { accessContext } = useAuth();
  return (
    <>
      <PageHeader
        title="Chi tiết kỳ đăng ký"
        breadcrumbs={[
          { label: 'Gói & thanh toán', to: tenantPaths.subscription },
          { label: 'Chi tiết kỳ' },
        ]}
        actions={
          <Button variant="outline" onClick={term.reload}>
            Tải lại
          </Button>
        }
      />
      <Panel title="Thông tin kỳ đăng ký">
        {term.status === 'error' ? (
          <ErrorBlock
            error={term.error}
            message={platformErrorMessage(term.error)}
            onRetry={term.reload}
          />
        ) : !term.data ? (
          <LoadingBlock />
        ) : (
          <>
            <TermSummary term={term.data} />
            <ReportSupportProblem
              area="association"
              category="PLATFORM_SUBSCRIPTION"
              relatedId={subscriptionId}
            />
            {term.data.billingInvoiceId &&
            accessContext.status === 'resolved' &&
            accessContext.role === 'ASSOCIATION_ADMIN' ? (
              <Link
                className="text-primary underline"
                to={`/association/billing/subscription-invoices/${term.data.billingInvoiceId}`}
              >
                Xem hóa đơn, biên nhận
              </Link>
            ) : null}
            {term.data.status === 'PENDING_PAYMENT' &&
            accessContext.status === 'resolved' &&
            accessContext.role === 'ASSOCIATION_ADMIN' ? (
              <TermPayment
                key={subscriptionId}
                tenantId={tenantId}
                subscriptionId={subscriptionId}
                onSettled={term.reload}
              />
            ) : null}
          </>
        )}
      </Panel>
    </>
  );
}
export function SubscriptionDetailPage() {
  const tenantId = useTenantId();
  const { subscriptionId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {tenantId ? (
        <Detail
          key={`${tenantId}:${subscriptionId}`}
          tenantId={tenantId}
          subscriptionId={subscriptionId}
        />
      ) : (
        <Alert>Chưa xác định hiệp hội.</Alert>
      )}
    </div>
  );
}
