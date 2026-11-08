import { Link } from 'react-router';
import { useCallback } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock, Panel } from '@/shared/ui';
import { TermSummary, platformApi } from '@/features/platform';
import type { Subscription } from '@/features/platform';

export function SupportSubscriptionDetail({
  tenantId,
  subscriptionId,
}: {
  tenantId: string;
  subscriptionId: string;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      platformApi.adminSubscription<Subscription>(tenantId, subscriptionId, signal),
    [tenantId, subscriptionId],
  );
  const resource = useAsyncResource(load);
  return (
    <Panel title="Kỳ đăng ký liên quan đến yêu cầu hỗ trợ">
      {resource.status === 'error' ? (
        <ErrorBlock error={resource.error} onRetry={resource.reload} />
      ) : !resource.data ? (
        <LoadingBlock />
      ) : (
        <>
          <TermSummary term={resource.data} />
          {resource.data.billingInvoiceId ? (
            <Link
              className="text-primary underline"
              to={`/admin/finance/invoices/${encodeURIComponent(resource.data.billingInvoiceId)}`}
            >
              Mở hóa đơn của kỳ đăng ký
            </Link>
          ) : null}
        </>
      )}
    </Panel>
  );
}
