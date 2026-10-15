import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { platformApi, platformErrorMessage, type PlatformPlanListItem } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Panel,
} from '@/shared/ui';
import { onboardingPaths } from '../onboardingPaths';
import { PlanVersionPrice } from './PlanVersionSummary';
import { PlanVersionBenefits } from './PlanVersionBenefits';
import { PlanDetailsButton } from './PlanDetailsButton';

function PlanChoice({
  plan,
  busy,
  onChoose,
}: {
  plan: PlatformPlanListItem;
  busy: boolean;
  onChoose: (versionId: string) => Promise<void>;
}) {
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const detail = await platformApi.getPlan(plan.planId, signal);
      return { plan: detail, observedAt: Date.now() };
    },
    [plan.planId],
  );
  const details = useAsyncResource(loader);
  const now = details.data?.observedAt ?? 0;
  // List and detail must agree; never offer historical or future versions returned by detail.
  const versions =
    details.data?.plan.status === 'ACTIVE'
      ? (details.data.plan.versions.filter(
          (version) =>
            plan.versions.some((listed) => listed.planVersionId === version.planVersionId) &&
            Date.parse(version.effectiveFrom) <= now &&
            (version.effectiveTo === null || Date.parse(version.effectiveTo) > now),
        ) ?? [])
      : [];
  return (
    <Panel title={plan.name} description={plan.description}>
      {details.status === 'error' ? (
        <ErrorBlock
          error={details.error}
          message={platformErrorMessage(details.error)}
          onRetry={details.reload}
        />
      ) : details.status === 'loading' ? (
        <LoadingBlock label="Đang tải quyền lợi gói…" />
      ) : versions.length === 0 ? (
        <p className="text-body text-fg-secondary">Gói chưa có phiên bản đang mở đăng ký.</p>
      ) : (
        versions.map((version) => (
          <div
            key={version.planVersionId}
            className="space-y-4 border-b border-border pb-4 last:border-0 last:pb-0"
          >
            <PlanVersionPrice version={version} />
            <PlanVersionBenefits version={version} />
            <PlanDetailsButton
              planId={plan.planId}
              planName={plan.name}
              planVersionId={version.planVersionId}
            />
            <Button
              fullWidth
              disabled={busy}
              onClick={() => void onChoose(version.planVersionId)}
              aria-label={`Chọn gói ${plan.name} ${version.versionNo}`}
            >
              {busy ? 'Đang ghi nhận…' : 'Chọn gói và tiếp tục thanh toán'}
            </Button>
          </div>
        ))
      )}
    </Panel>
  );
}

/** Inline catalog for the owned association; selecting a plan does not activate it locally. */
export function InitialPlanSelection({ registrationId }: { registrationId: string }) {
  const navigate = useNavigate();
  const plans = useAsyncResource(platformApi.listPlans);
  const [error, setError] = useState('');
  const { run, pending } = useSubmitAction((signal, versionId: string) =>
    platformApi.selectInitialPlan(registrationId, versionId, signal),
  );
  async function choose(versionId: string) {
    setError('');
    const result = await run(versionId);
    if (result.status === 'success') await navigate(onboardingPaths.payment(registrationId));
    else if (result.status === 'error') setError(platformErrorMessage(result.error));
  }
  const available =
    plans.data?.filter((plan) => plan.status === 'ACTIVE' && plan.versions.length > 0) ?? [];
  return (
    <section aria-labelledby="initial-plan-heading" className="space-y-4">
      <div>
        <h2 id="initial-plan-heading" className="text-title text-fg">
          Chọn gói dịch vụ
        </h2>
        <p className="mt-1 text-body text-fg-secondary">
          Chọn gói phù hợp và thanh toán để kích hoạt hiệp hội.
        </p>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {plans.status === 'error' ? (
        <ErrorBlock
          error={plans.error}
          message={platformErrorMessage(plans.error)}
          onRetry={plans.reload}
        />
      ) : plans.status === 'loading' ? (
        <LoadingBlock label="Đang tải gói dịch vụ…" />
      ) : available.length === 0 ? (
        <EmptyBlock
          title="Chưa có gói đang mở đăng ký"
          description="Liên hệ quản trị nền tảng để được hỗ trợ."
        />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {available.map((plan) => (
            <PlanChoice key={plan.planId} plan={plan} busy={pending} onChoose={choose} />
          ))}
        </div>
      )}
    </section>
  );
}
