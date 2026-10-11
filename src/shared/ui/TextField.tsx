import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Trailing control rendered inside the input frame (for example a visibility toggle). */
  trailing?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    label,
    error,
    hint,
    trailing,
    required,
    className = '',
    'aria-describedby': extraDescribedBy,
    ...inputProps
  },
  ref,
) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // Own error/hint first, then any external description (e.g. a requirements list beside the field).
  const describedBy = [errorId, hintId, extraDescribedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label
        htmlFor={id}
        className="text-[11px] font-sans font-medium uppercase tracking-[0.08em] text-[#3E526A]"
      >
        {label}
        {required ? (
          <span className="text-danger" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      <div
        className={[
          'flex items-center rounded-none border bg-surface transition-colors',
          'focus-within:border-primary focus-within:ring-1 focus-within:ring-primary',
          'has-[:disabled]:bg-subtle has-[:disabled]:text-[#8E9FAA]',
          error ? 'border-danger' : 'border-border-strong hover:border-primary',
        ].join(' ')}
      >
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-h-10 w-full min-w-0 flex-1 rounded-none bg-transparent px-3 text-sm font-sans text-[#0F1D30] placeholder:text-[#8E9FAA] focus:outline-none disabled:cursor-not-allowed focus-visible:ring-0 focus-visible:ring-offset-0"
          {...inputProps}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-[11px] text-danger font-sans">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-[11px] text-[#647890] font-sans">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
