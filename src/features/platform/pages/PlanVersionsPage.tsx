import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  CheckboxField,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import { platformApi } from '../api/platformApi';
import { ActionFeedbackAlert } from '../components/ActionFeedbackAlert';
import type {
  BillingPeriod,
  FeatureDefinition,
  PlanVersionDetail,
  QuotaDefinition,
} from '../model/contracts';
import { BILLING_PERIODS, billingPeriodLabel, catalogStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { platformPaths } from '../platformPaths';

function isEffectiveNow(version: PlanVersionDetail, now = Date.now()): boolean {
  return (
    Date.parse(version.effectiveFrom) <= now &&
    (version.effectiveTo === null || Date.parse(version.effectiveTo) > now)
  );
}

function VersionPanel({ version }: { version: PlanVersionDetail }) {
  const effective = isEffectiveNow(version);
  return (
    <li className="flex flex-col gap-3 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body font-semibold text-fg">
          Phiên bản {version.versionNo} · {formatMoney(version.priceAmount, version.currency)} /{' '}
          {billingPeriodLabel(version.billingPeriod).toLowerCase()}
        </p>
        <StatusBadge
          label={effective ? 'Đang hiệu lực' : 'Ngoài thời gian hiệu lực'}
          tone={effective ? 'success' : 'neutral'}
        />
      </div>
      <p className="text-caption text-fg-secondary">
        Hiệu lực từ {formatDateTime(version.effectiveFrom)}
        {version.effectiveTo ? ` đến ${formatDateTime(version.effectiveTo)}` : ' (không thời hạn)'}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-caption font-semibold text-fg-secondary uppercase">Tính năng</p>
          {version.features.length === 0 ? (
            <p className="text-body text-fg-muted">Không có.</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1 text-body">
              {version.features.map((feature) => (
                <li key={feature.featureId}>
                  {feature.name}: {feature.isEnabled ? 'bao gồm' : 'không bao gồm'}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-caption font-semibold text-fg-secondary uppercase">Hạn mức</p>
          {version.quotas.length === 0 ? (
            <p className="text-body text-fg-muted">Không có.</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1 text-body">
              {version.quotas.map((quota) => (
                <li key={quota.quotaId}>
                  {quota.name}: {quota.limitValue.toLocaleString('vi-VN')} {quota.unit}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

interface VersionForm {
  versionNo: string;
  priceAmount: string;
  currency: string;
  billingPeriod: BillingPeriod;
  effectiveFrom: string;
  effectiveTo: string;
  features: Record<string, { included: boolean; isEnabled: boolean }>;
  quotas: Record<string, { included: boolean; limitValue: string }>;
}

function toIso(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function NewVersionForm({
  suggestedVersionNo,
  features,
  quotas,
  busy,
  onCreate,
}: {
  suggestedVersionNo: number;
  features: readonly FeatureDefinition[];
  quotas: readonly QuotaDefinition[];
  busy: boolean;
  onCreate: (body: Parameters<typeof platformApi.createPlanVersion>[1]) => Promise<boolean>;
}) {
  const [form, setForm] = useState<VersionForm>({
    versionNo: String(suggestedVersionNo),
    priceAmount: '',
    currency: 'VND',
    billingPeriod: 'MONTHLY',
    effectiveFrom: '',
    effectiveTo: '',
    features: {},
    quotas: {},
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string | undefined> = {};
    const versionNo = Number(form.versionNo);
    const price = Number(form.priceAmount);
    const from = toIso(form.effectiveFrom);
    const to = toIso(form.effectiveTo);
    if (!Number.isInteger(versionNo) || versionNo <= 0)
      next.versionNo = 'Số phiên bản phải là số nguyên lớn hơn 0.';
    if (form.priceAmount.trim() === '' || !Number.isFinite(price) || price < 0) {
      next.priceAmount = 'Giá phải là số không âm.';
    }
    if (!/^[A-Za-z]{3}$/.test(form.currency.trim()))
      next.currency = 'Mã tiền tệ gồm đúng 3 chữ cái.';
    if (!from) next.effectiveFrom = 'Vui lòng chọn thời điểm bắt đầu hiệu lực.';
    if (from && to && Date.parse(to) <= Date.parse(from)) {
      next.effectiveTo = 'Thời điểm kết thúc phải sau thời điểm bắt đầu.';
    }
    const quotaItems: { quotaId: string; limitValue: number }[] = [];
    for (const [quotaId, value] of Object.entries(form.quotas)) {
      if (!value.included) continue;
      const limit = Number(value.limitValue);
      if (value.limitValue.trim() === '' || !Number.isFinite(limit) || limit < 0) {
        next[`quota-${quotaId}`] = 'Nhập giới hạn là số không âm.';
      } else {
        quotaItems.push({ quotaId, limitValue: limit });
      }
    }
    setErrors(next);
    if (Object.values(next).some(Boolean) || !from) return;
    const created = await onCreate({
      versionNo,
      priceAmount: price,
      currency: form.currency.trim().toUpperCase(),
      billingPeriod: form.billingPeriod,
      effectiveFrom: from,
      effectiveTo: to,
      features: Object.entries(form.features)
        .filter(([, value]) => value.included)
        .map(([featureId, value]) => ({ featureId, isEnabled: value.isEnabled })),
      quotas: quotaItems,
    });
    if (created) {
      setForm((previous) => ({ ...previous, priceAmount: '', effectiveFrom: '', effectiveTo: '' }));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Alert tone="info">
        Phiên bản đã tạo là bất biến: giá, chu kỳ, tính năng và hạn mức không thể sửa. Để thay đổi,
        hãy tạo phiên bản mới.
      </Alert>
      <div className="grid gap-4 md:grid-cols-3">
        <TextField
          label="Số phiên bản"
          name="versionNo"
          type="number"
          min={1}
          step={1}
          required
          value={form.versionNo}
          onChange={(event) => setForm({ ...form, versionNo: event.target.value })}
          error={errors.versionNo}
        />
        <TextField
          label="Giá"
          name="priceAmount"
          type="number"
          min={0}
          step="any"
          required
          value={form.priceAmount}
          onChange={(event) => setForm({ ...form, priceAmount: event.target.value })}
          error={errors.priceAmount}
        />
        <TextField
          label="Tiền tệ"
          name="currency"
          required
          maxLength={3}
          value={form.currency}
          onChange={(event) => setForm({ ...form, currency: event.target.value })}
          error={errors.currency}
        />
        <SelectField
          label="Chu kỳ thanh toán"
          name="billingPeriod"
          required
          options={BILLING_PERIODS.map((value) => ({ value, label: billingPeriodLabel(value) }))}
          value={form.billingPeriod}
          onChange={(event) =>
            setForm({ ...form, billingPeriod: event.target.value as BillingPeriod })
          }
        />
        <TextField
          label="Hiệu lực từ"
          name="effectiveFrom"
          type="datetime-local"
          required
          value={form.effectiveFrom}
          onChange={(event) => setForm({ ...form, effectiveFrom: event.target.value })}
          error={errors.effectiveFrom}
        />
        <TextField
          label="Hiệu lực đến"
          name="effectiveTo"
          type="datetime-local"
          value={form.effectiveTo}
          onChange={(event) => setForm({ ...form, effectiveTo: event.target.value })}
          error={errors.effectiveTo}
          hint="Để trống nếu không giới hạn."
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-body font-semibold text-fg">
          Tính năng (chỉ tính năng đang dùng)
        </legend>
        {features.length === 0 ? (
          <p className="text-body text-fg-secondary">Chưa có tính năng đang dùng.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {features.map((feature) => {
              const value = form.features[feature.featureId] ?? {
                included: false,
                isEnabled: true,
              };
              const setValue = (next: typeof value) =>
                setForm({ ...form, features: { ...form.features, [feature.featureId]: next } });
              return (
                <li
                  key={feature.featureId}
                  className="flex flex-col gap-2 rounded-md border border-border p-3"
                >
                  <CheckboxField
                    label={feature.name}
                    description={feature.code}
                    checked={value.included}
                    onChange={(included) => setValue({ ...value, included })}
                  />
                  {value.included ? (
                    <SelectField
                      label="Trong phiên bản này"
                      name={`feature-${feature.featureId}`}
                      options={[
                        { value: 'true', label: 'Bao gồm' },
                        { value: 'false', label: 'Không bao gồm' },
                      ]}
                      value={String(value.isEnabled)}
                      onChange={(event) =>
                        setValue({ ...value, isEnabled: event.target.value === 'true' })
                      }
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-body font-semibold text-fg">Hạn mức</legend>
        {quotas.length === 0 ? (
          <p className="text-body text-fg-secondary">Chưa có hạn mức nào.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {quotas.map((quota) => {
              const value = form.quotas[quota.quotaId] ?? { included: false, limitValue: '' };
              const setValue = (next: typeof value) =>
                setForm({ ...form, quotas: { ...form.quotas, [quota.quotaId]: next } });
              return (
                <li
                  key={quota.quotaId}
                  className="flex flex-col gap-2 rounded-md border border-border p-3"
                >
                  <CheckboxField
                    label={quota.name}
                    description={`${quota.code} · ${quota.unit}`}
                    checked={value.included}
                    onChange={(included) => setValue({ ...value, included })}
                  />
                  {value.included ? (
                    <TextField
                      label={`Giới hạn (${quota.unit})`}
                      name={`quota-${quota.quotaId}`}
                      type="number"
                      min={0}
                      step="any"
                      value={value.limitValue}
                      onChange={(event) => setValue({ ...value, limitValue: event.target.value })}
                      error={errors[`quota-${quota.quotaId}`]}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>
      <div>
        <Button type="submit" loading={busy}>
          Phát hành phiên bản
        </Button>
      </div>
    </form>
  );
}

const loadActiveFeatures = (signal: AbortSignal) => platformApi.features('ACTIVE', signal);
const loadAllPlans = (signal: AbortSignal) => platformApi.adminPlans(undefined, signal);

/**
 * `/admin/platform/plans/:planId`: immutable versions and publishing a new one. Version details come
 * from the plan read API, which only serves ACTIVE plans (there is no admin version listing).
 */
export function PlanVersionsPage() {
  const { planId = '' } = useParams();
  const plans = useAsyncResource(loadAllPlans);
  const detailLoader = useCallback(
    (signal: AbortSignal) => platformApi.getPlan(planId, signal),
    [planId],
  );
  const detail = useAsyncResource(detailLoader);
  const features = useAsyncResource(loadActiveFeatures);
  const quotas = useAsyncResource(platformApi.quotas);
  const action = useResourceAction(detail.reload);

  const plan = plans.data?.find((item) => item.planId === planId) ?? null;
  const versions = useMemo(
    () => [...(detail.data?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo),
    [detail.data],
  );
  const detailUnavailable =
    detail.status === 'error' && normalizeError(detail.error).status === 404;
  const suggested = (versions[0]?.versionNo ?? 0) + 1;

  async function create(body: Parameters<typeof platformApi.createPlanVersion>[1]) {
    const result = await action.execute(
      (signal) => platformApi.createPlanVersion(planId, body, signal),
      {
        success: `Đã phát hành phiên bản ${body.versionNo}.`,
        errors: {
          conflict:
            'Số phiên bản đã tồn tại hoặc trùng thời gian hiệu lực với phiên bản khác. Dữ liệu đã được tải lại.',
        },
      },
    );
    return result !== undefined;
  }

  if (plans.status === 'error' && !plans.data) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <Panel flush>
          <ErrorBlock
            error={plans.error}
            message={platformErrorMessage(plans.error)}
            onRetry={plans.reload}
          />
        </Panel>
      </div>
    );
  }
  if (!plans.data) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <Panel flush>
          <LoadingBlock />
        </Panel>
      </div>
    );
  }
  if (!plan) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <Panel flush>
          <EmptyBlock
            title="Không tìm thấy gói dịch vụ"
            description="Gói có thể đã bị xóa khỏi danh mục."
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title={plan.name}
        meta={<StatusBadge {...catalogStatus(plan.status)} />}
        description={plan.description ?? undefined}
        breadcrumbs={[{ label: 'Gói dịch vụ', to: platformPaths.plans }, { label: plan.name }]}
      />
      <ActionFeedbackAlert feedback={action.feedback} />
      <Panel title="Các phiên bản">
        {detailUnavailable || plan.status !== 'ACTIVE' ? (
          <Alert tone="info">
            Gói đang ngừng dùng. Hệ thống hiện chỉ cung cấp chi tiết phiên bản của gói đang dùng.
          </Alert>
        ) : detail.status === 'error' && !detail.data ? (
          <ErrorBlock
            error={detail.error}
            message={platformErrorMessage(detail.error)}
            onRetry={detail.reload}
          />
        ) : !detail.data ? (
          <LoadingBlock />
        ) : versions.length === 0 ? (
          <p className="text-body text-fg-secondary">Gói chưa có phiên bản nào.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {versions.map((version) => (
              <VersionPanel key={version.planVersionId} version={version} />
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Phát hành phiên bản mới">
        {!features.data || !quotas.data ? (
          features.status === 'error' || quotas.status === 'error' ? (
            <Alert tone="danger">
              Không tải được danh mục tính năng/hạn mức. Vui lòng tải lại trang.
            </Alert>
          ) : (
            <LoadingBlock rows={2} />
          )
        ) : (
          <NewVersionForm
            key={suggested}
            suggestedVersionNo={suggested}
            features={features.data}
            quotas={quotas.data}
            busy={action.pending}
            onCreate={create}
          />
        )}
      </Panel>
    </div>
  );
}
