import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Check } from 'lucide-react';
import {
  billingPeriodLabel,
  platformApi,
  platformErrorMessage,
  type PlanVersionDetail,
  type PlatformPlanListItem,
} from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, EmptyBlock, ErrorBlock, LoadingBlock } from '@/shared/ui';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { onboardingPaths } from '../onboardingPaths';
import { PlanDetailsButton } from './PlanDetailsButton';

/** Compact summary of one version; the full benefits, quotas and AI models open in the detail dialog. */
function PlanVersionCard({
  planId,
  planName,
  version,
  busy,
  onChoose,
}: {
  planId: string;
  planName: string;
  version: PlanVersionDetail;
  busy: boolean;
  onChoose: (versionId: string) => Promise<void>;
}) {
  const quota = version.quotas[0];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div>
        <p className="text-h3 text-fg">
          {formatMoney(version.priceAmount)}
          <span className="ml-1 text-body font-normal text-fg-secondary">
            / {billingPeriodLabel(version.billingPeriod).toLowerCase()}
          </span>
        </p>
        <p className="text-caption text-fg-muted">
          Phiên bản {version.versionNo} · hiệu lực từ {formatDate(version.effectiveFrom)}
        </p>
      </div>
      <ul className="space-y-1 text-caption text-fg-secondary">
        <li className="flex items-center gap-1.5">
          <Check aria-hidden className="size-4 shrink-0 text-success" />
          {version.features.length} quyền lợi
        </li>
        {quota ? (
          <li className="flex items-center gap-1.5">
            <Check aria-hidden className="size-4 shrink-0 text-success" />
            {quota.name}: {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
          </li>
        ) : null}
      </ul>
      <div className="mt-auto flex gap-2">
        <PlanDetailsButton
          planId={planId}
          planName={planName}
          planVersionId={version.planVersionId}
          label="Xem chi tiết"
          onChoose={() => void onChoose(version.planVersionId)}
          chooseBusy={busy}
        />
        <Button
          className="flex-1"
          disabled={busy}
          onClick={() => void onChoose(version.planVersionId)}
          aria-label={`Chọn gói ${planName} ${version.versionNo}`}
        >
          {busy ? 'Đang ghi nhận…' : 'Chọn gói'}
        </Button>
      </div>
    </div>
  );
}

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
    <section
      aria-label={plan.name}
      className="bizconnect-card flex min-w-0 flex-col rounded-xl border border-border bg-surface p-4 shadow-card"
    >
      <h3 className="text-title text-fg">{plan.name}</h3>
      {plan.description ? (
        <p className="mt-0.5 line-clamp-1 text-caption text-fg-secondary" title={plan.description}>
          {plan.description}
        </p>
      ) : null}
      <div className="mt-3 flex flex-1 flex-col gap-3 border-t border-border pt-3">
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
            <PlanVersionCard
              key={version.planVersionId}
              planId={plan.planId}
              planName={plan.name}
              version={version}
              busy={busy}
              onChoose={onChoose}
            />
          ))
        )}
      </div>
    </section>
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
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {available.map((plan) => (
            <PlanChoice key={plan.planId} plan={plan} busy={pending} onChoose={choose} />
          ))}
        </div>
      )}
    </section>
  );
}
