import { isSupportedPaymentAmount } from '@/features/platform';
import { useState, type FormEvent } from 'react';
import { packageApi } from '../api/membershipApi';

import { normalizeError } from '@/core/errors';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, CheckboxField, FormDialog, SelectField, TextField } from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  PROMOTION_ERRORS,
  type PromotionDiscountType,
  type PromotionView,
} from '../model/promotionContracts';
import { day, errorText, type PackageOption } from '../model/promotionForm';

export function PromotionDialog({
  tenantId,
  editing,
  packages,
  onClose,
  onSaved,
}: {
  tenantId: string;
  /** undefined: closed; null: new promotion. */
  editing: PromotionView | null | undefined;
  packages: PackageOption[];
  onClose: () => void;
  onSaved: (name: string, created: boolean) => void;
}) {
  const action = useSubmitAction((signal, body: Record<string, unknown>) =>
    packageApi.savePromotion(tenantId, editing?.promotion.promotionId, body, { signal }),
  );
  return (
    <FormDialog
      open={editing !== undefined}
      title={editing ? 'Sửa khuyến mãi' : 'Tạo khuyến mãi'}
      description="Khuyến mãi giảm phí gói cho các lượt mua tạo trong thời gian áp dụng."
      busy={action.pending}
      onClose={onClose}
    >
      {editing !== undefined ? (
        <PromotionForm
          key={editing?.promotion.promotionId ?? 'new'}
          editing={editing}
          packages={packages}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (body, name) => {
            const outcome = await action.run(body);
            if (outcome.status === 'success') {
              onSaved(name, !editing);
              onClose();
              return undefined;
            }
            return outcome.status === 'error'
              ? errorText(normalizeError(outcome.error))
              : undefined;
          }}
        />
      ) : null}
    </FormDialog>
  );
}

