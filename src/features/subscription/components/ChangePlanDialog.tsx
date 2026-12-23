import { useCallback, useState } from 'react';
import {
  billingPeriodLabel,
  platformApi,
  platformErrorMessage,
  type PlatformPlanListItem,
} from '@/features/platform';
import { usageApi } from '@/features/tenant';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, ConfirmDialog, ErrorBlock, LoadingBlock, SelectField } from '@/shared/ui';
import { formatVnd } from '@/shared/utils/formatMoney';

const count = (value: number) => value.toLocaleString('vi-VN');

/** The chosen version next to what the association has now; without a running term there is nothing to compare. */
async function loadComparison(
  tenantId: string,
  planId: string,
  versionId: string,
  signal: AbortSignal,
) {
  const optional = <T,>(request: Promise<T>) => request.catch(() => null);
  const [plan, features, quotas, members] = await Promise.all([
    platformApi.getPlan(planId, signal),
    optional(platformApi.featureSettings(tenantId, signal)),
    optional(platformApi.quotasForTenant(tenantId, signal)),
    optional(usageApi.activeMembers(tenantId, signal)),
  ]);
  const version = plan.versions.find((item) => item.planVersionId === versionId);
  if (!version) return { version: null };
  const included = features?.features.filter((feature) => feature.platformEnabled) ?? null;
  const memberLimit = version.quotas.find((quota) => quota.code === 'ACTIVE_MEMBERS')?.limitValue;
  return {
    version,
    lost: included?.filter((now) => !version.features.some((next) => next.code === now.code)) ?? [],
    gained: new Set(
      included
        ? version.features
            .filter((next) => !included.some((now) => now.code === next.code))
            .map((next) => next.code)
        : [],
    ),
    currentLimit: (code: string) => quotas?.quotas.find((quota) => quota.code === code)?.limitValue,
    overMembers:
      members && memberLimit !== undefined && members.usageValue > memberLimit
        ? { used: members.usageValue, limit: memberLimit }
        : null,
  };
}

type Comparison = Awaited<ReturnType<typeof loadComparison>>;

function PlanComparison({ data }: { data: Comparison }) {
  if (!data.version)
    return <Alert tone="warning">Phiên bản gói này không còn bán. Hãy chọn gói khác.</Alert>;
  const { version, lost, gained, currentLimit, overMembers } = data;
  return (
    <div className="flex flex-col gap-3 text-body text-fg-secondary">
      {overMembers ? (
        <Alert tone="warning" title="Số hội viên vượt hạn mức gói này">
          Hiệp hội đang có {count(overMembers.used)} hội viên (tính cả chỗ đang giữ), gói này cho
          tối đa {count(overMembers.limit)}. Hiệp hội sẽ chưa nhận thêm được hội viên mới cho đến
          khi số hội viên thấp hơn mức này.
        </Alert>
      ) : null}
      {lost.length > 0 ? (
        <Alert tone="warning" title="Gói này không có">
          {lost.map((feature) => feature.name).join(', ')}. Hiệp hội sẽ không dùng được các chức
          năng này sau khi đổi gói.
        </Alert>
      ) : null}
      <section>
        <h3 className="mb-1 font-medium text-fg">Quyền lợi</h3>
        <ul className="list-disc pl-5">
          {version.features.map((feature) => (
            <li key={feature.code}>
              {feature.name}
              {gained.has(feature.code) ? ' (mới có thêm)' : ''}
            </li>
          ))}
        </ul>
      </section>
      {version.quotas.length > 0 ? (
        <section>
          <h3 className="mb-1 font-medium text-fg">Hạn mức</h3>
          <ul className="list-disc pl-5">
            {version.quotas.map((quota) => {
              const now = currentLimit(quota.code);
              return (
                <li key={quota.code}>
                  {quota.name}: {count(quota.limitValue)} {quota.unit}
                  {now !== undefined && now !== quota.limitValue ? ` (hiện tại ${count(now)})` : ''}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Choose another plan on sale and see its benefits and limits before asking for it. */
export function ChangePlanDialog({
  tenantId,
  plans,
  currentVersionId,
  expired,
  busy,
  onCancel,
  onConfirm,
}: {
  tenantId: string;
  plans: readonly PlatformPlanListItem[];
  currentVersionId: string | undefined;
  expired: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (planVersionId: string) => void;
}) {
  const [target, setTarget] = useState<{ planId: string; versionId: string } | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const options = plans.flatMap((plan) =>
    plan.versions
      .filter((version) => version.planVersionId !== currentVersionId)
      .map((version) => ({
        planId: plan.planId,
        value: version.planVersionId,
        label: `${plan.name} · ${formatVnd(version.priceAmount)} / ${billingPeriodLabel(version.billingPeriod).toLowerCase()}`,
      })),
  );
  const load = useCallback(
    (signal: AbortSignal) =>
      target
        ? loadComparison(tenantId, target.planId, target.versionId, signal)
        : Promise.resolve(null),
    [tenantId, target],
  );
  const comparison = useAsyncResource(load);

  return (
    <ConfirmDialog
      open
      title={expired ? 'Chọn gói khác' : 'Đổi gói ngay sau thanh toán'}
      description={
        expired
          ? 'Gói cũ đã hết hạn. Gói mới bắt đầu một chu kỳ đầy đủ khi hệ thống xác nhận thanh toán. Nếu chưa thanh toán hoặc hủy yêu cầu, gói vẫn ở trạng thái hết hạn.'
          : 'Khi thanh toán thành công, gói hiện tại sẽ kết thúc ngay. Thời gian sử dụng còn lại không được hoàn tiền hoặc chuyển sang gói mới. Gói mới bắt đầu một chu kỳ đầy đủ khi hệ thống xác nhận thanh toán; thanh toán chưa thành công thì gói cũ vẫn hoạt động.'
      }
      confirmLabel={expired ? 'Xác nhận chọn gói' : 'Xác nhận đổi gói ngay'}
      confirmVariant="primary"
      busy={busy}
      confirmDisabled={target !== null && !comparison.data?.version}
      onCancel={onCancel}
      onConfirm={() => {
        if (target) onConfirm(target.versionId);
        else setFieldError('Chọn gói muốn chuyển sang.');
      }}
    >
      {options.length === 0 ? (
        <Alert tone="info">Không có gói phù hợp đang bán.</Alert>
      ) : (
        <SelectField
          label="Gói muốn chuyển sang"
          name="targetPlanVersion"
          required
          placeholder="Chọn…"
          options={options.map(({ value, label }) => ({ value, label }))}
          value={target?.versionId ?? ''}
          onChange={(event) => {
            const chosen = options.find((option) => option.value === event.target.value);
            setTarget(chosen ? { planId: chosen.planId, versionId: chosen.value } : null);
            setFieldError(undefined);
          }}
          error={fieldError}
        />
      )}
      {!target ? null : comparison.status === 'error' ? (
        <ErrorBlock
          error={comparison.error}
          message={platformErrorMessage(comparison.error)}
          onRetry={comparison.reload}
        />
      ) : comparison.data ? (
        <PlanComparison data={comparison.data} />
      ) : (
        <LoadingBlock rows={2} label="Đang tải quyền lợi gói…" />
      )}
    </ConfirmDialog>
  );
}
