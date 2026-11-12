import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Icon, buttonClassName, type IconName } from '@/shared/ui';
import { tenantChangeApi } from '@/features/platform';
import { payoutAccountApi } from '@/features/payment';
import { platformPaths } from '../platformPaths';

function PendingItem({
  icon,
  count,
  title,
  description,
  to,
}: {
  icon: IconName;
  count: number;
  title: string;
  description: string;
  to: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-primary">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="sa-attention-label">{title}</p>
        <p className="sa-attention-value">{count}</p>
        <p className="sa-attention-description" title={description}>
          {description}
        </p>
      </div>
      <Link to={to} className={buttonClassName('outline')}>
        Duyệt ngay
      </Link>
    </li>
  );
}

/**
 * Association change requests and receiving accounts waiting for a Super Admin decision. Hidden when
 * none are waiting.
 */
export function PendingApprovalsPanel() {
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.queue(null, 'SUBMITTED', signal),
    [],
  );
  const tenants = useAsyncResource(loader);
  const payoutLoader = useCallback(
    (signal: AbortSignal) =>
      payoutAccountApi.payoutRequests<unknown[]>({ status: 'PENDING' }, signal),
    [],
  );
  const payouts = useAsyncResource(payoutLoader);
  const tenantCount = tenants.data?.length ?? 0;
  const payoutCount = payouts.data?.length ?? 0;
  if (tenantCount === 0 && payoutCount === 0) return null;
  return (
    <section
      aria-labelledby="pending-approvals-heading"
      className="sa-dashboard-attention overflow-hidden rounded-xl border border-warning bg-surface shadow-card"
    >
      <div className="border-b border-border p-5">
        <h2 id="pending-approvals-heading" className="text-title font-semibold text-fg">
          Cần xử lý
        </h2>
        <p className="mt-1 text-body text-fg-secondary">
          Thông tin đã xác minh chỉ thay đổi sau khi bạn duyệt.
        </p>
      </div>
      <ul className="divide-y divide-border">
        {tenantCount > 0 ? (
          <PendingItem
            icon="association"
            count={tenantCount}
            title="yêu cầu thay đổi thông tin hiệp hội"
            description={
              tenantCount === 1
                ? `${tenants.data?.[0]?.tenantName ?? 'Một hiệp hội'} đề nghị thay đổi thông tin.`
                : 'Hiệp hội đề nghị đổi tên, liên hệ hoặc địa chỉ.'
            }
            to={
              tenantCount === 1 && tenants.data?.[0]
                ? `${platformPaths.tenant(tenants.data[0].request.tenantId)}?tab=changes`
                : platformPaths.tenants
            }
          />
        ) : null}
        {payoutCount > 0 ? (
          <PendingItem
            icon="payments"
            count={payoutCount}
            title="tài khoản nhận tiền chờ duyệt"
            description="Hiệp hội chỉ nhận tiền vào tài khoản đã được duyệt."
            to={platformPaths.payoutRequests}
          />
        ) : null}
      </ul>
    </section>
  );
}
