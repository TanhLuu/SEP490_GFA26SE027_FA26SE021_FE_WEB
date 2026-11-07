import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useCallback, useRef, useState, type FormEvent } from 'react';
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
import { MeasurementUnitPicker } from '../../components/MeasurementUnitPicker';

/** "m2" → "m²", "cm3" → "cm³", "ft2" → "ft²": a 2 or 3 written right after a unit letter. */
function superscriptPowers(name: string) {
  return name.replace(
    /([a-zA-Z])([23])(?![0-9])/g,
    (_, unit: string, power: string) => unit + (power === '2' ? '²' : '³'),
  );
}

/** "1 tấn = 1.000 kg" for a unit with a standard conversion. */
function conversionText(unit: MeasurementUnit) {
  if (!unit.baseUnitId || unit.factorToBase == null) return null;
  return `1 ${unit.name} = ${unit.factorToBase.toLocaleString('vi-VN', { maximumFractionDigits: 10 })} ${unit.baseUnitName ?? ''}`;
}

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
                        {conversionText(item) ? (
                          <p className="text-caption text-fg-secondary">
                            Quy đổi: {conversionText(item)}
                          </p>
                        ) : item.isStandard ? (
                          <p className="text-caption text-fg-secondary">Đơn vị gốc của quy đổi</p>
                        ) : null}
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
        <span className="mt-2 block">
          Quy đổi chuẩn: khai đơn vị gốc và hệ số cho quy đổi cố định (1 tấn = 1.000 kg). Chỉ một
          cấp; không khai quy đổi phụ thuộc vùng hoặc mặt hàng (chục, sào, kg ↔ lít). Thùng, bao… do
          doanh nghiệp khai quy cách đóng gói trong bài.
        </span>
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
    baseUnitId: unit?.baseUnitId ?? '',
    baseUnitName: unit?.baseUnitName ?? '',
    factorToBase: unit?.factorToBase?.toString() ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  /** Inserts a symbol at the cursor of the name field (or at the end) and keeps focus there. */
  function insertSymbol(symbol: string) {
    const input = nameInput.current;
    const start = input?.selectionStart ?? draft.name.length;
    const end = input?.selectionEnd ?? draft.name.length;
    const name = (draft.name.slice(0, start) + symbol + draft.name.slice(end)).slice(0, 100);
    setDraft({ ...draft, name });
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + symbol.length, start + symbol.length);
    });
  }
  const factor = draft.factorToBase.trim() === '' ? null : Number(draft.factorToBase);
  const save = useSubmitAction((signal) =>
    measurementUnitsApi.save(
      unit?.measurementUnitId,
      {
        name: draft.name,
        isActive: draft.isActive,
        expectedVersion: unit?.version,
        baseUnitId: draft.baseUnitId || null,
        factorToBase: draft.baseUnitId ? factor : null,
      },
      signal,
    ),
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim() || draft.name.trim().length > 100) {
      setError('Nhập tên đơn vị, tối đa 100 ký tự.');
      return;
    }
    if (
      draft.baseUnitId &&
      (factor === null ||
        !Number.isFinite(factor) ||
        factor <= 0 ||
        Number(factor.toFixed(10)) !== factor)
    ) {
      setError('Nhập hệ số quy đổi là số dương, tối đa 10 số thập phân.');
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
          ref={nameInput}
          label="Tên đơn vị"
          required
          maxLength={100}
          value={draft.name}
          disabled={save.pending}
          hint="Gõ m2, m3… rồi bấm “Đổi m2 → m², m3 → m³”, hoặc chèn ký tự bằng các nút bên dưới."
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <div className="-mt-2 flex flex-wrap items-center gap-2" aria-label="Chèn ký tự đặc biệt">
          <span className="text-caption text-fg-secondary">Chèn ký tự:</span>
          {['²', '³', '°', 'µ'].map((symbol) => (
            <Button
              key={symbol}
              type="button"
              variant="outline"
              disabled={save.pending}
              aria-label={`Chèn ký tự ${symbol}`}
              onClick={() => insertSymbol(symbol)}
            >
              {symbol}
            </Button>
          ))}
          <Button
            type="button"
            variant="ghost"
            disabled={save.pending || !/[23]/.test(draft.name)}
            onClick={() => setDraft({ ...draft, name: superscriptPowers(draft.name) })}
          >
            Đổi m2 → m², m3 → m³
          </Button>
        </div>
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border p-4">
          <legend className="px-1 text-body font-medium text-fg">Quy đổi chuẩn (tùy chọn)</legend>
          <p className="text-caption text-fg-secondary">
            Ví dụ: tấn có đơn vị gốc kg, hệ số 1.000. Để trống nếu đơn vị không có quy đổi cố định.
          </p>
          <MeasurementUnitPicker
            label="Đơn vị gốc"
            id={draft.baseUnitId}
            name={draft.baseUnitName}
            excludeId={unit?.measurementUnitId}
            disabled={save.pending}
            onChange={(baseUnitId, baseUnitName) =>
              setDraft({
                ...draft,
                baseUnitId,
                baseUnitName,
                factorToBase: baseUnitId ? draft.factorToBase : '',
              })
            }
          />
          {draft.baseUnitId ? (
            <TextField
              label={`1 ${draft.name.trim() || 'đơn vị này'} bằng bao nhiêu ${draft.baseUnitName}`}
              type="number"
              min="0.0000000001"
              step="any"
              required
              value={draft.factorToBase}
              disabled={save.pending}
              onChange={(event) => setDraft({ ...draft, factorToBase: event.target.value })}
            />
          ) : null}
        </fieldset>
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
