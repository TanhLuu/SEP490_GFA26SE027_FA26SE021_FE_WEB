import { loadAllPages } from '@/shared/loadAllPages';
import { useState } from 'react';
import { packageApi } from '../api/membershipApi';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useDebounce } from '@/shared/hooks/useDebounce';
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
  Pagination,
  StatusBadge,
  type Column,
} from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterSelect,
  FilterTabs,
  ListPanel,
  ListToolbar,
  SearchInput,
} from '@/shared/ui/ListToolbar';

import {
  describeDiscount,
  describePeriod,
  PROMOTION_STATE,
  type PromotionPage,
  type PromotionStatusFilter,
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
  // Ended promotions pile up over time, so the list opens on the running and scheduled ones.
  const [status, setStatus] = useState<PromotionStatusFilter>('CURRENT');
  const [search, setSearch] = useState('');
  const term = useDebounce(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<PromotionView | null>();
  const [confirm, setConfirm] = useState<{ view: PromotionView; action: 'end' | 'delete' }>();
  const [notice, setNotice] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const packages = useResource<PackageOption[]>(
    tenantId
      ? (signal) =>
          loadAllPages((page) =>
            packageApi.list<Page<PackageOption>>(
              tenantId,
              { status: 'ACTIVE', page, pageSize: 100 },
              signal,
            ),
          )
      : null,
    [tenantId],
  );
  const list = useResource<PromotionPage>(
    tenantId
      ? (signal) =>
          packageApi.promotions(
            tenantId,
            {
              packageId: packageId || null,
              status: status || null,
              search: term || null,
              page,
              pageSize,
            },
            signal,
          )
      : null,
    [tenantId, packageId, status, term, page, pageSize],
  );
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const filtered = Boolean(packageId || search.trim()) || status !== 'CURRENT';
  // Filters start again from the first page.
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  // Ending or deleting the only row of a later page steps back a page instead of showing an empty one.
  const reloadAfterRemoval = () => {
    if (rows.length === 1 && page > 1) setPage(page - 1);
    else list.reload();
  };
  const action = useSubmitAction((signal, view: PromotionView, kind: 'end' | 'delete') =>
    kind === 'end'
      ? packageApi.endPromotion(tenantId ?? '', view.promotion.promotionId, { signal })
      : packageApi.deletePromotion(tenantId ?? '', view.promotion.promotionId, { signal }),
  );
  const options = packages.data ?? [];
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
        <FilterTabs
          label="Trạng thái khuyến mãi"
          value={status}
          options={[
            ['CURRENT', 'Đang và sắp diễn ra'],
            ['ENDED', 'Đã kết thúc'],
            ['', 'Tất cả'],
          ]}
          onChange={filter((value: string) => setStatus(value as PromotionStatusFilter))}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm khuyến mãi"
            placeholder="Tên khuyến mãi"
            maxLength={200}
            value={search}
            onChange={filter(setSearch)}
          />
          <FilterSelect
            label="Gói"
            value={packageId}
            options={[['', 'Tất cả gói'], ...options.map((p) => [p.packageId, p.name] as const)]}
            onChange={filter(setPackageId)}
          />
          {filtered ? (
            <ClearFiltersButton
              onClick={() => {
                setStatus('CURRENT');
                setSearch('');
                setPackageId('');
                setPage(1);
              }}
            />
          ) : null}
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
        ) : rows.length === 0 ? (
          <EmptyBlock
            icon="sparkles"
            title={
              filtered ? 'Không có khuyến mãi phù hợp' : 'Chưa có khuyến mãi đang hoặc sắp diễn ra'
            }
          />
        ) : (
          <>
            <DataTable
              caption="Khuyến mãi gói hội viên"
              columns={columns}
              rows={rows}
              rowKey={(v) => v.promotion.promotionId}
            />
            <div className="border-t border-border">
              <Pagination
                page={page}
                totalPages={Math.ceil(total / pageSize)}
                totalCount={total}
                disabled={list.loading}
                onPageChange={setPage}
                pageSize={pageSize}
                onPageSizeChange={filter(setPageSize)}
              />
            </div>
          </>
        )}
        <p className="px-4 py-3 text-[13px] text-fg-secondary">
          Mỗi gói chạy một khuyến mãi tại một thời điểm; hóa đơn đã tạo giữ nguyên mức giảm.
        </p>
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
      // Under "Đang và sắp diễn ra" an ended promotion leaves the list, like a deleted one.
      if (confirm.action === 'delete' || status === 'CURRENT') reloadAfterRemoval();
      else list.reload();
    } else if (outcome.status === 'error') {
      setNotice(undefined);
      setFailure(errorText(normalizeError(outcome.error)));
    }
    setConfirm(undefined);
  }
}
