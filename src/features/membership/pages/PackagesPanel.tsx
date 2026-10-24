import { useState, useMemo } from 'react';
import { useAuth } from '@/core/auth';
import { useWorkflowResource as useResource } from '@/features/membership/model/useWorkflowResource';
import { rows, text, type Row } from '@/shared/types/records';
import { Button, ConfirmDialog, EmptyBlock, Icon, Pagination, TextField } from '@/shared/ui';
import { ResourceFeedback } from '@/shared/ui/RecordView';
import { associationPath } from '../model/membershipContracts';
import {
  allowanceFieldsPath,
  hasPackageAllowanceFields,
  type AllowanceField,
} from '../model/packageAllowances';
import { MembershipPackageCard } from '../components/MembershipPackageCard';
import { MembershipPackageEditorDialog } from '../components/MembershipPackageEditorDialog';

export function PackagesPanel() {
  const { accessContext } = useAuth();
  const tenantId = accessContext.status === 'resolved' ? accessContext.scopeId : null;

  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null | undefined>(); // null = create new, Row = edit, undefined = closed
  const [confirmToggle, setConfirmToggle] = useState<{ pkg: Row; active: boolean } | null>(null);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ACTIVE' | 'INACTIVE'>('all');
  const [cycleFilter, setCycleFilter] = useState<'all' | 'YEARLY' | 'MONTHLY'>('all');

  const base = `${associationPath(tenantId ?? '')}/membership-packages`;
  const resource = useResource<Row>(tenantId ? base : null, { page, pageSize: 20 });
  const items = rows(resource.data?.items ?? []);

  const definitions = useResource<AllowanceField[]>(tenantId ? allowanceFieldsPath : null);
  const aiQuestionLimit = useResource<{ maxQuestionsPerMemberMonth: number }>(
    tenantId ? `${associationPath(tenantId)}/ai-question-limit` : null,
  );
  const canEdit =
    resource.writable &&
    definitions.writable &&
    aiQuestionLimit.writable &&
    hasPackageAllowanceFields(definitions.data ?? []);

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

  // Key metrics
  const totalCount = items.length;
  const activeCount = items.filter((i) => i.status === 'ACTIVE').length;
  const inactiveCount = items.filter((i) => i.status === 'INACTIVE').length;
  const promoCount = items.filter((i) => Boolean(i.promotion)).length;

  const totalPages = resource.data?.total ? Math.ceil(Number(resource.data.total) / 20) : 1;

  return (
    <div className="flex flex-col gap-6">
      {/* OVERVIEW / KPI STATS */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon name="payments" className="h-6 w-6" />
          </div>
          <div>
            <div className="text-caption font-medium text-fg-secondary">Tổng số gói</div>
            <div className="text-h3 font-bold text-fg">{totalCount}</div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-success/15 text-success">
            <Icon name="check" className="h-6 w-6" />
          </div>
          <div>
            <div className="text-caption font-medium text-fg-secondary">Đang mở bán</div>
            <div className="text-h3 font-bold text-success">{activeCount}</div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-muted">
            <Icon name="close" className="h-6 w-6" />
          </div>
          <div>
            <div className="text-caption font-medium text-fg-secondary">Tạm ngừng bán</div>
            <div className="text-h3 font-bold text-fg-muted">{inactiveCount}</div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-card">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
            <Icon name="sparkles" className="h-6 w-6" />
          </div>
          <div>
            <div className="text-caption font-medium text-fg-secondary">Có khuyến mãi</div>
            <div className="text-h3 font-bold text-amber-600">{promoCount}</div>
          </div>
        </div>
      </div>

      {/* TOOLBAR: SEARCH, FILTERS & ACTION */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-card md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="w-full md:max-w-xs">
            <TextField
              label="Tìm kiếm gói"
              placeholder="Tìm theo tên hoặc mã gói..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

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

        <Button disabled={!canEdit} onClick={() => setEditing(null)} className="shrink-0">
          + Thêm gói hội viên
        </Button>
      </div>

      {/* FEEDBACK STATE */}
      {editing === undefined ? <ResourceFeedback {...resource} /> : null}
      <ResourceFeedback {...definitions} />
      <ResourceFeedback {...aiQuestionLimit} />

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

      {/* PACKAGE CARDS GRID */}
      {filteredItems.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((pkg) => (
            <MembershipPackageCard
              key={text(pkg, 'packageId')}
              pkg={pkg}
              definitions={definitions.data ?? []}
              writable={resource.writable}
              editable={canEdit}
              onEdit={(target) => setEditing(target)}
              onToggleStatus={(target, active) => setConfirmToggle({ pkg: target, active })}
            />
          ))}
        </div>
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
          open
          editing={editing}
          definitions={definitions.data ?? []}
          aiQuestionLimit={aiQuestionLimit.data?.maxQuestionsPerMemberMonth}
          busy={resource.busy}
          feedback={<ResourceFeedback {...resource} />}
          onClose={() => setEditing(undefined)}
          onSave={handleSave}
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
