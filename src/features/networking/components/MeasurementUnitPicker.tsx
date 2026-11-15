import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Alert, Button, FormDialog, TextField } from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { measurementUnitsApi } from '../api/measurementUnitsApi';
import { b2bErrorMessage } from '../model/b2bModel';
import type { MeasurementUnit } from '../model/contracts';
import { rankUnits, recentUnitIds, rememberUnit } from '../model/unitSearch';
interface Props {
  id: string;
  name: string;
  disabled: boolean;
  error?: string;
  /** Field label; defaults to "Đơn vị tính". */
  label?: string;
  /** A unit that may not be chosen here (e.g. the post's own unit for its packaging). */
  excludeId?: string;
  /** Only units that can be a conversion base (they have no base themselves). */
  baseOnly?: boolean;
  onChange: (id: string, name: string, unit?: MeasurementUnit) => void;
}
export function MeasurementUnitPicker(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="text-xs font-semibold text-fg-secondary">{props.label ?? 'Đơn vị tính'}</p>
      <Button
        type="button"
        variant="outline"
        disabled={props.disabled}
        aria-label={`${props.label ?? 'Đơn vị tính'}: ${props.name || 'Chưa chọn'}`}
        aria-invalid={!!props.error}
        className="w-full justify-between"
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 truncate">{props.name || 'Chọn đơn vị'}</span>
        <span aria-hidden="true">▾</span>
      </Button>
      {props.error ? (
        <p role="alert" className="text-caption text-danger">
          {props.error}
        </p>
      ) : null}
      {open ? <UnitChoices {...props} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
function UnitChoices({
  id,
  excludeId,
  baseOnly,
  onChange,
  onClose,
}: Props & { onClose: () => void }) {
  // The active catalog fits one read (Backend max 100). It is loaded once and filtered locally,
  // so typing never reloads the list or resizes the dialog.
  const load = useCallback(
    (signal: AbortSignal) => measurementUnitsApi.list({ page: 1, pageSize: 100 }, signal),
    [],
  );
  const result = useAsyncResource(load);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const catalog = useMemo(
    () =>
      (result.data?.items ?? []).filter(
        (unit) => unit.measurementUnitId !== excludeId && !(baseOnly && unit.baseUnitId),
      ),
    [result.data, excludeId, baseOnly],
  );
  const units = useMemo(() => rankUnits(catalog, search), [catalog, search]);
  const recent = useMemo(() => {
    // Shortcuts only help when the list is longer than one screen of choices.
    if (catalog.length <= 8) return [];
    const byId = new Map(catalog.map((unit) => [unit.measurementUnitId, unit]));
    return recentUnitIds().flatMap((unitId) => byId.get(unitId) ?? []);
  }, [catalog]);

  function choose(unit: MeasurementUnit) {
    rememberUnit(unit.measurementUnitId);
    onChange(unit.measurementUnitId, unit.name, unit);
    onClose();
  }
  function move(step: number) {
    if (units.length === 0) return;
    const next = (active + step + units.length) % units.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const unit = units[active];
      if (unit) choose(unit);
    }
  }
  const optionId = (unitId: string) => `unit-option-${unitId}`;
  return (
    <FormDialog open title="Chọn đơn vị tính" size="md" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <TextField
          label="Tìm đơn vị tính"
          placeholder="Ví dụ: kg, thùng, m2, khối…"
          value={search}
          maxLength={100}
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="unit-options"
          aria-activedescendant={
            units[active] ? optionId(units[active].measurementUnitId) : undefined
          }
          hint="Gõ vài chữ rồi nhấn Enter để chọn; dùng ↑ ↓ để đổi lựa chọn."
          onKeyDown={onKeyDown}
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(0);
          }}
        />
        {!search.trim() && recent.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2" aria-label="Đơn vị dùng gần đây">
            <span className="text-caption text-fg-secondary">Dùng gần đây:</span>
            {recent.map((unit) => (
              <Button
                key={unit.measurementUnitId}
                type="button"
                variant="outline"
                aria-pressed={id === unit.measurementUnitId}
                onClick={() => choose(unit)}
              >
                {unit.name}
              </Button>
            ))}
          </div>
        ) : null}
        {/* Fixed height: loading, empty and result states share the same box. */}
        <div className="h-64 overflow-y-auto rounded-lg border border-border">
          {result.status === 'error' ? (
            <div className="p-3">
              <Alert
                tone="warning"
                action={
                  <Button type="button" variant="ghost" onClick={result.reload}>
                    Thử lại
                  </Button>
                }
              >
                {b2bErrorMessage(result.error)}
              </Alert>
            </div>
          ) : !result.data ? (
            <p role="status" className="p-3 text-body text-fg-secondary">
              Đang tải đơn vị…
            </p>
          ) : units.length === 0 ? (
            <p className="p-3 text-body text-fg-secondary">
              Không tìm thấy đơn vị phù hợp. Thử từ khóa khác.
            </p>
          ) : (
            <ul
              id="unit-options"
              ref={list}
              role="listbox"
              aria-label="Đơn vị có thể chọn"
              className="p-1"
            >
              {units.map((unit, index) => (
                <li
                  key={unit.measurementUnitId}
                  id={optionId(unit.measurementUnitId)}
                  role="option"
                  aria-selected={index === active}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-body hover:bg-subtle focus-visible:ring-2 focus-visible:ring-focus ${index === active ? 'bg-subtle' : ''}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(unit)}
                  >
                    {unit.name}
                    {id === unit.measurementUnitId ? <span aria-hidden="true">✓</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange('', '');
              onClose();
            }}
          >
            Bỏ chọn
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
