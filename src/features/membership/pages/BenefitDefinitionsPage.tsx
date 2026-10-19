import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState, useMemo, type FormEvent } from 'react';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { benefitApi, type AdminBenefitDefinition } from '../model/benefitContracts';
import {
  defaultWhenUnsetLabel,
  measureLabel,
  resetLabel,
  serviceLabel,
} from '../model/benefitLabels';

const base = benefitApi + '/admin/membership-benefit-definitions';
const ERRORS: Record<string, string> = {
  CONCURRENCY_CONFLICT: 'Quyền lợi vừa được thay đổi ở nơi khác. Tải lại trang rồi thử lại.',
  INVALID_BENEFIT_DEFINITION: 'Thông tin chưa hợp lệ. Kiểm tra tên, đơn vị và thứ tự hiển thị.',
  BENEFIT_NOT_FOUND: 'Quyền lợi không còn tồn tại. Tải lại trang.',
};
const errorText = (error: unknown) => {
  const normalized = normalizeError(error);
  return (normalized.code && ERRORS[normalized.code]) || getErrorMessage(normalized);
};

/** SA catalog of member-package benefits. Benefits ship with the code that enforces them, so SA
 *  only edits how they are presented and whether associations may still configure them. */
export function BenefitDefinitionsPage() {
  const list = useResource<AdminBenefitDefinition[]>(base);
  const [editing, setEditing] = useState<string>();
  const [toggling, setToggling] = useState<AdminBenefitDefinition>();
  const [failure, setFailure] = useState<string>();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const items = list.data ?? [];
  const offered = items.filter((item) => item.status === 'ACTIVE').length;
  const paused = items.length - offered;
  const totalUses = items.reduce((acc, cur) => acc + (cur.recordedUses ?? 0), 0);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
    });
  }, [items, search, statusFilter]);

  async function setOffered(item: AdminBenefitDefinition) {
    const result = await list.mutate(
      `${base}/${encodeURIComponent(item.code)}/${item.status === 'ACTIVE' ? 'deactivate' : 'activate'}`,
      { version: item.version },
    );
    setToggling(undefined);
    setFailure(result.status === 'error' ? errorText(result.error) : undefined);
    if (result.status === 'error') list.reload();
  }

  return (
    <ManagementWorkspace
      category="Quyền lợi hội viên"
      icon="sparkles"
      header={
        <>
          <PageHeader
            title="Danh mục quyền lợi gói hội viên"
            description="Các tính năng và hạn mức kỹ thuật được kiểm soát theo gói hội viên. Hiệp hội lựa chọn quyền lợi và thiết lập giới hạn khi phát hành gói."
          />
        </>
      }
      feedback={<>{failure ? <Alert tone="danger">{failure}</Alert> : null}</>}
      summary={
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Tổng quyền lợi
              </p>
              <p className="mt-2 text-2xl font-bold text-fg">{!list.data ? '—' : items.length}</p>
              <span className="text-xs text-fg-muted">Định nghĩa trong hệ thống</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-emerald-600 uppercase tracking-wider">
                Đang mở bán
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-600">
                {!list.data ? '—' : offered}
              </p>
              <span className="text-xs text-fg-muted">Hiệp hội có thể gán vào gói</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-amber-600 uppercase tracking-wider">
                Tạm ngừng bán
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-600">{!list.data ? '—' : paused}</p>
              <span className="text-xs text-fg-muted">Không áp dụng cho gói mới</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-blue-600 uppercase tracking-wider">
                Tổng lượt sử dụng
              </p>
              <p className="mt-2 text-2xl font-bold text-blue-600">
                {!list.data ? '—' : totalUses.toLocaleString('vi-VN')}
              </p>
              <span className="text-xs text-fg-muted">Đã ghi nhận toàn nền tảng</span>
            </div>
          </div>
        </>
      }
      toolbar={
        <>
          <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-fg-muted">
                  <Icon name="search" className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  className="w-full min-h-11 rounded-lg border border-border bg-page pl-9 pr-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs transition-colors"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã quyền lợi..."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="min-h-11 rounded-lg border border-border bg-page px-3 py-2 text-sm text-fg focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang mở bán</option>
                  <option value="INACTIVE">Ngừng bán</option>
                </select>

                {(search || statusFilter) && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('');
                    }}
                  >
                    Đặt lại
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      }
      aside={
        <>
          <Alert>
            Mỗi quyền lợi gắn với logic kiểm tra hạn mức thực thi trong Backend
            (IAM/Event/B2B/Community). Super Admin chỉ cấu hình cách hiển thị và việc cho phép các
            hiệp hội lựa chọn vào gói.
          </Alert>
        </>
      }
      dialogs={
        <>
          <ConfirmDialog
            open={!!toggling}
            title={
              toggling?.status === 'ACTIVE'
                ? `Ngừng bán “${toggling.name}”?`
                : `Mở bán lại “${toggling?.name ?? ''}”?`
            }
            description={
              toggling?.status === 'ACTIVE'
                ? 'Hiệp hội sẽ không thể thêm hoặc đổi hạn mức của quyền lợi này khi tạo, sửa gói. Gói đang bán và kỳ hội viên đã mua giữ nguyên cấu hình hiện có.'
                : 'Hiệp hội có thể chọn và đặt hạn mức cho quyền lợi này trong gói trở lại.'
            }
            confirmLabel={toggling?.status === 'ACTIVE' ? 'Ngừng bán' : 'Mở bán lại'}
            confirmVariant={toggling?.status === 'ACTIVE' ? 'danger' : 'primary'}
            busy={list.busy}
            onCancel={() => setToggling(undefined)}
            onConfirm={() => toggling && void setOffered(toggling)}
          />
        </>
      }
    >
      {list.error && !list.data ? (
        <ErrorBlock error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock />
      ) : filteredItems.length === 0 ? (
        <EmptyBlock
          icon="check"
          title="Không tìm thấy quyền lợi"
          description="Không có quyền lợi nào khớp với từ khóa tìm kiếm hoặc bộ lọc đã chọn."
        />
      ) : (
        <ul className="grid gap-4">
          {filteredItems.map((item) => (
            <li
              key={item.code}
              className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-xs hover:border-primary/30 transition-colors"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-subtle border border-border text-fg font-semibold">
                      {item.code}
                    </span>
                    <span className="text-xs text-fg-muted">
                      Thứ tự hiển thị: #{item.displayOrder}
                    </span>
                  </div>
                  <h2 className="text-title font-bold text-fg">{item.name}</h2>
                  {item.description ? (
                    <p className="mt-1 text-sm text-fg-secondary leading-relaxed">
                      {item.description}
                    </p>
                  ) : null}
                </div>
                <StatusBadge
                  label={item.status === 'ACTIVE' ? 'Đang mở bán' : 'Ngừng bán'}
                  tone={item.status === 'ACTIVE' ? 'success' : 'warning'}
                />
              </div>

              <dl className="grid gap-3 rounded-lg border border-border/60 bg-page/50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <Fact label="Cách đếm hạn mức" value={measureLabel(item.measureKind)} />
                <Fact label="Chu kỳ làm mới" value={resetLabel(item.resetPeriod)} />
                <Fact label="Đơn vị tính" value={item.unit} />
                <Fact
                  label="Gói chưa đặt hạn mức"
                  value={defaultWhenUnsetLabel(item.defaultWhenUnset)}
                />
                <Fact label="Dịch vụ kiểm tra" value={serviceLabel(item.enforcedBy)} />
                <Fact
                  label="Thống kê áp dụng"
                  value={
                    item.restrictingPackages > 0
                      ? `${item.restrictingPackages} gói của ${item.restrictingAssociations} hiệp hội`
                      : 'Chưa có gói áp dụng'
                  }
                />
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted font-medium bg-subtle px-3 py-1.5 rounded-md">
                  <Icon name="check" className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    {item.recordedUses.toLocaleString('vi-VN')} lượt sử dụng đã ghi nhận trên hệ
                    thống
                  </span>
                </span>

                {editing !== item.code && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      className="text-xs"
                      disabled={!list.writable}
                      onClick={() => setEditing(item.code)}
                    >
                      Sửa hiển thị
                    </Button>
                    <Button
                      variant="outline"
                      className="text-xs"
                      disabled={!list.writable}
                      onClick={() => setToggling(item)}
                    >
                      {item.status === 'ACTIVE' ? 'Ngừng bán' : 'Mở bán lại'}
                    </Button>
                  </div>
                )}
              </div>

              {item.status !== 'ACTIVE' ? (
                <p className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200 dark:border-amber-900/50">
                  Lưu ý: Quyền lợi đang ngừng bán. Các hiệp hội không thể thêm mới quyền lợi này vào
                  gói. Các hội viên đã mua gói trước đó vẫn duy trì quyền lợi theo hợp đồng đã cấp.
                </p>
              ) : null}

              {editing === item.code ? (
                <div className="mt-2 pt-4 border-t border-border">
                  <EditForm
                    item={item}
                    busy={!list.writable}
                    onCancel={() => setEditing(undefined)}
                    onSave={async (body) => {
                      const result = await list.mutate(
                        `${base}/${encodeURIComponent(item.code)}`,
                        body,
                        'PUT',
                      );
                      if (result.status === 'success') setEditing(undefined);
                      else list.reload();
                      return result.status === 'error' ? errorText(result.error) : undefined;
                    }}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </ManagementWorkspace>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="font-medium text-fg">{value}</dd>
    </div>
  );
}

interface EditBody {
  version: number;
  name: string;
  description: string | null;
  unit: string;
  displayOrder: number;
}

function EditForm({
  item,
  busy,
  onSave,
  onCancel,
}: {
  item: AdminBenefitDefinition;
  busy: boolean;
  onSave: (body: EditBody) => Promise<string | undefined>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description ?? '');
  const [unit, setUnit] = useState(item.unit);
  const [order, setOrder] = useState(String(item.displayOrder));
  const [error, setError] = useState<string>();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const displayOrder = Number(order);
    if (!name.trim() || !unit.trim()) return setError('Nhập tên và đơn vị.');
    if (!Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 100000)
      return setError('Thứ tự hiển thị là số nguyên từ 0 đến 100000.');
    setError(
      await onSave({
        version: item.version,
        name: name.trim(),
        description: description.trim() || null,
        unit: unit.trim(),
        displayOrder,
      }),
    );
  }
  return (
    <form
      aria-label={`Sửa ${item.name}`}
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5 shadow-xs"
      onSubmit={(event) => void submit(event)}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Tên quyền lợi"
          required
          maxLength={150}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          label="Đơn vị"
          required
          maxLength={80}
          hint="Hiển thị cạnh con số, ví dụ “lượt”, “câu hỏi”."
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
        />
      </div>
      <TextAreaField
        label="Mô tả"
        maxLength={4000}
        rows={3}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <div className="sm:max-w-xs">
        <TextField
          label="Thứ tự hiển thị"
          type="number"
          min={0}
          max={100000}
          step={1}
          hint="Số nhỏ hiển thị trước."
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy} disabled={busy}>
          Lưu thay đổi
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
