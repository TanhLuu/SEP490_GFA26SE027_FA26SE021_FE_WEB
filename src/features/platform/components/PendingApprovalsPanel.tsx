import { useCallback } from 'react';
import { Link } from 'react-router';
import { useVerificationCounts } from '@/features/company/model/useVerificationCases';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { getErrorMessage } from '@/core/errors';
import { ErrorBlock, LoadingBlock, Icon, buttonClassName, type IconName } from '@/shared/ui';
import { tenantChangeApi } from '../model/tenantChangeRequests';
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
 * What waits for a Super Admin decision: company change requests and reverification answers, and
 * association change requests. Hidden only after both reads succeed with nothing waiting.
 */
export function PendingApprovalsPanel() {
  const companies = useVerificationCounts();
  const loader = useCallback(
    (signal: AbortSignal) => tenantChangeApi.queue(null, 'SUBMITTED', signal),
    [],
  );
  const tenants = useAsyncResource(loader);
  const companyError = companies.error;
  const tenantError = tenants.error;
  const loading =
    companies.loading || (!companies.data && !companyError) || tenants.status === 'loading';
  const companyCount = companyError
    ? 0
    : Number(companies.data?.submitted ?? 0) + Number(companies.data?.underReview ?? 0);
  const tenantCount = tenantError ? 0 : (tenants.data?.length ?? 0);
  if (!loading && !companyError && !tenantError && companyCount + tenantCount === 0) return null;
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
      {loading ? <LoadingBlock label="Đang tải hồ sơ cần xử lý…" rows={2} /> : null}
      {companyError ? (
        <ErrorBlock
          error={companyError}
          message={`Chưa tải được hồ sơ doanh nghiệp. ${getErrorMessage(companyError)}`}
          onRetry={companies.reload}
        />
      ) : null}
      {tenantError ? (
        <ErrorBlock
          error={tenantError}
          message={`Chưa tải được yêu cầu của hiệp hội. ${getErrorMessage(tenantError)}`}
          onRetry={tenants.reload}
        />
      ) : null}
      {companyCount + tenantCount > 0 ? (
        <ul className="divide-y divide-border">
          {companyCount > 0 ? (
            <PendingItem
              icon="business"
              count={companyCount}
              title="hồ sơ doanh nghiệp chờ duyệt"
              description="Yêu cầu thay đổi thông tin đã xác minh và hồ sơ xác minh lại đã nộp."
              to="/admin/companies?tab=verification"
            />
          ) : null}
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
        </ul>
      ) : null}
    </section>
  );
}
