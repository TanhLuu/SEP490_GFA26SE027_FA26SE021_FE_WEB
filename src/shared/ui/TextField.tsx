import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { useFieldMessage } from './useFieldMessage';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Leading icon rendered inside the input frame. */
  leading?: ReactNode;
  /** Trailing control rendered inside the input frame (for example a visibility toggle). */
  trailing?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    error: givenError,
    hint,
    leading,
    trailing,
    required,
    className = '',
    'aria-describedby': extraDescribedBy,
    ...inputProps
  },
  ref,
) {
  const id = useId();
  const { error, ...check } = useFieldMessage(label, givenError);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // Own error/hint first, then any external description (e.g. a requirements list beside the field).
  const describedBy = [errorId, hintId, extraDescribedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-xs font-semibold text-slate-700">
        {label}
        {required ? (
          <span className="text-rose-500 font-bold" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      <div
        className={[
          'flex items-center rounded-xl border bg-white shadow-xs transition-all duration-150',
          'focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10',
          'has-[:disabled]:bg-slate-50 has-[:disabled]:text-slate-400',
          error ? 'border-rose-500 ring-rose-500/10' : 'border-slate-200 hover:border-slate-300',
        ].join(' ')}
      >
        {leading}
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-10 w-full min-w-0 flex-1 rounded-xl bg-transparent ${leading ? 'pl-1' : 'px-3.5'} ${trailing ? 'pr-1' : ''} text-sm font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed focus-visible:ring-0 focus-visible:ring-offset-0`}
          {...check}
          {...inputProps}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-rose-600 font-medium">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
