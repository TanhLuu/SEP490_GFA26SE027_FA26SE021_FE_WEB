import { Link } from 'react-router';
import { platformApi, platformErrorMessage } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  buttonClassName,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
} from '@/shared/ui';
import { PlanVersionPrice } from '../components/PlanVersionSummary';
import { onboardingPaths } from '../onboardingPaths';

/** `/platform-plans`: ACTIVE plans with their currently effective versions. */
export function PlatformPlansPage() {
  const plans = useAsyncResource(platformApi.listPlans);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Gói dịch vụ nền tảng"
        description="Các gói BizConnect dành cho hiệp hội. Giá và quyền lợi của mỗi phiên bản gói được cố định khi phát hành."
        breadcrumbs={[
          { label: 'Đăng ký hiệp hội', to: onboardingPaths.registrations },
          { label: 'Gói dịch vụ' },
        ]}
      />
      {plans.status === 'error' && !plans.data ? (
        <Panel flush>
          <ErrorBlock
            error={plans.error}
            message={platformErrorMessage(plans.error)}
            onRetry={plans.reload}
          />
        </Panel>
      ) : !plans.data ? (
        <Panel flush>
          <LoadingBlock label="Đang tải gói dịch vụ…" />
        </Panel>
      ) : plans.data.length === 0 ? (
        <Panel flush>
          <EmptyBlock
            title="Chưa có gói dịch vụ nào đang mở"
            description="Quản trị nền tảng chưa phát hành gói dịch vụ. Bạn vẫn có thể lưu hồ sơ đăng ký nháp và chọn gói sau."
            action={
              <Link to={onboardingPaths.newRegistration} className={buttonClassName('outline')}>
                Tạo hồ sơ nháp
              </Link>
            }
          />
        </Panel>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {plans.data.map((plan) => {
            const current = plan.versions[0];
            return (
              <li
                key={plan.planId}
                className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
              >
                <div>
                  <p className="text-caption font-semibold tracking-wide text-fg-muted uppercase">
                    {plan.code}
                  </p>
                  <h2 className="text-title text-fg">{plan.name}</h2>
                  {plan.description ? (
                    <p className="mt-1 text-body text-fg-secondary">{plan.description}</p>
                  ) : null}
                </div>
                {current ? (
                  <PlanVersionPrice version={current} />
                ) : (
                  <p className="text-body text-fg-secondary">
                    Gói hiện chưa có phiên bản đang hiệu lực.
                  </p>
                )}
                <div className="mt-auto">
                  <Link
                    to={onboardingPaths.plan(plan.planId)}
                    className={buttonClassName('outline')}
                  >
                    Xem chi tiết
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