function PromotionForm({
  editing,
  packages,
  pending,
  onCancel,
  onSubmit,
}: {
  editing: PromotionView | null;
  packages: PackageOption[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (body: Record<string, unknown>, name: string) => Promise<string | undefined>;
}) {
  const p = editing?.promotion;
  const [today] = useState(() => day(new Date()));
  // Started promotions keep their discount terms; only name, end date and limit change.
  const locked = editing ? editing.state !== 'SCHEDULED' : false;
  const [packageId, setPackageId] = useState(p?.packageId ?? packages[0]?.packageId ?? '');
  const [name, setName] = useState(p?.name ?? '');
  const [type, setType] = useState<PromotionDiscountType>(p?.discountType ?? 'PERCENT');
  const [value, setValue] = useState(p ? String(p.discountValue) : '');
  const [cap, setCap] = useState(p?.maxDiscountAmount ? String(p.maxDiscountAmount) : '');
  const [newPurchase, setNewPurchase] = useState(p?.appliesToNewPurchase ?? true);
  const [renewal, setRenewal] = useState(p?.appliesToRenewal ?? true);
  const [startsOn, setStartsOn] = useState(p ? day(p.startsAt) : today);
  const [endsOn, setEndsOn] = useState(p ? day(p.endsAt) : '');
  const [limit, setLimit] = useState(p?.redemptionLimit ? String(p.redemptionLimit) : '');
  const [error, setError] = useState<string>();
  const selected = packages.find((x) => x.packageId === packageId);
  const amount = Number(value);
  const preview =
    selected && amount > 0
      ? (() => {
          const raw = type === 'PERCENT' ? Math.round((selected.price * amount) / 100) : amount;
          const off = cap && type === 'PERCENT' ? Math.min(raw, Number(cap)) : raw;
          return off > 0 && off < selected.price ? selected.price - off : null;
        })()
      : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!packageId) return setError('Vui lòng chọn gói.');
    if (!name.trim()) return setError('Vui lòng nhập tên khuyến mãi.');
    if (!(amount > 0)) return setError('Vui lòng nhập mức giảm lớn hơn 0.');
    if (!locked && (preview === null || !isSupportedPaymentAmount(preview)))
      return setError('Giá sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng.');
    if (!newPurchase && !renewal)
      return setError(PROMOTION_ERRORS.PROMOTION_PURCHASE_KIND_REQUIRED);
    if (!endsOn) return setError('Vui lòng chọn ngày kết thúc.');
    if (endsOn < startsOn) return setError(PROMOTION_ERRORS.INVALID_PROMOTION_PERIOD);
    setError(
      await onSubmit(
        {
          packageId,
          name: name.trim(),
          discountType: type,
          discountValue: amount,
          maxDiscountAmount: type === 'PERCENT' && cap ? Number(cap) : null,
          appliesToNewPurchase: newPurchase,
          appliesToRenewal: renewal,
          // Today means "start now"; a later day starts at its local midnight.
          startsAt: locked
            ? p?.startsAt
            : startsOn > today
              ? new Date(`${startsOn}T00:00:00+07:00`).toISOString()
              : null,
          endsAt: new Date(`${endsOn}T23:59:59+07:00`).toISOString(),
          redemptionLimit: limit ? Number(limit) : null,
        },
        name.trim(),
      ),
    );
  }

  return (
    <form className="flex flex-col gap-4" aria-label="Khuyến mãi" onSubmit={(e) => void submit(e)}>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {locked ? (
        <Alert>Khuyến mãi đã bắt đầu: chỉ đổi được tên, ngày kết thúc và giới hạn lượt.</Alert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Gói"
          required
          disabled={Boolean(editing)}
          options={packages.map((x) => ({
            value: x.packageId,
            label: `${x.name} · ${formatMoney(x.price) ?? ''} đ`,
          }))}
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
        />
        <TextField
          label="Tên khuyến mãi"
          required
          maxLength={150}
          placeholder="Ví dụ: Ưu đãi tháng 11"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Kiểu giảm"
          required
          disabled={locked}
          options={[
            { value: 'PERCENT', label: 'Theo phần trăm' },
            { value: 'AMOUNT', label: 'Theo số tiền' },
          ]}
          value={type}
          onChange={(e) => setType(e.target.value as PromotionDiscountType)}
        />
        <TextField
          label={type === 'PERCENT' ? 'Mức giảm (%)' : 'Mức giảm (đ)'}
          type="number"
          required
          min={0}
          step={type === 'PERCENT' ? '0.01' : '1000'}
          disabled={locked}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {type === 'PERCENT' ? (
          <TextField
            label="Giảm tối đa (đ)"
            type="number"
            min={0}
            step="1000"
            hint="Để trống nếu không giới hạn."
            disabled={locked}
            value={cap}
            onChange={(e) => setCap(e.target.value)}
          />
        ) : null}
      </div>
      {preview !== null && selected ? (
        <p className="text-body text-fg-secondary">
          Giá {selected.name}: <span className="line-through">{formatMoney(selected.price)} đ</span>{' '}
          <strong className="text-fg">{formatMoney(preview)} đ</strong>
        </p>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-body font-medium text-fg">Áp dụng khi</legend>
        <CheckboxField
          label="Mua gói mới"
          description="Lần đầu mua gói, hoặc chuyển sang gói này từ gói khác."
          checked={newPurchase}
          disabled={locked}
          onChange={setNewPurchase}
        />
        <CheckboxField
          label="Gia hạn"
          description="Mua lại đúng gói đang dùng hoặc vừa hết hạn."
          checked={renewal}
          disabled={locked}
          onChange={setRenewal}
        />
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Bắt đầu"
          type="date"
          required
          min={today}
          disabled={locked}
          value={startsOn}
          onChange={(e) => setStartsOn(e.target.value)}
        />
        <TextField
          label="Kết thúc"
          type="date"
          required
          min={startsOn > today ? startsOn : today}
          hint="Hết ngày này thì khuyến mãi dừng."
          value={endsOn}
          onChange={(e) => setEndsOn(e.target.value)}
        />
        <TextField
          label="Giới hạn lượt"
          type="number"
          min={1}
          step="1"
          hint="Để trống nếu không giới hạn."
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
      </div>
      <div className="management-form-actions">
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending}>
          {editing ? 'Lưu' : 'Tạo khuyến mãi'}
        </Button>
      </div>
    </form>
  );
}
