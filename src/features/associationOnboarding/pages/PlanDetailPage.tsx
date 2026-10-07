import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { platformApi, platformErrorMessage, type PlanVersionDetail } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  buttonClassName,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { PlanVersionPrice } from '../components/PlanVersionSummary';
import { onboardingPaths } from '../onboardingPaths';

function isSelectable(version: PlanVersionDetail, now = Date.now()): boolean {
  return (
    Date.parse(version.effectiveFrom) <= now &&
    (version.effectiveTo === null || Date.parse(version.effectiveTo) > now)
  );
}

function VersionCard({ version }: { version: PlanVersionDetail }) {
  const selectable = isSelectable(version);
  return (
    <Panel
      title={`Phiên bản ${version.versionNo}`}
      actions={
        selectable ? (
          <StatusBadge label="Đang hiệu lực" tone="success" />
        ) : (
          <StatusBadge label="Ngoài thời gian hiệu lực" tone="neutral" />
        )
      }
    >
      <PlanVersionPrice version={version} />
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-body font-semibold text-fg">Tính năng</h3>
          {version.features.length === 0 ? (
            <p className="mt-1 text-body text-fg-secondary">Phiên bản không khai báo tính năng.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {version.features.map((feature) => (
                <li key={feature.featureId} className="flex items-center justify-between gap-3">
                  <span className="text-body text-fg">{feature.name}</span>
                  <StatusBadge
                    label={feature.isEnabled ? 'Bao gồm' : 'Không bao gồm'}
                    tone={feature.isEnabled ? 'success' : 'neutral'}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="text-body font-semibold text-fg">Hạn mức</h3>
          {version.quotas.length === 0 ? (
            <p className="mt-1 text-body text-fg-secondary">Phiên bản không khai báo hạn mức.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {version.quotas.map((quota) => (
                <li key={quota.quotaId} className="flex items-center justify-between gap-3">
                  <span className="text-body text-fg">{quota.name}</span>
                  <span className="text-body font-medium text-fg">
                    {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {selectable ? (
        <div>
          <Link
            to={`${onboardingPaths.newRegistration}?planVersionId=${encodeURIComponent(version.planVersionId)}`}
            className={buttonClassName('primary')}
          >
            Đăng ký hiệp hội với phiên bản này
          </Link>
        </div>
      ) : null}
    </Panel>
  );
}

/** `/platform-plans/:planId`: immutable versions with their feature and quota snapshots. */
export function PlanDetailPage() {
  const { planId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.getPlan(planId, signal),
    [planId],
  );
  const plan = useAsyncResource(loader);

  const versions = plan.data
    ? [...plan.data.versions].sort((a, b) => b.versionNo - a.versionNo)
    : [];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title={plan.data?.name ?? 'Chi tiết gói dịch vụ'}
        description={plan.data?.description ?? undefined}
        breadcrumbs={[
          { label: 'Gói dịch vụ', to: onboardingPaths.plans },
          { label: plan.data?.name ?? 'Chi tiết' },
        ]}
      />
      {plan.status === 'error' && !plan.data ? (
        <Panel flush>
          <ErrorBlock
            error={plan.error}
            message={platformErrorMessage(plan.error, {
              notFound: 'Gói dịch vụ không tồn tại hoặc không còn được cung cấp.',
            })}
            onRetry={plan.reload}
          />
        </Panel>
      ) : !plan.data ? (
        <Panel flush>
          <LoadingBlock />
        </Panel>
      ) : versions.length === 0 ? (
        <Panel>
          <p className="text-body text-fg-secondary">Gói chưa có phiên bản nào.</p>
        </Panel>
      ) : (
        versions.map((version) => <VersionCard key={version.planVersionId} version={version} />)
      )}
    </div>
  );
}
