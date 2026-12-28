import {
  useId,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { useFieldMessage } from './useFieldMessage';

const FRAME =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition-all duration-150 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 hover:border-slate-300 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

interface FieldShellProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}

function FieldShell({ id, label, required, error, hint, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-slate-700">
        {label}
        {required ? (
          <span className="text-rose-500 font-bold" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-rose-600 font-medium">
          {error}
        </p>
      ) : null}
      {hint ? (
        <div id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode): string | undefined {
  return (
    [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') ||
    undefined
  );
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  error?: string;
  hint?: ReactNode;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  /** Optional first entry with an empty value (for example "Tất cả trạng thái"). */
  placeholder?: string;
}

export function SelectField({
  label,
  error: givenError,
  hint,
  options,
  placeholder,
  required,
  ...props
}: SelectFieldProps) {
  const id = useId();
  const { error, ...check } = useFieldMessage(label, givenError);
  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${FRAME} min-h-10 ${error ? 'border-rose-500 ring-rose-500/10' : 'border-slate-200 hover:border-slate-300'}`}
        {...check}
        {...props}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export interface TextAreaFieldProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'id'
> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export function TextAreaField({
  label,
  error: givenError,
  hint,
  required,
  rows = 4,
  ...props
}: TextAreaFieldProps) {
  const id = useId();
  const { error, ...check } = useFieldMessage(label, givenError);
  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${FRAME} py-2.5 ${error ? 'border-rose-500 ring-rose-500/10' : 'border-slate-200 hover:border-slate-300'}`}
        {...check}
        {...props}
      />
    </FieldShell>
  );
}

export interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  description?: ReactNode;
  /** `switch`: a setting row with the label first and a toggle look (still a checkbox). */
  variant?: 'checkbox' | 'switch';
}

export function CheckboxField({
  label,
  checked,
  onChange,
  disabled,
  description,
  variant = 'checkbox',
}: CheckboxFieldProps) {
  const id = useId();
  if (variant === 'switch') {
    return (
      <div className="flex items-center gap-4 px-4 py-3.5">
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer select-none">
          <span className="block text-body font-semibold text-fg">{label}</span>
          {description ? (
            <span className="mt-0.5 block text-caption text-fg-muted">{description}</span>
          ) : null}
        </label>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="bc-switch h-4 w-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
        />
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2.5">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 transition-colors accent-blue-600 cursor-pointer disabled:cursor-not-allowed"
      />
      <label htmlFor={id} className="text-sm font-medium text-slate-700 select-none cursor-pointer">
        {label}
        {description ? (
          <span className="block text-xs text-slate-500 font-normal mt-0.5">{description}</span>
        ) : null}
      </label>
    </div>
  );
}
