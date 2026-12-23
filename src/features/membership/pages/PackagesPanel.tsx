import { useDebounce } from '@/shared/hooks/useDebounce';
import { useState } from 'react';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '../model/useWorkflowResource';
import { rows, text, type Row } from '@/shared/types/records';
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
} from '@/shared/ui';
import {
  ClearFiltersButton,
  FilterSelect,
  FilterTabs,
  ListPanel,
  ListToolbar,
  RowIconButton,
  SearchInput,
  StatusSwitch,
} from '@/shared/ui/ListToolbar';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { membershipApi, packageApi } from '../api/membershipApi';
import type { AllowanceField } from '../model/allowanceContracts';
import { MembershipPackageEditorDialog } from '../components/MembershipPackageEditorDialog';
import { MembershipPackageDetailDialog } from '../components/MembershipPackageDetailDialog';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { describeDiscount, type PackagePromotionOffer } from '../model/promotionContracts';

export function PackagesPanel() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<Row | null | undefined>(); // null = create new, Row = edit, undefined = closed
  const [savedOffSale, setSavedOffSale] = useState(false);
  const [viewing, setViewing] = useState<Row | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ pkg: Row; active: boolean } | null>(null);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const term = useDebounce(search.trim());
  const [statusFilter, setStatusFilter] = useState<'all' | 'ACTIVE' | 'INACTIVE'>('all');
  const [cycleFilter, setCycleFilter] = useState<'all' | 'YEARLY' | 'MONTHLY'>('all');

  const resource = useResource<Row>(
    tenantId
      ? (signal) =>
          packageApi.list(
            tenantId,
            {
              page,
              pageSize,
              search: term || null,
              status: statusFilter === 'all' ? null : statusFilter,
              billingCycle: cycleFilter === 'all' ? null : cycleFilter,
            },
            signal,
          )
      : null,
    [tenantId, page, pageSize, term, statusFilter, cycleFilter],
  );
  const items = rows(resource.data?.items ?? []);

  const fields = useResource<AllowanceField[]>((signal) => membershipApi.allowanceFields(signal));
  const canEdit = resource.writable;

  async function handleSave(fields: Row) {
    const id = editing ? text(editing, 'packageId') : null;
    const result = await resource.mutate((context) =>
      packageApi.save(tenantId ?? '', id, fields, context),
    );
    if (result.status === 'success') {
      // A new package is on sale at once, unless the association has no payout account in use.
      setSavedOffSale(id === null && (result.value as Row).status === 'INACTIVE');
      setEditing(undefined);
    }
  }

  async function handleToggleStatus() {
    if (!confirmToggle) return;
    const { pkg, active } = confirmToggle;
    const packageId = text(pkg, 'packageId');
    await resource.mutate((context) =>
      packageApi.setActive(tenantId ?? '', packageId, !active, context),
    );
    setConfirmToggle(null);
  }

  const totalPages = resource.data?.total ? Math.ceil(Number(resource.data.total) / pageSize) : 1;
  const filtered = Boolean(search.trim()) || statusFilter !== 'all' || cycleFilter !== 'all';

  return (
    <div className="flex flex-col gap-4">
      {editing === undefined ? <ResourceFeedback {...resource} /> : null}
      <ResourceFeedback {...fields} />
      {savedOffSale ? (
        <Alert tone="warning">
          Đã lưu gói ở trạng thái Ngừng bán vì chưa có tài khoản nhận tiền đang dùng. Vào Hóa đơn
          &amp; Thanh toán → Tài khoản nhận tiền để thiết lập, rồi mở bán gói.
        </Alert>
      ) : null}
      <ListPanel label="Danh sách gói hội viên">
        <FilterTabs
          label="Trạng thái bán"
          value={statusFilter}
          options={[
            ['all', 'Tất cả'],
            ['ACTIVE', 'Đang bán'],
            ['INACTIVE', 'Ngừng bán'],
          ]}
          onChange={(value) => {
            setStatusFilter(value as 'all' | 'ACTIVE' | 'INACTIVE');
            setPage(1);
          }}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm gói hội viên"
            placeholder="Tên hoặc mã gói"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <FilterSelect
            label="Chu kỳ"
            value={cycleFilter}
            options={[
              ['all', 'Tất cả'],
              ['YEARLY', 'Năm'],
              ['MONTHLY', 'Tháng'],
            ]}
            onChange={(value) => {
              setCycleFilter(value as 'all' | 'YEARLY' | 'MONTHLY');
              setPage(1);
            }}
          />
          {filtered ? (
            <ClearFiltersButton
              onClick={() => {
                setSearch('');
                setPage(1);
                setStatusFilter('all');
                setCycleFilter('all');
              }}
            />
          ) : null}
          {/* The page action sits with the list it adds to. */}
          <div className="ml-auto">
            <Button variant="primary" disabled={!canEdit} onClick={() => setEditing(null)}>
              <Icon name="plus" className="h-4 w-4" />
              Thêm gói hội viên
            </Button>
          </div>
        </ListToolbar>
        {!resource.data ? (
          resource.error ? null : (
            <LoadingBlock />
          )
        ) : items.length === 0 && !filtered ? (
          <EmptyBlock
            icon="payments"
            title="Chưa có gói hội viên nào"
            description="Tạo gói đầu tiên để doanh nghiệp có thể đăng ký gia nhập hiệp hội."
          />
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="payments"
            title="Không có gói phù hợp"
            description="Thử đổi từ khóa hoặc bộ lọc."
          />
        ) : (
          <DataTable<Row>
            caption="Danh sách gói hội viên"
            rows={items}
            rowKey={(pkg) => text(pkg, 'packageId')}
            onRowClick={(pkg) => setViewing(pkg)}
            columns={[
              {
                header: 'Gói hội viên',
                cell: (pkg) => (
                  <div className="min-w-44">
                    <p className="font-semibold text-fg">{text(pkg, 'name')}</p>
                    <p className="text-caption text-fg-muted">{text(pkg, 'code')}</p>
                    {pkg.description ? (
                      <p
                        className="mt-1 max-w-sm truncate text-caption text-fg-secondary"
                        title={String(pkg.description)}
                      >
                        {String(pkg.description)}
                      </p>
                    ) : null}
                  </div>
                ),
              },
              {
                header: 'Giá / chu kỳ',
                cell: (pkg) => {
                  const price = Number(pkg.price);
                  const cycle = pkg.billingCycle === 'YEARLY' ? 'năm' : 'tháng';
                  const promotion = pkg.promotion as PackagePromotionOffer | null | undefined;
                  const discount = promotion
                    ? (promotion.newPurchaseDiscount ?? promotion.renewalDiscount ?? null)
                    : null;
                  const promoPrice = discount && price > discount ? price - discount : null;
                  return (
                    <div className="whitespace-nowrap">
                      {promoPrice !== null ? (
                        <>
                          <p className="text-caption text-fg-muted line-through">
                            {formatMoney(price)} đ
                          </p>
                          <p className="font-semibold text-primary">
                            {formatMoney(promoPrice)} đ / {cycle}
                          </p>
                        </>
                      ) : (
                        <p className="font-semibold text-fg">
                          {formatMoney(price)} đ / {cycle}
                        </p>
                      )}
                    </div>
                  );
                },
              },
              {
                header: 'Khuyến mãi',
                cell: (pkg) => {
                  const promotion = pkg.promotion as PackagePromotionOffer | null | undefined;
                  return promotion ? (
                    <div className="min-w-40">
                      <p className="font-medium text-fg">{promotion.name}</p>
                      <p className="text-caption text-fg-secondary">
                        {describeDiscount(
                          promotion.discountType,
                          promotion.discountValue,
                          promotion.maxDiscountAmount,
                        )}
                      </p>
                      <p className="text-caption text-fg-muted">
                        Đến {formatDate(promotion.endsAt) ?? '—'}
                        {promotion.remainingRedemptions !== null
                          ? ` · còn ${promotion.remainingRedemptions} lượt`
                          : ''}
                      </p>
                    </div>
                  ) : (
                    <span className="text-fg-muted">—</span>
                  );
                },
              },
              {
                header: 'Trạng thái',
                cell: (pkg) => (
                  <StatusBadge
                    label={pkg.status === 'ACTIVE' ? 'Đang mở bán' : 'Tạm ngừng bán'}
                    tone={pkg.status === 'ACTIVE' ? 'success' : 'neutral'}
                  />
                ),
              },
              {
                header: 'Thao tác',
                align: 'right',
                cell: (pkg) => (
                  <div className="flex items-center justify-end gap-1">
                    <StatusSwitch
                      checked={pkg.status === 'ACTIVE'}
                      label={`${pkg.status === 'ACTIVE' ? 'Ngừng bán' : 'Mở bán lại'} gói ${text(pkg, 'name')}`}
                      disabled={!resource.writable}
                      onChange={() => setConfirmToggle({ pkg, active: pkg.status === 'ACTIVE' })}
                    />
                    <RowIconButton
                      icon="edit"
                      label={`Sửa gói ${text(pkg, 'name')}`}
                      disabled={!canEdit}
                      onClick={() => setEditing(pkg)}
                    />
                    <RowIconButton
                      icon="chevronRight"
                      label={`Xem chi tiết gói ${text(pkg, 'name')}`}
                      onClick={() => setViewing(pkg)}
                    />
                  </div>
                ),
              },
            ]}
          />
        )}
        {resource.data ? (
          <div className="border-t border-border">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalCount={Number(resource.data.total)}
              disabled={resource.loading || resource.busy || term !== search.trim()}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        ) : null}
      </ListPanel>

      {/* CREATE / EDIT DIALOG */}
      {editing !== undefined ? (
        <MembershipPackageEditorDialog
          tenantId={tenantId ?? ''}
          open
          editing={editing}
          fields={fields.data ?? []}
          busy={resource.busy}
          feedback={<ResourceFeedback {...resource} />}
          onClose={() => setEditing(undefined)}
          onSave={handleSave}
        />
      ) : null}

      {viewing ? (
        <MembershipPackageDetailDialog
          pkg={viewing}
          fields={fields.data ?? []}
          canEdit={canEdit}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
        />
      ) : null}

      {/* CONFIRM TOGGLE STATUS DIALOG */}
      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={
          confirmToggle?.active
            ? `Ngừng bán gói ${text(confirmToggle.pkg, 'name')}?`
            : `Mở bán lại gói ${confirmToggle ? text(confirmToggle.pkg, 'name') : ''}?`
        }
        description={
          confirmToggle?.active
            ? 'Doanh nghiệp mới sẽ không chọn được gói này. Hội viên đang dùng vẫn giữ quyền lợi đến hết kỳ đã trả, nhưng không gia hạn được mà phải chọn gói khác. Bạn có thể mở bán lại bất cứ lúc nào.'
            : 'Gói hội viên này sẽ được hiển thị công khai để các doanh nghiệp mới có thể đăng ký gia nhập hiệp hội.'
        }
        confirmLabel={confirmToggle?.active ? 'Ngừng bán' : 'Mở bán lại'}
        confirmVariant={confirmToggle?.active ? 'danger' : 'primary'}
        busy={resource.busy}
        onCancel={() => setConfirmToggle(null)}
        onConfirm={() => void handleToggleStatus()}
      />
    </div>
  );
}
