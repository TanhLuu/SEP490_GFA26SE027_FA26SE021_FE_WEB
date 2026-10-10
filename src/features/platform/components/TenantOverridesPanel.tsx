import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorBlock,
  LoadingBlock,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import type { FeatureOverride, QuotaOverride } from '../model/contracts';
import { platformErrorMessage } from '../model/platformErrors';
import { useResourceAction } from '../model/useResourceAction';
import { ActionFeedbackAlert } from './ActionFeedbackAlert';

function isOpen(effectiveTo: string | null): boolean {
  return effectiveTo === null || Date.parse(effectiveTo) > Date.now();
}

function toIso(local: string): string | null {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

interface OverrideForm {
  targetId: string;
  isEnabled: string;
  limitValue: string;
  reason: string;
  effectiveFrom: string;
  effectiveTo: string;
}

const EMPTY: OverrideForm = {
  targetId: '',
  isEnabled: 'true',
  limitValue: '',
  reason: '',
  effectiveFrom: '',
  effectiveTo: '',
};

const loadFeatures = (signal: AbortSignal) => platformApi.features(undefined, signal);

/**
 * SUPER_ADMIN feature and quota overrides of one tenant. Overrides change entitlement only; they
 * never edit plan versions. Expiring sets the end of the override to now.
 */
export function TenantOverridesPanel({
  tenantId,
  kind,
}: {
  tenantId: string;
  kind: 'feature' | 'quota';
}) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      kind === 'feature'
        ? platformApi.featureOverrides(tenantId, signal)
        : platformApi.quotaOverrides(tenantId, signal),
    [tenantId, kind],
  );
  const overrides = useAsyncResource<(FeatureOverride | QuotaOverride)[]>(loader);
  const features = useAsyncResource(loadFeatures);
  const quotas = useAsyncResource(platformApi.quotas);
  const action = useResourceAction(overrides.reload);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<OverrideForm>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof OverrideForm, string>>>({});
  const [expiring, setExpiring] = useState<FeatureOverride | QuotaOverride | null>(null);

  const targets =
    kind === 'feature'
      ? (features.data ?? [])
          .filter((item) => item.code !== 'MEMBERSHIP_ACTIVATION')
          .map((item) => ({
            value: item.featureId,
            label: `${item.name} (${item.code})`,
          }))
      : (quotas.data ?? []).map((item) => ({
          value: item.quotaId,
          label: `${item.name} (${item.unit})`,
        }));

  async function create() {
    const next: Partial<Record<keyof OverrideForm, string>> = {};
    const from = toIso(form.effectiveFrom);
    const to = toIso(form.effectiveTo);
    if (!form.targetId) next.targetId = kind === 'feature' ? 'Chọn tính năng.' : 'Chọn hạn mức.';
    if (!form.reason.trim()) next.reason = 'Vui lòng nhập lý do.';
    if (!from) next.effectiveFrom = 'Vui lòng chọn thời điểm bắt đầu.';
    if (from && to && Date.parse(to) <= Date.parse(from))
      next.effectiveTo = 'Thời điểm kết thúc phải sau thời điểm bắt đầu.';
    const limit = Number(form.limitValue);
    if (
      kind === 'quota' &&
      (form.limitValue.trim() === '' || !Number.isFinite(limit) || limit < 0)
    ) {
      next.limitValue = 'Giới hạn phải là số không âm.';
    }
    setErrors(next);
    if (Object.values(next).some(Boolean) || !from) return;
    const reason = form.reason.trim();
    const result = await action.execute<unknown>(
      (signal) =>
        kind === 'feature'
          ? platformApi.createFeatureOverride(
              tenantId,
              {
                featureId: form.targetId,
                isEnabled: form.isEnabled === 'true',
                reason,
                effectiveFrom: from,
                effectiveTo: to,
              },
              signal,
            )
          : platformApi.createQuotaOverride(
              tenantId,
              {
                quotaId: form.targetId,
                limitValue: limit,
                reason,
                effectiveFrom: from,
                effectiveTo: to,
              },
              signal,
            ),
      {
        success: 'Đã tạo điều chỉnh.',
        errors: {
          conflict: 'Điều chỉnh trùng thời gian với một điều chỉnh khác hoặc dữ liệu vừa thay đổi.',
        },
      },
    );
    if (result !== undefined) {
      setCreating(false);
      setForm(EMPTY);
    }
  }

  async function expire() {
    if (!expiring) return;
    const overrideId = expiring.overrideId;
    await action.execute<unknown>(
      (signal) =>
        kind === 'feature'
          ? platformApi.expireFeatureOverride(tenantId, overrideId, signal)
          : platformApi.expireQuotaOverride(tenantId, overrideId, signal),
      { success: 'Đã kết thúc điều chỉnh.' },
    );
    setExpiring(null);
  }

  const title = kind === 'feature' ? 'Điều chỉnh tính năng' : 'Điều chỉnh hạn mức';
  const describe = (item: FeatureOverride | QuotaOverride) =>
    'feature' in item
      ? `${item.feature.name}: ${item.isEnabled ? 'bật' : 'tắt'}`
      : `${item.quota.name}: ${item.limitValue.toLocaleString('vi-VN')} ${item.quota.unit}`;

  return (
    <Panel
      title={title}
      description="Áp dụng riêng cho hiệp hội này, không thay đổi phiên bản gói."
      flush
      actions={
        <Button variant="outline" onClick={() => setCreating(true)}>
          Thêm điều chỉnh
        </Button>
      }
    >
      <div className="px-5 pt-4 empty:hidden">
        <ActionFeedbackAlert feedback={action.feedback} />
      </div>
      {overrides.status === 'error' && !overrides.data ? (
        <ErrorBlock
          error={overrides.error}
          message={platformErrorMessage(overrides.error)}
          onRetry={overrides.reload}
        />
      ) : !overrides.data ? (
        <LoadingBlock rows={2} />
      ) : overrides.data.length === 0 ? (
        <p className="px-5 py-4 text-body text-fg-secondary">Chưa có điều chỉnh nào.</p>
      ) : (
        <DataTable<FeatureOverride | QuotaOverride>
          caption={title}
          rows={overrides.data}
          rowKey={(row) => row.overrideId}
          columns={[
            {
              header: 'Điều chỉnh',
              cell: (row) => (
                <div>
                  <p className="font-medium">{describe(row)}</p>
                  <p className="text-caption text-fg-secondary">{row.reason}</p>
                </div>
              ),
            },
            {
              header: 'Hiệu lực',
              hideOnMobile: true,
              cell: (row) => (
                <span className="text-caption">
                  {formatDateTime(row.effectiveFrom)} –{' '}
                  {row.effectiveTo ? formatDateTime(row.effectiveTo) : 'không thời hạn'}
                </span>
              ),
            },
            {
              header: 'Trạng thái',
              cell: (row) =>
                isOpen(row.effectiveTo) ? (
                  <StatusBadge label="Đang áp dụng / sắp áp dụng" tone="info" />
                ) : (
                  <StatusBadge label="Đã kết thúc" tone="neutral" />
                ),
            },
            {
              header: 'Thao tác',
              align: 'right',
              cell: (row) =>
                isOpen(row.effectiveTo) ? (
                  <Button variant="ghost" onClick={() => setExpiring(row)}>
                    Kết thúc
                  </Button>
                ) : null,
            },
          ]}
        />
      )}
      {creating ? (
        <ConfirmDialog
          open
          title={kind === 'feature' ? 'Thêm điều chỉnh tính năng' : 'Thêm điều chỉnh hạn mức'}
          confirmLabel="Tạo điều chỉnh"
          confirmVariant="primary"
          busy={action.pending}
          onCancel={() => setCreating(false)}
          onConfirm={() => void create()}
        >
          <SelectField
            label={kind === 'feature' ? 'Tính năng' : 'Hạn mức'}
            name="overrideTarget"
            required
            placeholder="Chọn…"
            options={targets}
            value={form.targetId}
            onChange={(event) => setForm({ ...form, targetId: event.target.value })}
            error={errors.targetId}
          />
          {kind === 'feature' ? (
            <SelectField
              label="Giá trị"
              name="overrideEnabled"
              options={[
                { value: 'true', label: 'Bật cho hiệp hội' },
                { value: 'false', label: 'Tắt cho hiệp hội' },
              ]}
              value={form.isEnabled}
              onChange={(event) => setForm({ ...form, isEnabled: event.target.value })}
            />
          ) : (
            <TextField
              label="Giới hạn"
              name="overrideLimit"
              type="number"
              min={0}
              step="any"
              required
              value={form.limitValue}
              onChange={(event) => setForm({ ...form, limitValue: event.target.value })}
              error={errors.limitValue}
            />
          )}
          <TextField
            label="Hiệu lực từ"
            name="overrideFrom"
            type="datetime-local"
            required
            value={form.effectiveFrom}
            onChange={(event) => setForm({ ...form, effectiveFrom: event.target.value })}
            error={errors.effectiveFrom}
          />
          <TextField
            label="Hiệu lực đến"
            name="overrideTo"
            type="datetime-local"
            value={form.effectiveTo}
            onChange={(event) => setForm({ ...form, effectiveTo: event.target.value })}
            error={errors.effectiveTo}
            hint="Để trống nếu không giới hạn."
          />
          <TextAreaField
            label="Lý do"
            name="overrideReason"
            required
            rows={3}
            value={form.reason}
            onChange={(event) => setForm({ ...form, reason: event.target.value })}
            error={errors.reason}
          />
        </ConfirmDialog>
      ) : null}
      <ConfirmDialog
        open={expiring !== null}
        title="Kết thúc điều chỉnh?"
        description={expiring ? `“${describe(expiring)}” sẽ hết hiệu lực ngay.` : undefined}
        confirmLabel="Kết thúc"
        busy={action.pending}
        onCancel={() => setExpiring(null)}
        onConfirm={() => void expire()}
      />
    </Panel>
  );
}
