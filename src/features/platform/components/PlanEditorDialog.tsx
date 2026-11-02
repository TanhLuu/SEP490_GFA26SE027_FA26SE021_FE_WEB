import { toLocalInput, fromLocalInput } from '@/features/community/model/dateTime';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementFormSection } from '@/shared/ui/ManagementWorkspace';
import { isSupportedPaymentAmount } from '@/features/payment/model/paymentAttempt';
import { useCallback, useMemo, useState } from 'react';
import { aiApi, aiError } from '@/features/aiAdmin/model/contracts';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock } from '@/shared/ui';
import {
  Alert,
  Button,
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

/** AI admission shares: an empty value means the AI server default, never "unlimited". */
const AI_CAPACITY: Record<string, { min: number; max: number; label: string; empty: string }> = {
  AI_CONCURRENT_REQUESTS: { min: 1, max: 16, label: 'Yêu cầu AI chạy cùng lúc', empty: '' },
  AI_RESERVED_SLOTS: {
    min: 0,
    max: 16,
    label: 'Suất AI giữ riêng',
    empty: 'Để trống = 0 (dùng chung).',
  },
  AI_PRIORITY_WEIGHT: { min: 1, max: 10, label: 'Trọng số ưu tiên AI', empty: 'Để trống = 1.' },
};
const AI_DEFAULT_CONCURRENCY = 2;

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
  const [modelToAdd, setModelToAdd] = useState('');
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
  function moveModel(index: number, delta: number) {
    setAiModels((before) => {
      const next = [...before];
      const target = index + delta;
      if (target < 0 || target >= next.length) return before;
      const current = next[index];
      const neighbor = next[target];
      if (!current || !neighbor) return before;
      next[index] = neighbor;
      next[target] = current;
      return next;
    });
  }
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
            const capacity = AI_CAPACITY[q.code];
            if (
              capacity &&
              (!Number.isSafeInteger(limit) || limit < capacity.min || limit > capacity.max)
            )
              next[q.code] =
                `${capacity.label} phải từ ${capacity.min} đến ${capacity.max}, hoặc để trống.`;
            else if (!Number.isSafeInteger(limit) || limit < 0)
              next[q.code] = q.required
                ? 'Nhập số nguyên không âm.'
                : 'Nhập số nguyên không âm hoặc để trống.';
            return { code: q.code, limitValue: limit };
          }),
      }));
    if (
      form.features.AI_ACCESS &&
      form.limits.AI_RESERVED_SLOTS?.trim() &&
      !next.AI_RESERVED_SLOTS
    ) {
      const concurrent = form.limits.AI_CONCURRENT_REQUESTS?.trim()
        ? Number(form.limits.AI_CONCURRENT_REQUESTS)
        : AI_DEFAULT_CONCURRENCY;
      if (Number(form.limits.AI_RESERVED_SLOTS) > concurrent)
        next.AI_RESERVED_SLOTS = `Suất giữ riêng không được lớn hơn số yêu cầu chạy cùng lúc (${concurrent}).`;
    }
    const unchangedLegacy = Boolean(
      plan &&
      baseline &&
      baseline.aiModels == null &&
      aiModels.length === 0 &&
      price === baseline.priceAmount &&
      !form.from &&
      to === baseline.effectiveTo &&
      features
        .map((f) => f.code)
        .sort()
        .join(',') ===
        baseline.features
          .map((f) => f.code)
          .sort()
          .join(',') &&
      features
        .flatMap((f) => f.quotas)
        .every((q) =>
          baseline.quotas.some((b) => b.code === q.code && b.limitValue === q.limitValue),
        ) &&
      features.flatMap((f) => f.quotas).length === baseline.quotas.length,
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
    const unchangedPackage = Boolean(
      baseline &&
      price === baseline.priceAmount &&
      !form.from &&
      to === baseline.effectiveTo &&
      JSON.stringify(aiModels) === JSON.stringify(baseline.aiModels ?? []) &&
      features
        .map((f) => f.code)
        .sort()
        .join(',') ===
        baseline.features
          .map((f) => f.code)
          .sort()
          .join(',') &&
      features
        .flatMap((f) => f.quotas)
        .every((q) =>
          baseline.quotas.some((b) => b.code === q.code && b.limitValue === q.limitValue),
        ) &&
      features.flatMap((f) => f.quotas).length === baseline.quotas.length,
    );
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
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-body font-semibold">Tính năng và hạn mức của gói</legend>
          <p className="text-caption text-fg-secondary">
            Quản lý hội viên cơ bản luôn có trong gói còn hiệu lực. Chọn thêm các nhóm quyền lợi bên
            dưới; mỗi nhóm bao gồm các chức năng liên quan và vẫn áp dụng phân quyền người dùng.
          </p>
          {catalog.features.map((feature) => (
            <div
              key={feature.code}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-colors hover:border-slate-300"
            >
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
                    .map((quota, index, group) => (
                      <div key={quota.code} className="mt-3 rounded-lg border border-border p-3">
                        {quota.groupTitle && group[index - 1]?.groupTitle !== quota.groupTitle ? (
                          <h4 className="mb-2 font-semibold">{quota.groupTitle}</h4>
                        ) : null}
                        <TextField
                          label={quota.inputLabel ?? quota.name}
                          required={quota.required}
                          type="number"
                          min={AI_CAPACITY[quota.code]?.min ?? 0}
                          max={AI_CAPACITY[quota.code]?.max}
                          step="1"
                          value={form.limits[quota.code] ?? ''}
                          hint={
                            quota.required
                              ? quota.description
                              : AI_CAPACITY[quota.code]
                                ? `${quota.description} ${AI_CAPACITY[quota.code]?.empty ?? ''}`.trim()
                                : `${quota.description} Để trống: không giới hạn tại gói; 0: không cho sử dụng thêm.`
                          }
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
        {needsModels ? (
          <fieldset className="space-y-3">
            <legend className="text-body font-semibold">
              Model AI trong gói (theo thứ tự ưu tiên)
            </legend>
            <p className="text-caption text-fg-secondary">
              Chọn ít nhất một model hội thoại. Gói có kết nối B2B cần thêm model embedding. Mỗi
              loại dùng thứ tự ưu tiên riêng; chuyển model khi provider lỗi theo chính sách hệ
              thống.
            </p>
            {providers.status === 'error' ? (
              <ErrorBlock
                error={providers.error}
                message={aiError(providers.error)}
                onRetry={providers.reload}
              />
            ) : null}
            {models.status === 'error' ? (
              <ErrorBlock
                error={models.error}
                message={aiError(models.error)}
                onRetry={models.reload}
              />
            ) : null}
            {providers.status === 'loading' || models.status === 'loading' ? (
              <LoadingBlock />
            ) : null}
            <SelectField
              label="Chọn model hội thoại hoặc embedding"
              value={modelToAdd}
              onChange={(e) => setModelToAdd(e.target.value)}
              options={[
                { value: '', label: 'Chọn model' },
                ...available.map((m) => ({
                  value: m.id,
                  label: `${providers.data?.find((p) => p.id === m.providerId)?.displayName} · ${m.displayName} · ${m.modelKind === 'EMBEDDING' ? 'Embedding' : 'Hội thoại'}`,
                })),
              ]}
            />
            <Button
              variant="outline"
              disabled={busy || !modelToAdd || aiModels.length >= 8}
              onClick={() => {
                const model = available.find((m) => m.id === modelToAdd);
                const provider = providers.data?.find((p) => p.id === model?.providerId);
                if (
                  !model ||
                  !provider ||
                  aiModels.some(
                    (r) => r.providerCode === provider.code && r.modelCode === model.code,
                  )
                )
                  return;
                setAiModels((prev) => [
                  ...prev,
                  { providerCode: provider.code, modelCode: model.code },
                ]);
                setModelToAdd('');
              }}
            >
              Thêm model vào gói
            </Button>
            {aiModels.map((entry, index) => (
              <div
                key={`${entry.providerCode}/${entry.modelCode}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 border border-blue-200">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {entry.providerCode} / {entry.modelCode}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    disabled={busy || index === 0}
                    onClick={() => moveModel(index, -1)}
                  >
                    Lên
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy || index === aiModels.length - 1}
                    onClick={() => moveModel(index, 1)}
                  >
                    Xuống
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => setAiModels((prev) => prev.filter((_, i) => i !== index))}
                  >
                    Bỏ model
                  </Button>
                </div>
              </div>
            ))}
            {errors.aiModels ? (
              <p role="alert" className="text-caption text-fg-secondary">
                {errors.aiModels}
              </p>
            ) : null}
          </fieldset>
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
