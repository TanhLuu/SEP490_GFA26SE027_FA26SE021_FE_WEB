import type { ImplementedCatalog } from '@/features/platform';
import { CheckboxField, TextField } from '@/shared/ui';

/** Feature groups of a plan with the quota inputs of every selected group. */
export function PlanFeatureFields({
  catalog,
  features,
  limits,
  errors,
  onToggle,
  onLimit,
}: {
  catalog: ImplementedCatalog;
  features: Record<string, boolean>;
  limits: Record<string, string>;
  errors: Record<string, string>;
  onToggle: (featureCode: string, checked: boolean) => void;
  onLimit: (quotaCode: string, value: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-body font-semibold">Tính năng và hạn mức của gói</legend>
      <p className="text-caption text-fg-secondary">
        Quản lý hội viên cơ bản và kết nối B2B luôn có trong mọi gói. Chọn thêm các nhóm quyền lợi
        bên dưới; mỗi nhóm bao gồm các chức năng liên quan và vẫn áp dụng phân quyền người dùng.
      </p>
      {catalog.features.map((feature) => (
        <div
          key={feature.code}
          className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-colors hover:border-slate-300"
        >
          <CheckboxField
            label={feature.name}
            description={feature.description}
            checked={feature.isCore || (features[feature.code] ?? false)}
            disabled={feature.isCore}
            onChange={(checked) => onToggle(feature.code, checked)}
          />
          {feature.isCore ? (
            <p className="mt-2 text-caption text-fg-secondary">
              {catalog.quotas.some((q) => q.featureCode === feature.code)
                ? 'Có sẵn trong mọi gói; cấu hình hạn mức bên dưới.'
                : 'Có sẵn trong mọi gói.'}
            </p>
          ) : null}
          {feature.isCore || features[feature.code]
            ? catalog.quotas
                .filter((q) => q.featureCode === feature.code)
                .map((quota) => (
                  <div key={quota.code} className="mt-3 rounded-lg border border-border p-3">
                    {quota.groupTitle ? (
                      <h4 className="mb-2 font-semibold">{quota.groupTitle}</h4>
                    ) : null}
                    <TextField
                      label={quota.inputLabel ?? quota.name}
                      required={quota.required}
                      type="number"
                      min={0}
                      step="1"
                      value={limits[quota.code] ?? ''}
                      hint={
                        quota.required
                          ? quota.description
                          : `${quota.description} Để trống: không giới hạn tại gói; 0: không cho sử dụng thêm.`
                      }
                      onChange={(e) => onLimit(quota.code, e.target.value)}
                      error={errors[quota.code]}
                    />
                  </div>
                ))
            : null}
        </div>
      ))}
    </fieldset>
  );
}
