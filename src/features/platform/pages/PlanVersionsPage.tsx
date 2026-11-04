import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ErrorBlock,
  Icon,
  LoadingBlock,
  Panel,
  PageHeader,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import { PlanEditorDialog } from '../components/PlanEditorDialog';
import type { PlanRequest } from '../model/contracts';
import { billingPeriodLabel } from '../model/labels';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

export function PlanVersionsPage() {
  const { planId = '' } = useParams();
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminPlanDetail(planId, signal),
    [planId],
  );
  const detail = useAsyncResource(loader);
  const catalog = useAsyncResource(platformApi.catalogCapabilities);
  const action = useResourceAction(detail.reload);
  const [editing, setEditing] = useState(false);
  const versions = [...(detail.data?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
  async function save(body: PlanRequest) {
    const result = await action.execute((signal) => platformApi.updatePlan(planId, body, signal), {
      success: 'Đã lưu toàn bộ cấu hình gói.',
    });
    if (result !== undefined) setEditing(false);
  }
  if (!detail.data)
    return (
      <Panel>
        {detail.status === 'error' ? (
          <ErrorBlock error={detail.error} onRetry={detail.reload} />
        ) : (
          <LoadingBlock />
        )}
      </Panel>
    );
  const plan = { ...detail.data, configuration: versions[0] ?? null };
  return (
    <ManagementWorkspace
      className="sa-plan-detail"
      category="Chi tiết gói nền tảng"
      icon="sparkles"
      header={
        <>
          <PageHeader
            title={plan.name}
            description={plan.description ?? undefined}
            breadcrumbs={[{ label: 'Gói dịch vụ', to: platformPaths.plans }, { label: plan.name }]}
            meta={
              <div className="inline-flex shrink-0 items-center gap-2">
                <StatusBadge
                  label={plan.status === 'ACTIVE' ? 'Đang bán' : 'Ngừng bán'}
                  tone={plan.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
                <PlanHistoryTooltip />
              </div>
            }
            actions={
              <Button disabled={!catalog.data} onClick={() => setEditing(true)}>
                Sửa gói
              </Button>
            }
          />
        </>
      }
      feedback={
        <>
          <ActionFeedbackAlert feedback={action.feedback} />
          {catalog.status === 'error' ? (
            <ErrorBlock error={catalog.error} onRetry={catalog.reload} />
          ) : null}
        </>
      }
      aside={
        <>
          <Alert tone="info">
            Kỳ đang sử dụng giữ giá và quyền lợi đã mua đến hết hạn, kể cả khi gói ngừng bán. Lịch
            sử cấu hình dưới đây chỉ để đối chiếu.
          </Alert>
        </>
      }
      dialogs={
        <>
          {editing && catalog.data ? (
            <PlanEditorDialog
              plan={plan}
              catalog={catalog.data}
              busy={action.pending}
              onSave={save}
              onCancel={() => setEditing(false)}
            />
          ) : null}
        </>
      }
    >
      {versions.map((version, index) => (
        <details key={version.planVersionId} className="sa-plan-version" open={index === 0}>
          <summary>
            <span>{index === 0 ? 'Cấu hình mới nhất' : `Cấu hình trước ${version.versionNo}`}</span>
            <span className="text-caption text-fg-secondary">
              {formatMoney(version.priceAmount)} /{' '}
              {billingPeriodLabel(version.billingPeriod).toLowerCase()}
            </span>
            <Icon name="arrowRight" className="h-4 w-4" />
          </summary>
          <div className="sa-plan-version-body">
            <p className="mt-2 text-caption text-fg-secondary">
              Đăng ký từ {formatDateTime(version.effectiveFrom)}
              {version.effectiveTo
                ? ` đến ${formatDateTime(version.effectiveTo)}`
                : ', chưa đặt ngày ngừng bán'}
            </p>
            <ul className="mt-4 flex flex-col gap-3">
              {catalog.data?.features
                .filter(
                  (feature) =>
                    feature.isCore && !version.features.some((f) => f.code === feature.code),
                )
                .map((feature) => (
                  <li key={feature.code} className="rounded-md border border-border p-3">
                    <p className="font-semibold">{feature.name}</p>
                    {catalog.data?.quotas
                      .filter((q) => q.featureCode === feature.code)
                      .map((quota) => (
                        <p key={quota.code} className="text-body text-fg-secondary">
                          {quota.name}:{' '}
                          {version.quotas
                            .find((q) => q.code === quota.code)
                            ?.limitValue?.toLocaleString('vi-VN') ?? 'Không giới hạn'}
                        </p>
                      ))}
                  </li>
                ))}
              {version.features.map((feature) => (
                <li key={feature.featureId} className="rounded-md border border-border p-3">
                  <p className="font-semibold">
                    {catalog.data?.features.find((f) => f.code === feature.code)?.name ??
                      feature.name}
                  </p>
                  {catalog.data?.quotas
                    .filter((q) => q.featureCode === feature.code)
                    .map((quota) => {
                      const value = version.quotas.find((q) => q.code === quota.code)?.limitValue;
                      return (
                        <p key={quota.code} className="text-body text-fg-secondary">
                          {quota.name}:{' '}
                          {value === undefined ? 'Không giới hạn' : value.toLocaleString('vi-VN')}
                        </p>
                      );
                    })}
                </li>
              ))}
            </ul>
            {(version.aiModels?.length ?? 0) > 0 ? (
              <div className="mt-3 space-y-2">
                <p className="font-semibold">Model AI theo thứ tự ưu tiên</p>
                {version.aiModels == null ? (
                  <p className="text-caption text-fg-secondary">
                    Gói cũ chưa có model. Cần cấu hình model trong phiên bản gói mới để cấp quyền
                    AI.
                  </p>
                ) : (
                  version.aiModels.map((m, priority) => (
                    <p
                      key={`${m.providerCode}/${m.modelCode}`}
                      className="text-body text-fg-secondary"
                    >
                      {priority + 1}. {m.providerCode} / {m.modelCode}
                    </p>
                  ))
                )}
                <p className="text-caption text-fg-secondary">
                  Dùng model theo thứ tự; provider lỗi sẽ chuyển model nếu còn hạn mức.
                </p>
              </div>
            ) : null}
            {!version.features.length ? (
              <p className="mt-3 text-body text-fg-secondary">Chưa chọn tính năng.</p>
            ) : null}
          </div>
        </details>
      ))}
    </ManagementWorkspace>
  );
}

function PlanHistoryTooltip() {
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        aria-label="Thông tin lịch sử cấu hình gói"
        aria-describedby="plan-history-tooltip"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="plan-history-tooltip"
        role="tooltip"
        className="pointer-events-none invisible absolute left-1/2 top-full z-50 mt-2 w-72 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-normal text-white opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        Mỗi kỳ đăng ký giữ cấu hình đã mua. Đối chiếu phiên bản và thời gian áp dụng trước khi chỉnh
        sửa gói.
      </span>
    </span>
  );
}
