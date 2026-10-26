import { ManagementWorkspace, ManagementGuide } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  Panel,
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
import '../styles/adminPlanDetail.css';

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
    <div className="sa-plan-detail">
      <ManagementWorkspace
        category=""
        icon="sparkles"
        back={
          <Link
            to={platformPaths.plans}
            className="inline-flex items-center gap-2 rounded-md text-body font-medium text-fg-secondary hover:text-primary"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
            Danh sách gói dịch vụ
          </Link>
        }
        header={
          <>
            <PageHeader
              title={plan.name}
              description={plan.description ?? undefined}
              meta={
                <StatusBadge
                  label={plan.status === 'ACTIVE' ? 'Đang bán' : 'Ngừng bán'}
                  tone={plan.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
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
            <ManagementGuide title="Lịch sử cấu hình">
              Mỗi kỳ đăng ký giữ cấu hình đã mua. Đối chiếu phiên bản và thời gian áp dụng trước khi
              chỉnh sửa gói.
            </ManagementGuide>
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
        <p className="sa-plan-history-note">
          {versions.length} phiên bản đã tải · Sắp xếp từ mới nhất đến cũ nhất.
        </p>
        {versions.map((version, index) => (
          <div key={version.planVersionId} className="sa-plan-version" data-latest={index === 0}>
            <Panel
              title={index === 0 ? 'Cấu hình mới nhất' : `Cấu hình trước ${version.versionNo}`}
            >
              <p className="sa-plan-version-number">Phiên bản {version.versionNo}</p>
              <p className="sa-plan-price text-body font-semibold">
                {formatMoney(version.priceAmount)} /{' '}
                {billingPeriodLabel(version.billingPeriod).toLowerCase()}
              </p>
              <p className="mt-2 text-caption text-fg-secondary">
                Đăng ký từ {formatDateTime(version.effectiveFrom)}
                {version.effectiveTo
                  ? ` đến ${formatDateTime(version.effectiveTo)}`
                  : ', chưa đặt ngày ngừng bán'}
              </p>
              <ul className="sa-plan-version-features mt-4 flex flex-col gap-3">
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
              {version.features.some((f) => f.code === 'AI_ACCESS') ? (
                <div className="sa-plan-ai-models mt-3 space-y-2">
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
            </Panel>
          </div>
        ))}
      </ManagementWorkspace>
    </div>
  );
}
