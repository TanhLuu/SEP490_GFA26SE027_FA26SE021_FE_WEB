import { useState } from 'react';
import { packageApi } from '../api/membershipApi';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  Icon,
  LoadingBlock,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import { FilterSelect, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';

import {
  describeDiscount,
  describePeriod,
  PROMOTION_STATE,
  type PromotionView,
} from '../model/promotionContracts';
import { PromotionDialog } from '../components/PromotionDialog';
import { type PackageOption, errorText } from '../model/promotionForm';

interface Page<T> {
  items: T[];
  total: number;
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
    tenantId
      ? (signal) =>
          packageApi.list<Page<PackageOption>>(
            tenantId,
            { status: 'ACTIVE', page: 1, pageSize: 100 },
            signal,
          )
      : null,
    [tenantId],
  );
  const list = useResource<PromotionView[]>(
    tenantId
      ? (signal) => packageApi.promotions(tenantId, { packageId: packageId || null }, signal)
      : null,
    [tenantId, packageId],
  );
  const action = useSubmitAction((signal, view: PromotionView, kind: 'end' | 'delete') =>
    kind === 'end'
      ? packageApi.endPromotion(tenantId ?? '', view.promotion.promotionId, { signal })
      : packageApi.deletePromotion(tenantId ?? '', view.promotion.promotionId, { signal }),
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
    <div className="flex flex-col gap-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {failure ? <Alert tone="danger">{failure}</Alert> : null}
      {list.error ? <Alert tone="danger">{errorText(list.error)}</Alert> : null}
      {packages.data && options.length === 0 ? (
        <Alert>Hiệp hội chưa có gói hội viên đang bán để tạo khuyến mãi.</Alert>
      ) : null}
      <ListPanel label="Khuyến mãi gói hội viên">
        <ListToolbar>
          <FilterSelect
            label="Gói"
            value={packageId}
            options={[['', 'Tất cả gói'], ...options.map((p) => [p.packageId, p.name] as const)]}
            onChange={setPackageId}
          />
          <p className="text-[13px] text-fg-secondary">
            Mỗi gói chạy một khuyến mãi tại một thời điểm; hóa đơn đã tạo giữ nguyên mức giảm.
          </p>
          {tenantId ? (
            <div className="ml-auto">
              <Button
                variant="primary"
                disabled={options.length === 0}
                onClick={() => setEditing(null)}
              >
                <Icon name="plus" className="h-4 w-4" />
                Tạo khuyến mãi
              </Button>
            </div>
          ) : null}
        </ListToolbar>
        {!list.data ? (
          list.error ? null : (
            <LoadingBlock />
          )
        ) : list.data.length === 0 ? (
          <EmptyBlock icon="sparkles" title="Chưa có khuyến mãi nào" />
        ) : (
          <DataTable
            caption="Khuyến mãi gói hội viên"
            columns={columns}
            rows={list.data}
            rowKey={(v) => v.promotion.promotionId}
          />
        )}
      </ListPanel>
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
