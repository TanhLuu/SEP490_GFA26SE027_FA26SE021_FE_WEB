import { useId, useState, type ReactNode } from 'react';
import { Button, TextField } from '@/shared/ui';
import { isReference, type Row } from '@/shared/types/records';

export interface Field {
  key: string;
  label: string;
  required?: boolean;
  max?: number;
  minValue?: number;
  maxValue?: number;
  integer?: boolean;
  kind?:
    | 'text'
    | 'multiline'
    | 'reference'
    | 'checksum'
    | 'date'
    | 'instant'
    | 'number'
    | 'toggle'
    | 'email'
    | 'url';
  options?: Record<string, string>;
}
export function RecordForm({
  fields,
  initial = {},
  onSave,
  busy = false,
  label = 'Lưu thông tin',
  actions,
}: {
  fields: Field[];
  initial?: Row;
  onSave: (fields: Row) => Promise<void> | void;
  busy?: boolean;
  label?: string;
  actions?: ReactNode;
}) {
  const id = useId();
  const [values, setValues] = useState<Row>(() =>
    Object.fromEntries(
      fields.map((f) => [f.key, initial[f.key] ?? (f.kind === 'toggle' ? false : '')]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validate() {
    const next: Record<string, string> = {};
    for (const f of fields) {
      const value = String(values[f.key] ?? '').trim();
      if (f.required && !value) next[f.key] = 'Vui lòng nhập thông tin.';
      else if (value && f.kind === 'reference' && !isReference(value))
        next[f.key] = 'Mã tham chiếu chưa hợp lệ.';
      else if (value && f.kind === 'checksum' && !/^[a-f0-9]{64}$/i.test(value))
        next[f.key] = 'SHA-256 cần 64 ký tự hexadecimal.';
      else if (
        value &&
        f.kind === 'instant' &&
        (!/(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value)))
      )
        next[f.key] = 'Nhập ngày giờ ISO 8601 có múi giờ.';
      else if (
        value &&
        f.kind === 'number' &&
        (!Number.isFinite(Number(value)) ||
          Number(value) < (f.minValue ?? 0) ||
          (f.maxValue !== undefined && Number(value) > f.maxValue) ||
          (f.integer && !Number.isInteger(Number(value))))
      )
        next[f.key] =
          `Nhập ${f.integer ? 'số nguyên' : 'số'} từ ${f.minValue ?? 0}${f.maxValue === undefined ? '' : ` đến ${f.maxValue}`}.`;
      else if (f.max && value.length > f.max) next[f.key] = `Tối đa ${f.max} ký tự.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!validate()) return;
        const payload: Row = {};
        for (const f of fields) {
          const value = values[f.key];
          payload[f.key] =
            f.kind === 'toggle'
              ? value === true
              : f.kind === 'number'
                ? String(value).trim()
                  ? Number(value)
                  : null
                : String(value ?? '').trim() || null;
          if (f.kind === 'instant' && payload[f.key])
            payload[f.key] = new Date(String(payload[f.key])).toISOString();
        }
        void onSave(payload);
      }}
    >
      {fields.map((f) => (
        <div key={f.key} className={f.kind === 'multiline' ? 'md:col-span-2' : ''}>
          {f.options ? (
            <label className="grid gap-2 text-body" htmlFor={`${id}-${f.key}`}>
              {f.label}
              {f.required ? ' *' : ''}
              <select
                id={`${id}-${f.key}`}
                disabled={busy}
                value={String(values[f.key] ?? '')}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                className="min-h-11 rounded-sm border border-border bg-surface px-3"
              >
                <option value="">Chọn</option>
                {Object.entries(f.options).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : f.kind === 'toggle' ? (
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                disabled={busy}
                checked={values[f.key] === true}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.checked })}
              />
              {f.label}
            </label>
          ) : f.kind === 'multiline' ? (
            <label className="grid gap-2 text-body" htmlFor={`${id}-${f.key}`}>
              {f.label}
              {f.required ? ' *' : ''}
              <textarea
                id={`${id}-${f.key}`}
                className="rounded-sm border border-border bg-surface p-3"
                rows={4}
                maxLength={f.max}
                disabled={busy}
                value={String(values[f.key] ?? '')}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            </label>
          ) : (
            <TextField
              label={f.label}
              disabled={busy}
              required={f.required}
              maxLength={f.max}
              error={errors[f.key]}
              type={
                f.kind === 'date'
                  ? 'date'
                  : f.kind === 'email'
                    ? 'email'
                    : f.kind === 'url'
                      ? 'url'
                      : 'text'
              }
              value={String(values[f.key] ?? '')}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            />
          )}
          {(f.options || f.kind === 'multiline') && errors[f.key] ? (
            <p role="alert" className="text-danger">
              {errors[f.key]}
            </p>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 md:col-span-2">
        <Button type="submit" loading={busy}>
          {label}
        </Button>
        {actions}
      </div>
    </form>
  );
}
