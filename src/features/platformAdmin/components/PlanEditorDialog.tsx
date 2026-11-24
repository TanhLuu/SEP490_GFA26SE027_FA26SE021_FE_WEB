import { toLocalInput, fromLocalInput } from '@/shared/utils/dateTimeInput';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementFormSection } from '@/shared/ui/ManagementWorkspace';
import { isSupportedPaymentAmount } from '@/features/platform';
import { useCallback, useMemo, useState } from 'react';
import { aiApi } from '@/features/aiAdmin';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { PlanAiModelsField } from './PlanAiModelsField';
import { PlanFeatureFields } from './PlanFeatureFields';

import { Alert, ConfirmDialog, SelectField, TextAreaField, TextField } from '@/shared/ui';
import type {
  AdminPlan,
  BillingPeriod,
  CatalogStatus,
  ImplementedCatalog,
  PlanRequest,
  PlanVersionDetail,
} from '@/features/platform';

/** Whether the chosen features and limits are exactly those of the configuration being replaced. */
function sameEntitlements(
  features: { code: string; quotas: { code: string; limitValue: number }[] }[],
  baseline: PlanVersionDetail,
) {
  const codes = (items: { code: string }[]) =>
    items
      .map((item) => item.code)
      .sort()
      .join(',');
  const quotas = features.flatMap((f) => f.quotas);
  return (
    codes(features) === codes(baseline.features) &&
    quotas.every((q) =>
      baseline.quotas.some((b) => b.code === q.code && b.limitValue === q.limitValue),
    ) &&
    quotas.length === baseline.quotas.length
  );
}

function localDate(iso: string | null | undefined) {
  if (!iso) return '';
  return toLocalInput(iso);
}

