import { useState, type FormEvent } from 'react';
import { getErrorMessage, normalizeError } from '@/core/errors';
import { useResource } from '@/shared/hooks/useResource';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyBlock,
  ErrorBlock,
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
  const items = list.data ?? [];
  const offered = items.filter((item) => item.status === 'ACTIVE').length;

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
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Danh mục quyền lợi gói hội viên"
        description="Những hoạt động hệ thống có thể giới hạn theo gói. Hiệp hội chọn quyền lợi và đặt hạn mức khi tạo gói hội viên."
        meta={
          list.data ? (
            <span className="text-body text-fg-secondary">
              {items.length} quyền lợi · {offered} đang mở bán
            </span>
          ) : undefined
        }
      />
      <Alert>
        Mỗi quyền lợi gắn với đoạn mã kiểm tra hạn mức trong hệ thống, nên cách đếm, chu kỳ, dịch vụ
        kiểm tra và quy tắc cho gói chưa đặt hạn mức không đổi được ở đây. Muốn thêm quyền lợi mới,
        cần bổ sung cùng với phần kiểm tra trong hệ thống.
      </Alert>
      {failure ? <Alert tone="danger">{failure}</Alert> : null}
      {list.error && !list.data ? (
        <ErrorBlock error={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <EmptyBlock title="Chưa có quyền lợi nào." />
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <li
              key={item.code}
              className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-caption tracking-wide text-fg-muted">{item.code}</p>
                  <h2 className="text-title text-fg">{item.name}</h2>
                  {item.description ? (
                    <p className="mt-1 text-body text-fg-secondary">{item.description}</p>
                  ) : null}
                </div>
                <StatusBadge
                  label={item.status === 'ACTIVE' ? 'Đang mở bán' : 'Ngừng bán'}
                  tone={item.status === 'ACTIVE' ? 'success' : 'warning'}
                />
              </div>
              <dl className="grid gap-x-6 gap-y-3 text-body sm:grid-cols-2 lg:grid-cols-3">
                <Fact label="Cách đếm" value={measureLabel(item.measureKind)} />
                <Fact label="Chu kỳ" value={resetLabel(item.resetPeriod)} />
                <Fact label="Đơn vị" value={item.unit} />
                <Fact
                  label="Gói chưa đặt hạn mức"
                  value={defaultWhenUnsetLabel(item.defaultWhenUnset)}
                />
                <Fact label="Dịch vụ kiểm tra" value={serviceLabel(item.enforcedBy)} />
                <Fact label="Thứ tự hiển thị" value={String(item.displayOrder)} />
              </dl>
              <p className="rounded-lg bg-subtle/40 px-3 py-2 text-body text-fg-secondary">
                {item.restrictingPackages > 0
                  ? `Đang được giới hạn trong ${item.restrictingPackages} gói của ${item.restrictingAssociations} hiệp hội`
                  : 'Chưa gói nào giới hạn quyền lợi này'}
                {` · ${item.recordedUses.toLocaleString('vi-VN')} lượt sử dụng đã ghi nhận`}
              </p>
              {item.status !== 'ACTIVE' ? (
                <p className="text-caption text-fg-muted">
                  Ngừng bán: hiệp hội không thể thêm hoặc đổi cấu hình quyền lợi này trong gói. Gói
                  và kỳ hội viên đã mua vẫn giữ nguyên hạn mức đang có.
                </p>
              ) : null}
              {editing === item.code ? (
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
              ) : (
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    disabled={!list.writable}
                    onClick={() => setEditing(item.code)}
                  >
                    Sửa thông tin hiển thị
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!list.writable}
                    onClick={() => setToggling(item)}
                  >
                    {item.status === 'ACTIVE' ? 'Ngừng bán' : 'Mở bán lại'}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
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
    </div>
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
      className="flex flex-col gap-4 rounded-lg border border-border bg-subtle/20 p-4"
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
