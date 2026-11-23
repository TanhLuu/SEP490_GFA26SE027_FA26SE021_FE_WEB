import { ReloadButton } from '@/shared/ui/ReloadButton';
import { Fragment, isValidElement, useId, useState, type ReactNode } from 'react';
import { Alert, Button, ConfirmDialog, TextField } from '@/shared/ui';
import { PageSizeSelect, PageStepButton } from './ListToolbar';
import { getErrorMessage, type AppError } from '@/core/errors';
import { isGuid, isInstant } from '@/shared/types/serverRecords';
import type { ButtonVariant } from './buttonStyles';
import { hasControlCharacters } from '@/shared/validation/controlCharacters';

export function Panel({
  title,
  description,
  actions,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bizconnect-card w-full min-w-0 space-y-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-title font-semibold text-fg">{title}</h2>
          {description ? (
            <div className="mt-1 text-body text-fg-secondary">{description}</div>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
export function StatusBadge({ value }: { value: string }) {
  return (
    <span className="inline-flex rounded-pill bg-subtle px-2 py-1 text-caption font-medium">
      {value}
    </span>
  );
}
export function Facts({ values }: { values: Record<string, unknown> }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <dt className="text-caption text-fg-muted" data-fact-label={label}>
            {label}
          </dt>
          <dd className="break-words text-body">
            {isValidElement(value)
              ? value
              : value == null
                ? '—'
                : typeof value === 'boolean'
                  ? value
                    ? 'Có'
                    : 'Không'
                  : Array.isArray(value)
                    ? value.join(', ') || '—'
                    : String(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function ResourceStatus({
  status,
  error,
  mutationError,
  notice,
  reload,
  showReload = true,
  errorMessage,
}: {
  status: string;
  error?: AppError | null;
  mutationError?: AppError | null;
  notice?: string | null;
  reload: () => void;
  showReload?: boolean;
  errorMessage?: (error: AppError) => string;
}) {
  const problem = mutationError ?? error;
  return (
    <div aria-live="polite" className="space-y-3">
      {status === 'loading' ? (
        <div role="status" className="animate-pulse rounded-md bg-subtle p-4">
          Đang tải dữ liệu…
        </div>
      ) : null}
      {problem ? (
        <Alert tone="danger">
          {errorMessage ? errorMessage(problem) : getErrorMessage(problem)}
          {problem.status === 409
            ? ' Dữ liệu mới đã được yêu cầu; hãy xem lại trước khi thao tác.'
            : ''}
        </Alert>
      ) : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {showReload ? (
        <ReloadButton
          variant="outline"
          onClick={reload}
          disabled={status === 'loading'}
          refreshing={status === 'loading'}
        >
          {problem ? 'Tải lại và xem dữ liệu mới' : 'Tải lại'}
        </ReloadButton>
      ) : null}
    </div>
  );
}
export function Pagination({
  page,
  size,
  total,
  onPage,
  onSize,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  onSize?: (size: number) => void;
}) {
  const from = total ? (page - 1) * size + 1 : 0;
  const to = Math.min(page * size, total);
  return (
    <nav
      aria-label="Phân trang"
      className="flex w-full flex-wrap items-center justify-between gap-3 text-[13.5px] text-fg-secondary"
    >
      <span className="tabular-nums">
        Hiển thị {from.toLocaleString('vi-VN')}–{to.toLocaleString('vi-VN')} trong{' '}
        {total.toLocaleString('vi-VN')}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {onSize ? <PageSizeSelect value={size} onChange={onSize} /> : null}
        <PageStepButton
          direction="previous"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        />
        <span className="min-w-16 text-center tabular-nums">
          Trang {page}/{Math.max(1, Math.ceil(total / size))}
        </span>
        <PageStepButton
          direction="next"
          disabled={page * size >= total}
          onClick={() => onPage(page + 1)}
        />
      </div>
    </nav>
  );
}

export interface FormField {
  /** Optional visual grouping; not included in the submitted values. */
  section?: string;
  key: string;
  label: string;
  hint?: string;
  passwordToggle?: boolean;
  required?: boolean;
  max?: number;
  kind?: 'text' | 'email' | 'password' | 'number' | 'multiline' | 'guid' | 'instant';
  options?: Record<string, string>;
  min?: number;
  maxValue?: number;
  validate?: (value: string) => string | undefined;
}
/** Consecutive fields grouped under the section heading that starts them. */
function fieldGroups(fields: readonly FormField[]) {
  const groups: { title?: string; fields: FormField[] }[] = [];
  for (const field of fields) {
    const last = groups[groups.length - 1];
    if (field.section || !last) groups.push({ title: field.section, fields: [field] });
    else last.fields.push(field);
  }
  return groups;
}

export function DataForm({
  fields,
  initial = {},
  busy = false,
  label = 'Lưu thay đổi',
  actions,
  onSave,
  onCancel,
  validate,
  preservePasswordsOnFailure = false,
  onDirtyChange,
  onValuesChange,
  onSaveSuccess,
  children,
  fieldLayout = 'two-column',
  sectionDescriptions,
  fieldsPanelTitle,
  actionsClassName = '',
  actionsAlign = 'start',
}: {
  fields: FormField[];
  initial?: Record<string, unknown>;
  busy?: boolean;
  label?: string;
  actions?: ReactNode;
  onSave: (values: Record<string, string | number | null>) => Promise<boolean> | Promise<void>;
  onCancel?: () => void;
  validate?: (values: Record<string, string | number | null>) => string | undefined;
  preservePasswordsOnFailure?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onValuesChange?: (values: Record<string, string>) => void;
  onSaveSuccess?: () => void;
  children?: ReactNode;
  /**
   * `sections`: each section's heading (and description) beside its fields; `columns`: one column
   * per section, for short forms that should fit on one screen.
   */
  fieldLayout?: 'two-column' | 'single-column' | 'sections' | 'columns';
  sectionDescriptions?: Record<string, string>;
  fieldsPanelTitle?: string;
  actionsClassName?: string;
  actionsAlign?: 'start' | 'center' | 'end';
}) {
  const id = useId();
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, String(initial[f.key] ?? '')])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  async function submit() {
    const next: Record<string, string> = {};
    const body: Record<string, string | number | null> = {};
    for (const f of fields) {
      const value = f.kind === 'password' ? (values[f.key] ?? '') : (values[f.key] ?? '').trim();
      body[f.key] = value === '' ? null : f.kind === 'number' ? Number(value) : value;
      if (f.required && !value) next[f.key] = 'Vui lòng nhập thông tin này.';
      else if (
        value &&
        ((f.max && value.length > f.max) ||
          (f.kind === 'guid' && !isGuid(value)) ||
          (f.kind === 'instant' && !isInstant(value)) ||
          (f.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) ||
          (f.options && !(value in f.options)))
      )
        next[f.key] = 'Thông tin chưa hợp lệ.';
      else if (
        value &&
        f.kind === 'number' &&
        (!Number.isSafeInteger(Number(value)) ||
          Number(value) < (f.min ?? 0) ||
          Number(value) > (f.maxValue ?? Number.MAX_SAFE_INTEGER))
      )
        next[f.key] = 'Nhập số nguyên trong giới hạn cho phép.';
      else if (value && f.validate) {
        const issue = f.validate(value);
        if (issue) next[f.key] = issue;
      }
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    const issue = validate?.(body);
    setFormError(issue);
    if (issue) return;
    try {
      setSubmitting(true);
      const saved = await onSave(body);
      // SMTP drafts survive failed saves; unrelated forms retain their existing clearing policy.
      if (saved || !preservePasswordsOnFailure) {
        setValues((v) =>
          Object.fromEntries(
            Object.entries(v).map(([k, s]) => [
              k,
              fields.some((f) => f.key === k && f.kind === 'password') ? '' : s,
            ]),
          ),
        );
        setVisiblePasswords({});
      }
      if (saved) {
        setFormError(undefined);
        onDirtyChange?.(false);
        onSaveSuccess?.();
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi lưu.');
    } finally {
      setSubmitting(false);
    }
  }
  const isFormBusy = busy || submitting;
  const renderField = (f: FormField) => {
    const props = {
      label: f.label,
      hint: f.hint,
      required: f.required,
      value: values[f.key] ?? '',
      disabled: isFormBusy,
      error: errors[f.key],
      onChange: (e: { target: { value: string } }) => {
        const value = e.target.value;
        const next = { ...values, [f.key]: value };
        setValues(next);
        onValuesChange?.(next);
        onDirtyChange?.(true);
      },
    };
    return (
      <Fragment key={f.key}>
        {f.options || f.kind === 'multiline' ? (
          <label key={f.key} className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
            <span>
              {f.label}
              {f.required ? <span className="text-rose-500 font-bold"> *</span> : ''}
            </span>
            {f.options ? (
              <select
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition-all duration-150 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 hover:border-slate-300 disabled:bg-slate-50 disabled:text-slate-400"
                value={props.value}
                onChange={props.onChange}
                disabled={isFormBusy}
                aria-invalid={!!errors[f.key]}
                aria-describedby={errors[f.key] ? `${id}-${f.key}` : undefined}
              >
                <option value="">Chọn…</option>
                {Object.entries(f.options).map(([v, s]) => (
                  <option key={v} value={v}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <textarea
                className="min-h-32 rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 shadow-xs transition-all duration-150 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 hover:border-slate-300 disabled:bg-slate-50 disabled:text-slate-400"
                value={props.value}
                onChange={props.onChange}
                disabled={isFormBusy}
                maxLength={f.max}
                aria-invalid={!!errors[f.key]}
                aria-describedby={errors[f.key] ? `${id}-${f.key}` : undefined}
              />
            )}{' '}
            {errors[f.key] ? (
              <span id={`${id}-${f.key}`} className="text-xs text-rose-600 font-medium">
                {errors[f.key]}
              </span>
            ) : null}
          </label>
        ) : (
          <TextField
            key={f.key}
            {...props}
            type={
              f.kind === 'password'
                ? visiblePasswords[f.key]
                  ? 'text'
                  : 'password'
                : f.kind === 'email' || f.kind === 'number'
                  ? f.kind
                  : 'text'
            }
            autoComplete={f.kind === 'password' ? 'new-password' : 'off'}
            trailing={
              f.kind === 'password' && f.passwordToggle ? (
                <button
                  type="button"
                  className="min-h-10 px-3 text-caption font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed"
                  disabled={isFormBusy}
                  aria-label={visiblePasswords[f.key] ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={!!visiblePasswords[f.key]}
                  onClick={() => setVisiblePasswords((v) => ({ ...v, [f.key]: !v[f.key] }))}
                >
                  {visiblePasswords[f.key] ? 'Ẩn' : 'Hiện'}
                </button>
              ) : undefined
            }
            maxLength={f.max}
          />
        )}
      </Fragment>
    );
  };
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!isFormBusy) void submit();
      }}
      className="space-y-4"
    >
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <section
        className={
          fieldsPanelTitle
            ? 'bizconnect-card w-full min-w-0 space-y-4 rounded-lg border border-border bg-surface p-5'
            : 'contents'
        }
      >
        {fieldsPanelTitle ? (
          <h2 className="text-title font-semibold text-fg">{fieldsPanelTitle}</h2>
        ) : null}
        {fieldLayout === 'columns' ? (
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-3">
            {fieldGroups(fields).map((group, index) => (
              <div
                key={group.fields[0]?.key}
                role="group"
                aria-labelledby={group.title ? `${id}-group-${index}` : undefined}
                className="flex min-w-0 flex-col gap-3"
              >
                {group.title ? (
                  <h3 id={`${id}-group-${index}`} className="text-sm font-semibold! text-fg">
                    {group.title}
                  </h3>
                ) : null}
                {group.fields.map(renderField)}
              </div>
            ))}
          </div>
        ) : fieldLayout === 'sections' ? (
          <div className="flex flex-col divide-y divide-border">
            {fieldGroups(fields).map((group) => (
              <div
                key={group.fields[0]?.key}
                className="grid gap-x-8 gap-y-3 py-5 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)]"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-fg">{group.title}</h3>
                  {group.title && sectionDescriptions?.[group.title] ? (
                    <p className="mt-1 text-[13px] leading-5 text-fg-secondary">
                      {sectionDescriptions[group.title]}
                    </p>
                  ) : null}
                </div>
                <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
                  {group.fields.map(renderField)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className={`management-data-fields grid gap-4 ${fieldLayout === 'single-column' ? 'grid-cols-1' : 'md:grid-cols-2'}`}
          >
            {fields.map((f) => (
              <Fragment key={f.key}>
                {f.section ? <h3 className="management-field-heading">{f.section}</h3> : null}
                {renderField(f)}
              </Fragment>
            ))}
          </div>
        )}
      </section>

      {children}
      <div
        className={`management-form-actions ${actionsClassName}`}
        style={{
          display: 'flex',
          flexDirection: 'row',
          justifyContent:
            actionsAlign === 'end'
              ? 'flex-end'
              : actionsAlign === 'center'
                ? 'center'
                : 'flex-start',
          alignItems: 'center',
        }}
      >
        {onCancel ? (
          <Button type="button" variant="outline" disabled={isFormBusy} onClick={onCancel}>
            Hủy
          </Button>
        ) : null}
        <Button type="submit" disabled={isFormBusy} loading={submitting}>
          {label}
        </Button>
        {actions}
      </div>
    </form>
  );
}
export function ConfirmOperation({
  title,
  variant = 'outline',
  description,
  disabled,
  busy,
  reason = false,
  onConfirm,
  open: openProp,
  onOpenChange,
}: {
  title: string;
  description?: ReactNode;
  disabled: boolean;
  busy?: boolean;
  reason?: boolean;
  variant?: ButtonVariant;
  onConfirm: (reason: string) => Promise<boolean>;
  /** Opened from elsewhere (for example an action menu): no trigger button is rendered. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : ownOpen;
  const [value, setValue] = useState('');
  const setOpen = (next: boolean) => {
    if (!next) setValue('');
    if (controlled) onOpenChange?.(next);
    else setOwnOpen(next);
  };
  const valid = !reason || (!!value.trim() && value.length <= 500 && !hasControlCharacters(value));
  return (
    <>
      {controlled ? null : (
        <Button
          variant={variant}
          disabled={disabled}
          onClick={() => {
            setValue('');
            setOpen(true);
          }}
        >
          {title}
        </Button>
      )}
      <ConfirmDialog
        open={open}
        title={title}
        description={description}
        busy={busy}
        confirmLabel={title}
        confirmVariant={variant === 'outline' ? 'danger' : variant}
        confirmDisabled={disabled || !valid}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          void onConfirm(value.trim()).then((ok) => {
            if (ok) setOpen(false);
          });
        }}
      >
        {reason ? (
          <TextField
            label={`Lý do ${title.toLocaleLowerCase('vi-VN')}`}
            required
            maxLength={500}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            hint="Tối đa 500 ký tự, không có ký tự xuống dòng/điều khiển."
          />
        ) : null}
      </ConfirmDialog>
    </>
  );
}
