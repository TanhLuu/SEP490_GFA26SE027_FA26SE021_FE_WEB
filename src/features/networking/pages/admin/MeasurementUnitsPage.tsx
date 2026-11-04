import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useState, type FormEvent } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  CheckboxField,
  ConfirmDialog,
  FormDialog,
  Icon,
  PageHeader,
  Panel,
  Pagination,
  SelectField,
  StatusBadge,
  TextField,
} from '@/shared/ui';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { measurementUnitsApi } from '../../api/measurementUnitsApi';
import type { MeasurementUnit } from '../../model/contracts';
import { b2bErrorMessage } from '../../model/b2bModel';

export function MeasurementUnitsPage() {
  const [query, setQuery] = useState({ search: '', active: '', page: 1, pageSize: 20 });
  const load = useCallback(
    (signal: AbortSignal) => measurementUnitsApi.list(query, signal, true),
    [query],
  );
  const units = useAsyncResource(load);
  const [editing, setEditing] = useState<MeasurementUnit | null | undefined>();
  const [removing, setRemoving] = useState<MeasurementUnit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remove = useSubmitAction((signal, unit: MeasurementUnit) =>
    measurementUnitsApi.remove(unit, signal),
  );
  async function deleteUnit() {
    if (!removing) return;
    setError(null);
    const result = await remove.run(removing);
    if (result.status === 'success') {
      setRemoving(null);
      if (units.data?.items.length === 1 && query.page > 1)
        setQuery({ ...query, page: query.page - 1 });
      else units.reload();
    } else if (result.status === 'error') {
      setError(b2bErrorMessage(result.error));
      units.reload();
    }
  }
  return (
    <ManagementWorkspace
      category="Danh mục B2B"
      icon="platform"
      header={
        <>
          <PageHeader
            title="Đơn vị tính"
            description="Danh mục dùng chung cho bài mua, bán: cái, lon, thùng, gói dịch vụ… Doanh nghiệp chọn từ danh mục này."
            meta={<UnitHelpTooltip />}
            actions={<Button onClick={() => setEditing(null)}>Thêm đơn vị tính</Button>}
          />
        </>
      }
      dialogs={
        <>
          {editing !== undefined ? (
            <UnitEditor
              key={editing?.measurementUnitId ?? 'new'}
              unit={editing}
              onClose={() => setEditing(undefined)}
              onSaved={() => {
                setEditing(undefined);
                setQuery({ ...query, page: 1 });
                units.reload();
              }}
            />
          ) : null}
          <ConfirmDialog
            open={!!removing}
            title={`Xóa đơn vị “${removing?.name ?? ''}”?`}
            description="Đơn vị đã được dùng trong bài đăng không thể xóa. Bạn có thể sửa và chọn ngừng sử dụng."
            confirmLabel="Xóa đơn vị"
            busy={remove.pending}
            onConfirm={() => void deleteUnit()}
            onCancel={() => setRemoving(null)}
          >
            {error ? <Alert tone="danger">{error}</Alert> : null}
          </ConfirmDialog>
        </>
      }
    >
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Tìm đơn vị tính"
            placeholder="Tên hoặc mã đơn vị"
            value={query.search}
            maxLength={200}
            onChange={(event) => setQuery({ ...query, search: event.target.value, page: 1 })}
          />
          <SelectField
            label="Trạng thái"
            value={query.active}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'true', label: 'Đang sử dụng' },
              { value: 'false', label: 'Ngừng sử dụng' },
            ]}
            onChange={(event) => setQuery({ ...query, active: event.target.value, page: 1 })}
          />
        </div>
        {error && !removing ? <Alert tone="danger">{error}</Alert> : null}
        <ResourceView resource={units} describe={b2bErrorMessage}>
          {(data) => (
            <>
              {!data.items.length ? (
                <p className="text-body text-fg-secondary">
                  Chưa có đơn vị tính. Thêm đơn vị để doanh nghiệp chọn khi đăng bài.
                </p>
              ) : (
                <ul className="divide-y divide-border" aria-label="Danh sách đơn vị tính">
                  {data.items.map((item) => (
                    <li
                      key={item.measurementUnitId}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div>
                        <p className="font-semibold text-fg">{item.name}</p>
                        <p className="break-all text-caption text-fg-muted">Mã: {item.code}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          label={item.isActive ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                          tone={item.isActive ? 'success' : 'neutral'}
                        />
                        <Button
                          variant="outline"
                          aria-label={`Sửa ${item.name}`}
                          onClick={() => setEditing(item)}
                        >
                          Sửa
                        </Button>
                        <Button
                          variant="danger"
                          aria-label={`Xóa ${item.name}`}
                          onClick={() => {
                            setError(null);
                            setRemoving(item);
                          }}
                        >
                          Xóa
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {data.totalCount > data.pageSize ? (
                <Pagination
                  page={data.page}
                  totalPages={Math.ceil(data.totalCount / data.pageSize)}
                  totalCount={data.totalCount}
                  onPageChange={(page) => setQuery({ ...query, page })}
                />
              ) : null}
            </>
          )}
        </ResourceView>
      </Panel>
    </ManagementWorkspace>
  );
}

function UnitHelpTooltip() {
  return (
    <span className="unit-help-tooltip group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Hướng dẫn về đơn vị tính"
        aria-describedby="unit-help-tooltip-content"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="unit-help-tooltip-content"
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-surface p-4 text-left text-sm font-normal leading-relaxed text-fg-secondary opacity-0 shadow-overlay transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:left-1/2 sm:-translate-x-1/2"
      >
        Dùng tên ngắn, dễ hiểu để doanh nghiệp chọn khi đăng bài mua bán. Ngừng sử dụng đơn vị cũ
        thay vì xóa khi đã có bài đăng liên quan.
      </span>
    </span>
  );
}

function UnitEditor({
  unit,
  onClose,
  onSaved,
}: {
  unit: MeasurementUnit | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState({
    name: unit?.name ?? '',
    isActive: unit?.isActive ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const save = useSubmitAction((signal) =>
    measurementUnitsApi.save(
      unit?.measurementUnitId,
      { ...draft, expectedVersion: unit?.version },
      signal,
    ),
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim() || draft.name.trim().length > 100) {
      setError('Nhập tên đơn vị, tối đa 100 ký tự.');
      return;
    }
    setError(null);
    const result = await save.run();
    if (result.status === 'success') onSaved();
    else if (result.status === 'error') setError(b2bErrorMessage(result.error));
  }
  return (
    <FormDialog
      open
      title={unit ? 'Sửa đơn vị tính' : 'Thêm đơn vị tính'}
      busy={save.pending}
      onClose={onClose}
    >
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <p className="text-caption text-fg-secondary">
          {unit ? `Mã đơn vị: ${unit.code}` : 'Mã đơn vị được tạo tự động sau khi lưu.'}
        </p>
        <TextField
          label="Tên đơn vị"
          required
          maxLength={100}
          value={draft.name}
          disabled={save.pending}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <CheckboxField
          label="Đang sử dụng"
          checked={draft.isActive}
          disabled={save.pending}
          onChange={(isActive) => setDraft({ ...draft, isActive })}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={save.pending} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" loading={save.pending}>
            Lưu đơn vị
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
