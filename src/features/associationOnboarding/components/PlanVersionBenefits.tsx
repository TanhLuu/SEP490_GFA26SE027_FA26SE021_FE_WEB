import type { PlanVersionDetail } from '@/features/platform';

/** Benefit snapshots from the selected version; no inferred permissions or quotas. */
export function PlanVersionBenefits({ version }: { version: PlanVersionDetail }) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-body font-semibold text-fg">Quyền lợi</h3>
        {version.features.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-body text-fg-secondary">
            {version.features.map((feature) => (
              <li key={feature.featureId}>{feature.name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-body text-fg-secondary">Chưa có quyền lợi bổ sung.</p>
        )}
      </div>
      <div>
        <h3 className="text-body font-semibold text-fg">Hạn mức</h3>
        {version.quotas.length ? (
          <ul className="mt-2 space-y-1 text-body text-fg-secondary">
            {version.quotas.map((quota) => (
              <li key={quota.quotaId}>
                {quota.name}: {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body text-fg-secondary">Gói chưa khai báo hạn mức.</p>
        )}
      </div>
      {version.aiModels?.length ? (
        <div>
          <h3 className="text-body font-semibold text-fg">Model AI theo thứ tự ưu tiên</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-body text-fg-secondary">
            {version.aiModels.map((model) => (
              <li key={`${model.providerCode}/${model.modelCode}`}>{model.modelCode}</li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
