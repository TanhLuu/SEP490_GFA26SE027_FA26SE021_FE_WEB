import { useState, useMemo } from 'react';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, type Row } from '@/shared/types/records';
import {
  Button,
  ConfirmDialog,
  DataTable,
  EmptyBlock,
  FormDialog,
  Pagination,
  Panel,
  StatusBadge,
  TextField,
  DetailList,
} from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { associationPath } from '../model/membershipContracts';
import { allowanceApi, type AllowanceField } from '../model/allowanceContracts';
import { MembershipPackageEditorDialog } from '../components/MembershipPackageEditorDialog';
import { formatDate, formatMoney } from '@/shared/utils/formatMoney';
import { describeDiscount, type PackagePromotionOffer } from '../model/promotionContracts';

export function PackagesPanel() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;

  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>(); // null = create new, Row = edit, undefined = closed
  const [viewing, setViewing] = useState<Row | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ pkg: Row; active: boolean } | null>(null);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ACTIVE' | 'INACTIVE'>('all');
  const [cycleFilter, setCycleFilter] = useState<'all' | 'YEARLY' | 'MONTHLY'>('all');

  const base = `${associationPath(tenantId ?? '')}/membership-packages`;
  const resource = useResource<Row>(tenantId ? base : null, { page, pageSize: 20 });
  const items = rows(resource.data?.items ?? []);

  const fields = useResource<AllowanceField[]>(allowanceApi + '/membership-allowance-fields');
  const canEdit = resource.writable;

  async function handleSave(fields: Row) {
    const id = editing ? text(editing, 'packageId') : null;
    const result = await resource.mutate(
      `${base}${id ? `/${id}` : ''}`,
      fields,
      id ? 'PUT' : 'POST',
    );
    if (result.status === 'success') {
      setEditing(undefined);
    }
  }

  async function handleToggleStatus() {
    if (!confirmToggle) return;
    const { pkg, active } = confirmToggle;
    const packageId = text(pkg, 'packageId');
    await resource.mutate(`${base}/${packageId}/${active ? 'deactivate' : 'activate'}`, {});
    setConfirmToggle(null);
  }

  // Filtered packages
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const name = text(item, 'name').toLowerCase();
      const code = text(item, 'code').toLowerCase();
      const query = search.trim().toLowerCase();

      if (query && !name.includes(query) && !code.includes(query)) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (cycleFilter !== 'all' && item.billingCycle !== cycleFilter) {
        return false;
      }
      return true;
    });
  }, [items, search, statusFilter, cycleFilter]);

  const totalPages = resource.data?.total ? Math.ceil(Number(resource.data.total) / 20) : 1;

  return (
    <div className="flex flex-col gap-6">
      {/* TOOLBAR: SEARCH, FILTERS & ACTION */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-card md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col items-start gap-3">
          <div className="w-full md:max-w-xs">
            <TextField
              label="Tìm kiếm gói"
              placeholder="Tìm theo tên hoặc mã gói..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption font-medium text-fg-secondary">Trạng thái:</span>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  statusFilter === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('ACTIVE')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  statusFilter === 'ACTIVE'
                    ? 'bg-success text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Đang bán
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('INACTIVE')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  statusFilter === 'INACTIVE'
                    ? 'bg-fg-muted text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Ngừng bán
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-l border-border pl-3">
              <span className="text-caption font-medium text-fg-secondary">Chu kỳ:</span>
              <button
                type="button"
                onClick={() => setCycleFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  cycleFilter === 'all'
                    ? 'bg-primary text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => setCycleFilter('YEARLY')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  cycleFilter === 'YEARLY'
                    ? 'bg-primary text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Năm
              </button>
              <button
                type="button"
                onClick={() => setCycleFilter('MONTHLY')}
                className={`rounded-lg px-2.5 py-1 text-caption font-medium transition-colors ${
                  cycleFilter === 'MONTHLY'
                    ? 'bg-primary text-white'
                    : 'bg-subtle text-fg-secondary hover:bg-subtle/80'
                }`}
              >
                Tháng
              </button>
            </div>
          </div>
        </div>

        <Button disabled={!canEdit} onClick={() => setEditing(null)} className="shrink-0">
          + Thêm gói hội viên
        </Button>
      </div>

      {/* FEEDBACK STATE */}
      {editing === undefined ? <ResourceFeedback {...resource} /> : null}
      <ResourceFeedback {...fields} />

      {/* EMPTY STATES */}
      {items.length === 0 && !resource.loading ? (
        <EmptyBlock
          icon="payments"
          title="Chưa có gói hội viên nào"
          description="Hiệp hội chưa tạo gói hội viên. Hãy tạo gói đầu tiên để các doanh nghiệp có thể đăng ký gia nhập và tham gia các hoạt động kết nối."
          action={
            <Button disabled={!canEdit} onClick={() => setEditing(null)}>
              Tạo gói hội viên đầu tiên
            </Button>
          }
        />
      ) : null}

      {items.length > 0 && filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
          <p className="text-body text-fg-secondary">
            Không tìm thấy gói hội viên nào khớp với bộ lọc.
          </p>
          <Button
            variant="ghost"
            className="mt-3"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setCycleFilter('all');
            }}
          >
            Đặt lại bộ lọc
          </Button>
        </div>
      ) : null}

      {/* PACKAGE LIST */}
      {filteredItems.length > 0 ? (
        <Panel title="Danh sách gói hội viên" flush>
          <DataTable<Row>
            caption="Danh sách gói hội viên"
            rows={filteredItems}
            rowKey={(pkg) => text(pkg, 'packageId')}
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
                align: 'center',
                cell: (pkg) => (
                  <div className="flex min-w-max items-center justify-center gap-2">
                    <Button variant="outline" onClick={() => setViewing(pkg)}>
                      Chi tiết
                    </Button>
                    <Button variant="primary" disabled={!canEdit} onClick={() => setEditing(pkg)}>
                      Sửa gói
                    </Button>
                    <Button
                      variant={pkg.status === 'ACTIVE' ? 'warning' : 'outline'}
                      className={
                        pkg.status === 'INACTIVE'
                          ? 'border-success text-success hover:bg-success/10'
                          : ''
                      }
                      disabled={!resource.writable}
                      onClick={() => setConfirmToggle({ pkg, active: pkg.status === 'ACTIVE' })}
                    >
                      {pkg.status === 'ACTIVE' ? 'Ngừng bán' : 'Mở bán lại'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Panel>
      ) : null}

      {/* PAGINATION */}
      {resource.data && totalPages > 1 ? (
        <div className="mt-4 rounded-xl border border-border bg-surface shadow-card">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalCount={Number(resource.data.total)}
            disabled={resource.loading || resource.busy}
            onPageChange={setPage}
          />
        </div>
      ) : null}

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
        <FormDialog
          open
          size="xl"
          title={`Chi tiết gói: ${text(viewing, 'name')}`}
          description="Thông tin giá, quyền lợi và chương trình ưu đãi đang áp dụng cho gói."
          onClose={() => setViewing(null)}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setViewing(null)}>
                Đóng
              </Button>
              <Button
                disabled={!canEdit}
                onClick={() => {
                  setEditing(viewing);
                  setViewing(null);
                }}
              >
                Sửa gói
              </Button>
            </div>
          }
        >
          <div className="space-y-6">
            <DetailList
              items={[
                { label: 'Tên gói', value: text(viewing, 'name') },
                { label: 'Mã gói', value: text(viewing, 'code') },
                {
                  label: 'Trạng thái',
                  value: viewing.status === 'ACTIVE' ? 'Đang mở bán' : 'Tạm ngừng bán',
                },
                {
                  label: 'Giá / chu kỳ',
                  value: `${formatMoney(Number(viewing.price)) ?? '—'} đ / ${viewing.billingCycle === 'YEARLY' ? 'năm' : 'tháng'}`,
                },
                { label: 'Mô tả', value: viewing.description || 'Chưa có mô tả', wide: true },
              ]}
            />

            <section className="space-y-3">
              <h3 className="text-title text-fg">Hạn mức sử dụng</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {(fields.data ?? []).map((field) => {
                  const value = viewing[field.fieldName];
                  const limit =
                    value === 0
                      ? 'Không cho dùng'
                      : value == null
                        ? field.fieldName === 'aiQuestionsPerMonth'
                          ? 'Theo hạn mức gói hiệp hội'
                          : 'Không giới hạn'
                        : `${value} ${field.unit}`;
                  return (
                    <div key={field.fieldName} className="rounded-lg border border-border p-3">
                      <p className="text-caption text-fg-muted">{field.name}</p>
                      <p className="mt-1 text-body font-medium text-fg">{limit}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {viewing.promotion ? (
              <section className="space-y-2">
                <h3 className="text-title text-fg">Khuyến mãi đang áp dụng</h3>
                {(() => {
                  const promotion = viewing.promotion as PackagePromotionOffer;
                  return (
                    <DetailList
                      items={[
                        { label: 'Tên chương trình', value: promotion.name },
                        {
                          label: 'Mức ưu đãi',
                          value: describeDiscount(
                            promotion.discountType,
                            promotion.discountValue,
                            promotion.maxDiscountAmount,
                          ),
                        },
                        {
                          label: 'Áp dụng cho mua mới',
                          value: promotion.newPurchaseDiscount === null ? 'Không' : 'Có',
                        },
                        {
                          label: 'Áp dụng khi gia hạn',
                          value: promotion.renewalDiscount === null ? 'Không' : 'Có',
                        },
                        {
                          label: 'Kết thúc',
                          value: formatDate(promotion.endsAt) ?? '—',
                        },
                        {
                          label: 'Lượt còn lại',
                          value:
                            promotion.remainingRedemptions === null
                              ? 'Không giới hạn'
                              : promotion.remainingRedemptions,
                        },
                      ]}
                    />
                  );
                })()}
              </section>
            ) : null}
          </div>
        </FormDialog>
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
            ? 'Khi ngừng bán, các doanh nghiệp mới sẽ không thể lựa chọn gói này. Các hội viên đang sử dụng gói vẫn tiếp tục được duy trì quyền lợi đến hết kỳ thanh toán.'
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
