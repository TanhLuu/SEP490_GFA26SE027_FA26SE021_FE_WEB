import { useState } from 'react';
import {
  Alert,
  CheckboxField,
  ConfirmDialog,
  SelectField,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import type {
  AdminPlan,
  BillingPeriod,
  CatalogStatus,
  ImplementedCatalog,
  PlanRequest,
} from '../model/contracts';

function localDate(iso: string | null | undefined) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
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

  async function save() {
    const next: Record<string, string> = {};
    const price = Number(form.price);
    if (!form.name.trim() || form.name.trim().length > 150)
      next.name = 'Nhập tên gói, tối đa 150 ký tự.';
    if (!form.price.trim() || !Number.isFinite(price) || price < 0)
      next.price = 'Giá phải là số không âm.';
    const from = form.from ? new Date(form.from).toISOString() : null;
    const to = form.to ? new Date(form.to).toISOString() : null;
    if (to && Date.parse(to) <= (from ? Date.parse(from) : Date.now()))
      next.to = 'Ngày kết thúc phải sau ngày áp dụng.';
    if (from && baseline && Date.parse(from) <= Date.parse(baseline.effectiveFrom))
      next.from = 'Ngày áp dụng mới phải sau ngày áp dụng cấu hình hiện tại.';
    const features = catalog.features
      .filter((f) => f.isCore || form.features[f.code])
      .map((f) => ({
        code: f.code,
        quotas: catalog.quotas
          .filter((q) => q.featureCode === f.code && form.limits[q.code]?.trim())
          .map((q) => {
            const limit = Number(form.limits[q.code]);
            if (!Number.isSafeInteger(limit) || limit < 0)
              next[q.code] = 'Nhập số nguyên không âm hoặc để trống.';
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
  }

  return (
    <ConfirmDialog
      open
      title={plan ? 'Sửa gói dịch vụ' : 'Thêm gói dịch vụ'}
      confirmLabel="Lưu gói"
      confirmVariant="primary"
      busy={busy}
      onConfirm={() => void save()}
      onCancel={onCancel}
      description="Cấu hình giá, thời gian, tính năng và hạn mức ngay trong gói."
    >
      <Alert tone="info">
        Thay đổi áp dụng cho đăng ký/gia hạn mới. Hiệp hội đang dùng giữ nguyên quyền lợi đến hết kỳ
        đã mua. Ngừng bán gói không hủy kỳ đang sử dụng.
      </Alert>
      {unknown.length ? (
        <Alert tone="warning">
          Gói có mã tính năng cũ không được hỗ trợ: {unknown.map((f) => f.code).join(', ')}. Khi lưu
          cấu hình mới, các mã này sẽ không được chọn.
        </Alert>
      ) : null}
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
      <TextField
        label="Giá của một chu kỳ"
        type="number"
        min={0}
        step="any"
        required
        value={form.price}
        hint="Giá cho toàn bộ chu kỳ đã chọn."
        onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
        error={errors.price}
      />
      <SelectField
        label="Chu kỳ sử dụng"
        disabled={Boolean(baseline)}
        options={catalog.billingPeriods.map((p) => ({ value: p.code, label: p.name }))}
        value={form.period}
        onChange={(e) => setForm((prev) => ({ ...prev, period: e.target.value as BillingPeriod }))}
      />
      {baseline ? (
        <p className="text-caption text-fg-secondary">
          Chu kỳ của gói đã cố định. Muốn dùng chu kỳ khác, hãy tạo gói mới.
        </p>
      ) : null}
      <TextField
        label="Áp dụng từ"
        type="datetime-local"
        value={form.from}
        hint={
          baseline
            ? `Cấu hình hiện tại bắt đầu ${new Date(baseline.effectiveFrom).toLocaleString('vi-VN')}. Để trống: thay đổi áp dụng khi lưu; chỉ sửa tên/trạng thái sẽ giữ ngày cũ.`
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
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-body font-semibold">Tính năng và hạn mức của gói</legend>
        <p className="text-caption text-fg-secondary">
          Quản lý hội viên cơ bản luôn có trong gói còn hiệu lực. Chọn thêm các nhóm quyền lợi bên
          dưới; mỗi nhóm bao gồm các chức năng liên quan và vẫn áp dụng phân quyền người dùng.
        </p>
        {catalog.features.map((feature) => (
          <div key={feature.code} className="rounded-md border border-border p-3">
            <CheckboxField
              label={feature.name}
              description={feature.description}
              checked={feature.isCore || (form.features[feature.code] ?? false)}
              disabled={feature.isCore}
              onChange={(checked) =>
                setForm((prev) => ({
                  ...prev,
                  features: { ...prev.features, [feature.code]: checked },
                }))
              }
            />
            {feature.isCore ? (
              <p className="mt-2 text-caption text-fg-secondary">
                Có sẵn trong mọi gói; cấu hình hạn mức hội viên bên dưới.
              </p>
            ) : null}
            {feature.isCore || form.features[feature.code]
              ? catalog.quotas
                  .filter((q) => q.featureCode === feature.code)
                  .map((quota) => (
                    <div key={quota.code} className="mt-3">
                      <TextField
                        label={quota.name}
                        type="number"
                        min={0}
                        step="1"
                        value={form.limits[quota.code] ?? ''}
                        hint={`${quota.description} Để trống: không giới hạn; 0: không cho tăng thêm.`}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            limits: { ...prev.limits, [quota.code]: e.target.value },
                          }))
                        }
                        error={errors[quota.code]}
                      />
                    </div>
                  ))
              : null}
          </div>
        ))}
      </fieldset>
      <SelectField
        label="Trạng thái gói"
        options={[
          { value: 'ACTIVE', label: 'Đang bán' },
          { value: 'INACTIVE', label: 'Ngừng bán' },
        ]}
        value={form.status}
        onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as CatalogStatus }))}
      />
    </ConfirmDialog>
  );
}
