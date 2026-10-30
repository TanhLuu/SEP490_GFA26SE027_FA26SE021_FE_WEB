import { isSupportedPaymentAmount } from '@/features/payment/model/paymentAttempt';
import { useState, type FormEvent } from 'react';
import { apiRequest } from '@/core/api';
import { useAuth } from '@/core/auth';
import { normalizeError, type AppError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  FormDialog,
  SelectField,
  StatusBadge,
  TextField,
  type Column,
} from '@/shared/ui';
import { formatMoney } from '@/shared/utils/formatMoney';
import { associationPath } from '../model/membershipContracts';
import {
  describeDiscount,
  describePeriod,
  PROMOTION_ERRORS,
  PROMOTION_STATE,
  promotionsPath,
  type PromotionDiscountType,
  type PromotionView,
} from '../model/promotionContracts';

interface PackageOption {
  packageId: string;
  name: string;
  price: number;
  billingCycle: string;
}
interface Page<T> {
  items: T[];
  total: number;
}

const errorText = (error: AppError | undefined) =>
  error ? (PROMOTION_ERRORS[error.code ?? ''] ?? error.message) : undefined;

/** Local yyyy-mm-dd of an instant, for date inputs. */
function day(value: string | Date): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Price promotions per membership package (tab of the membership packages page). */
export function PromotionsPanel() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;
  const [packageId, setPackageId] = useState('');
  const [editing, setEditing] = useState<PromotionView | null>();
  const [confirm, setConfirm] = useState<{ view: PromotionView; action: 'end' | 'delete' }>();
  const [notice, setNotice] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const packages = useResource<Page<PackageOption>>(
    tenantId ? `${associationPath(tenantId)}/membership-packages` : null,
    { status: 'ACTIVE', page: 1, pageSize: 100 },
  );
  const list = useResource<PromotionView[]>(tenantId ? promotionsPath(tenantId) : null, {
    packageId: packageId || null,
  });
  const action = useSubmitAction((signal, view: PromotionView, kind: 'end' | 'delete') =>
    apiRequest(
      `${promotionsPath(tenantId ?? '')}/${view.promotion.promotionId}${kind === 'end' ? '/end' : ''}`,
      { method: kind === 'end' ? 'POST' : 'DELETE', authenticated: true, signal },
    ),
  );
  const options = packages.data?.items ?? [];
  const packageName = (id: string) =>
    options.find((p) => p.packageId === id)?.name ?? 'Gói đã ngừng bán';

  const columns: Column<PromotionView>[] = [
    {
      header: 'Khuyến mãi',
      cell: (v) => (
        <div>
          <p className="font-medium">{v.promotion.name}</p>
          <p className="text-caption text-fg-secondary">{packageName(v.promotion.packageId)}</p>
        </div>
      ),
    },
    {
      header: 'Mức giảm',
      cell: (v) =>
        describeDiscount(
          v.promotion.discountType,
          v.promotion.discountValue,
          v.promotion.maxDiscountAmount,
        ),
    },
    {
      header: 'Áp dụng',
      hideOnMobile: true,
      cell: (v) =>
        [
          v.promotion.appliesToNewPurchase ? 'Mua mới' : null,
          v.promotion.appliesToRenewal ? 'Gia hạn' : null,
        ]
          .filter(Boolean)
          .join(', '),
    },
    {
      header: 'Thời gian',
      hideOnMobile: true,
      cell: (v) => describePeriod(v.promotion.startsAt, v.promotion.endedAt ?? v.promotion.endsAt),
    },
    {
      header: 'Lượt dùng',
      hideOnMobile: true,
      cell: (v) =>
        v.promotion.redemptionLimit
          ? `${v.redemptions}/${v.promotion.redemptionLimit}`
          : `${v.redemptions}`,
    },
    {
      header: 'Trạng thái',
      cell: (v) => (
        <StatusBadge label={PROMOTION_STATE[v.state].label} tone={PROMOTION_STATE[v.state].tone} />
      ),
    },
    {
      header: 'Thao tác',
      align: 'right',
      cell: (v) =>
        v.state === 'ENDED' ? null : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(v)}>
              Sửa
            </Button>
            {v.state === 'SCHEDULED' ? (
              <Button variant="ghost" onClick={() => setConfirm({ view: v, action: 'delete' })}>
                Xóa
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirm({ view: v, action: 'end' })}>
                Kết thúc sớm
              </Button>
            )}
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-body text-fg-secondary">
          Giảm phí gói khi doanh nghiệp mua mới hoặc gia hạn trong thời gian khuyến mãi. Mỗi gói chỉ
          chạy một khuyến mãi tại một thời điểm; mức giảm được giữ nguyên trên hóa đơn đã tạo.
        </p>
        {tenantId ? (
          <Button disabled={options.length === 0} onClick={() => setEditing(null)}>
            Tạo khuyến mãi
          </Button>
        ) : null}
      </div>
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {failure ? <Alert tone="danger">{failure}</Alert> : null}
      {list.error ? <Alert tone="danger">{errorText(list.error)}</Alert> : null}
      {packages.data && options.length === 0 ? (
        <Alert>Hiệp hội chưa có gói hội viên đang bán để tạo khuyến mãi.</Alert>
      ) : null}
      <div className="w-full sm:max-w-xs">
        <SelectField
          label="Gói"
          placeholder="Tất cả gói"
          options={options.map((p) => ({ value: p.packageId, label: p.name }))}
          value={packageId}
          onChange={(e) => setPackageId(e.target.value)}
        />
      </div>
      {list.data && list.data.length === 0 ? (
        <EmptyBlock icon="sparkles" title="Chưa có khuyến mãi nào." />
      ) : null}
      {list.data && list.data.length > 0 ? (
        <div className="rounded-xl border border-border bg-surface shadow-card">
          <DataTable
            caption="Khuyến mãi gói hội viên"
            columns={columns}
            rows={list.data}
            rowKey={(v) => v.promotion.promotionId}
          />
        </div>
      ) : null}
      {tenantId ? (
        <PromotionDialog
          tenantId={tenantId}
          editing={editing}
          packages={options}
          onClose={() => setEditing(undefined)}
          onSaved={(name, created) => {
            setNotice(created ? `Đã tạo khuyến mãi ${name}.` : `Đã cập nhật khuyến mãi ${name}.`);
            list.reload();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.action === 'delete' ? 'Xóa khuyến mãi' : 'Kết thúc sớm khuyến mãi'}
        description={
          confirm?.action === 'delete'
            ? `${confirm.view.promotion.name} chưa bắt đầu nên sẽ bị xóa hẳn.`
            : `${confirm?.view.promotion.name ?? ''} dừng ngay bây giờ. Các lượt mua đã tạo vẫn giữ mức giảm.`
        }
        confirmLabel={confirm?.action === 'delete' ? 'Xóa' : 'Kết thúc'}
        busy={action.pending}
        onCancel={() => setConfirm(undefined)}
        onConfirm={() => void finish()}
      />
    </div>
  );

  async function finish() {
    if (!confirm) return;
    const outcome = await action.run(confirm.view, confirm.action);
    if (outcome.status === 'success') {
      setFailure(undefined);
      setNotice(
        confirm.action === 'delete'
          ? `Đã xóa khuyến mãi ${confirm.view.promotion.name}.`
          : `Đã kết thúc khuyến mãi ${confirm.view.promotion.name}.`,
      );
      list.reload();
    } else if (outcome.status === 'error') {
      setNotice(undefined);
      setFailure(errorText(normalizeError(outcome.error)));
    }
    setConfirm(undefined);
  }
}

function PromotionDialog({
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
    apiRequest<PromotionView>(
      `${promotionsPath(tenantId)}${editing ? `/${editing.promotion.promotionId}` : ''}`,
      { method: editing ? 'PUT' : 'POST', body, authenticated: true, signal },
    ),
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
    if (!packageId) return setError('Chọn gói.');
    if (!name.trim()) return setError('Nhập tên khuyến mãi.');
    if (!(amount > 0)) return setError('Nhập mức giảm lớn hơn 0.');
    if (!locked && (preview === null || !isSupportedPaymentAmount(preview)))
      return setError('Giá sau khuyến mãi phải là số nguyên từ 1.000 đến 50.000.000 đồng.');
    if (!newPurchase && !renewal)
      return setError(PROMOTION_ERRORS.PROMOTION_PURCHASE_KIND_REQUIRED);
    if (!endsOn) return setError('Chọn ngày kết thúc.');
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
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending}>
          {editing ? 'Lưu' : 'Tạo khuyến mãi'}
        </Button>
      </div>
    </form>
  );
}
