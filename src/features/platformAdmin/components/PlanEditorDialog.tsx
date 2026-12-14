import { toLocalInput, fromLocalInput } from '@/shared/utils/dateTimeInput';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementFormSection } from '@/shared/ui/ManagementWorkspace';
import { isSupportedPaymentAmount } from '@/features/platform';
import { useCallback, useState } from 'react';
import { PlanFeatureFields } from './PlanFeatureFields';

import { Alert, ConfirmDialog, SelectField, TextAreaField, TextField } from '@/shared/ui';
import type {
  AdminPlan,
  BillingPeriod,
  CatalogStatus,
  ImplementedCatalog,
  PlanRequest,
} from '@/features/platform';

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
        expectedPlanVersionId: baseline?.planVersionId ?? null,
      },
    });
  }, [form, baseline, catalog, onSave]);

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