export function PlanEditorDialog({
  plan,
  catalog,
  busy,
  onSave,
  onCancel,
}: {
  plan: AdminPlan | null;
  catalog: ImplementedCatalog;
  busy: boolean;
  onSave: (body: PlanRequest) => Promise<void>;
  onCancel: () => void;
}) {
  // Keep the optimistic concurrency snapshot fixed while the dialog is open.
  const [baseline] = useState(plan?.configuration);
  const [form, setForm] = useState(() => ({
    name: plan?.name ?? '',
    description: plan?.description ?? '',
    status: plan?.status ?? ('ACTIVE' as CatalogStatus),
    price: baseline ? String(baseline.priceAmount) : '',
    period:
      baseline?.billingPeriod ?? catalog.billingPeriods[0]?.code ?? ('MONTHLY' as BillingPeriod),
    from: '',
    to: localDate(baseline?.effectiveTo),
    features: Object.fromEntries(
      catalog.features.map((f) => [
        f.code,
        f.isCore || (baseline?.features.some((item) => item.code === f.code) ?? false),
      ]),
    ),
    limits: Object.fromEntries(
      catalog.quotas.map((q) => [
        q.code,
        String(baseline?.quotas.find((item) => item.code === q.code)?.limitValue ?? ''),
      ]),
    ),
  }));
  const providers = useAsyncResource(aiApi.providers);
  const models = useAsyncResource(aiApi.models);
  const [aiModels, setAiModels] = useState(baseline?.aiModels ?? []);
  const needsModels = catalog.features.some((feature) => {
    const limits = catalog.quotas.filter(
      (quota) => quota.featureCode === feature.code && quota.required,
    );
    return (
      feature.requiresAiModels &&
      form.features[feature.code] &&
      (!limits.length || limits.some((quota) => Number(form.limits[quota.code]) > 0))
    );
  });
  const available = useMemo(
    () =>
      (models.data ?? []).filter(
        (m) =>
          m.isEnabled &&
          (m.modelKind === 'CHAT' || m.modelKind === 'EMBEDDING') &&
          providers.data?.some((p) => p.id === m.providerId && p.isEnabled),
      ),
    [models.data, providers.data],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const unknown =
    baseline?.features.filter((f) => !catalog.features.some((c) => c.code === f.code)) ?? [];

  const save = useCallback(async () => {
    const next: Record<string, string> = {};
    const price = Number(form.price);
    if (!form.name.trim() || form.name.trim().length > 150)
      next.name = 'Nhập tên gói, tối đa 150 ký tự.';
    if (!form.price.trim() || !isSupportedPaymentAmount(price))
      next.price = 'Giá phải là số nguyên từ 1.000 đến 50.000.000 đồng.';
    const from = fromLocalInput(form.from);
    const to = fromLocalInput(form.to);
    if (to && Date.parse(to) <= (from ? Date.parse(from) : Date.now()))
      next.to = 'Ngày kết thúc phải sau ngày áp dụng.';
    if (from && baseline && Date.parse(from) <= Date.parse(baseline.effectiveFrom))
      next.from = 'Ngày áp dụng mới phải sau ngày áp dụng cấu hình hiện tại.';
    for (const quota of catalog.quotas) {
      if (
        quota.required &&
        form.features[quota.featureCode ?? ''] &&
        !form.limits[quota.code]?.trim()
      )
        next[quota.code] = 'Vui lòng nhập số lượt, có thể nhập 0 để tắt.';
    }
    const features = catalog.features
      .filter((f) => f.isCore || form.features[f.code])
      .map((f) => ({
        code: f.code,
        quotas: catalog.quotas
          .filter((q) => q.featureCode === f.code && form.limits[q.code]?.trim())
          .map((q) => {
            const limit = Number(form.limits[q.code]);
            if (!Number.isSafeInteger(limit) || limit < 0)
              next[q.code] = q.required
                ? 'Nhập số nguyên không âm.'
                : 'Nhập số nguyên không âm hoặc để trống.';
            return { code: q.code, limitValue: limit };
          }),
      }));
    const sameTerms = Boolean(
      baseline &&
      price === baseline.priceAmount &&
      !form.from &&
      to === baseline.effectiveTo &&
      sameEntitlements(features, baseline),
    );
    const unchangedLegacy = Boolean(
      plan && sameTerms && baseline?.aiModels == null && aiModels.length === 0,
    );
    if (
      needsModels &&
      !unchangedLegacy &&
      !aiModels.some((entry) =>
        available.some(
          (m) =>
            m.code === entry.modelCode &&
            m.modelKind === 'CHAT' &&
            providers.data?.some((p) => p.id === m.providerId && p.code === entry.providerCode),
        ),
      )
    )
      next.aiModels = 'Chọn ít nhất một model CHAT cho gói có AI.';
    if (
      form.features.B2B_NETWORKING &&
      !unchangedLegacy &&
      !aiModels.some((entry) =>
        available.some(
          (model) =>
            model.code === entry.modelCode &&
            model.modelKind === 'EMBEDDING' &&
            providers.data?.some(
              (provider) =>
                provider.id === model.providerId && provider.code === entry.providerCode,
            ),
        ),
      )
    )
      next.aiModels = 'Gói có kết nối B2B cần model CHAT và EMBEDDING.';
    const unchangedPackage =
      sameTerms && JSON.stringify(aiModels) === JSON.stringify(baseline?.aiModels ?? []);
    if (
      needsModels &&
      !unchangedPackage &&
      aiModels.some(
        (entry) =>
          !available.some(
            (m) =>
              m.code === entry.modelCode &&
              providers.data?.some((p) => p.code === entry.providerCode && p.id === m.providerId),
          ),
      )
    )
      next.aiModels = 'Model/provider không còn hợp lệ. Tải lại và chọn model đang bật.';
    setErrors(next);
    if (Object.keys(next).length) return;
    await onSave({
      name: form.name.trim(),
      description: form.description.trim() || null,
      status: form.status,
      configuration: {
        priceAmount: price,
        billingPeriod: baseline?.billingPeriod ?? form.period,
        effectiveFrom: from,
        effectiveTo: to,
        features,
        aiModels: unchangedLegacy ? null : needsModels ? aiModels : [],
        expectedPlanVersionId: baseline?.planVersionId ?? null,
      },
    });
  }, [form, baseline, aiModels, plan, catalog, available, providers.data, onSave, needsModels]);

  return (
    <ConfirmDialog
      open
      size="xl"
      title={plan ? 'Sửa gói dịch vụ' : 'Thêm gói dịch vụ'}
      confirmLabel="Lưu gói"
      confirmVariant="primary"
      busy={busy}
      onConfirm={() => void save()}
      onCancel={onCancel}
      description="Cấu hình giá, thời gian, tính năng và hạn mức ngay trong gói."
    >
      <div className="sa-plan-editor">
        <Alert tone="info">
          Thay đổi áp dụng cho đăng ký/gia hạn mới. Hiệp hội đang dùng giữ nguyên quyền lợi đến hết
          kỳ đã mua. Ngừng bán gói không hủy kỳ đang sử dụng.
        </Alert>
        {unknown.length ? (
          <Alert tone="warning">
            Gói có mã tính năng cũ không được hỗ trợ: {unknown.map((f) => f.code).join(', ')}. Khi
            lưu cấu hình mới, các mã này sẽ không được chọn.
          </Alert>
        ) : null}
        <ManagementFormSection title="Thông tin gói">
          <TextField
            label="Tên gói"
            required
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            error={errors.name}
          />
          <TextAreaField
            label="Mô tả"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />
        </ManagementFormSection>
        <ManagementFormSection title="Giá & chu kỳ">
          <TextField
            label="Giá của một chu kỳ"
            type="number"
            min={0}
            step="any"
            required
            value={form.price}
            hint="Giá cho toàn bộ chu kỳ đã chọn; số nguyên từ 1.000 đến 50.000.000 đồng."
            onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
            error={errors.price}
          />
          <SelectField
            label="Chu kỳ sử dụng"
            disabled={Boolean(baseline)}
            options={catalog.billingPeriods.map((p) => ({ value: p.code, label: p.name }))}
            value={form.period}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, period: e.target.value as BillingPeriod }))
            }
          />
          {baseline ? (
            <p className="text-caption text-fg-secondary">
              Chu kỳ của gói đã cố định. Muốn dùng chu kỳ khác, hãy tạo gói mới.
            </p>
          ) : null}
        </ManagementFormSection>
        <ManagementFormSection title="Thời gian nhận đăng ký">
          <TextField
            label="Áp dụng từ"
            type="datetime-local"
            value={form.from}
            hint={
              baseline
                ? `Cấu hình hiện tại bắt đầu ${formatDateTime(baseline.effectiveFrom)}. Để trống: thay đổi áp dụng khi lưu; chỉ sửa tên/trạng thái sẽ giữ ngày cũ.`
                : 'Để trống: bắt đầu nhận đăng ký khi lưu.'
            }
            onChange={(e) => setForm((prev) => ({ ...prev, from: e.target.value }))}
            error={errors.from}
          />
          <TextField
            label="Ngừng bán cấu hình từ"
            type="datetime-local"
            value={form.to}
            hint="Không bắt buộc. Đây là ngày ngừng đăng ký cấu hình này; thời gian sử dụng của hiệp hội tính theo chu kỳ đã mua."
            onChange={(e) => setForm((prev) => ({ ...prev, to: e.target.value }))}
            error={errors.to}
          />
        </ManagementFormSection>
        <PlanFeatureFields
          catalog={catalog}
          features={form.features}
          limits={form.limits}
          errors={errors}
          onToggle={(code, checked) =>
            setForm((prev) => ({ ...prev, features: { ...prev.features, [code]: checked } }))
          }
          onLimit={(code, value) =>
            setForm((prev) => ({ ...prev, limits: { ...prev.limits, [code]: value } }))
          }
        />
        {needsModels ? (
          <PlanAiModelsField
            providers={providers}
            models={models}
            available={available}
            value={aiModels}
            onChange={setAiModels}
            busy={busy}
            error={errors.aiModels}
            autoFill={!plan}
          />
        ) : null}
        <ManagementFormSection title="Trạng thái kinh doanh">
          <SelectField
            label="Trạng thái gói"
            options={[
              { value: 'ACTIVE', label: 'Đang bán' },
              { value: 'INACTIVE', label: 'Ngừng bán' },
            ]}
            value={form.status}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, status: e.target.value as CatalogStatus }))
            }
          />
        </ManagementFormSection>
      </div>
    </ConfirmDialog>
  );
}
