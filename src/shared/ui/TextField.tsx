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
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-body font-medium text-fg-secondary">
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
          'flex min-h-11 items-center rounded-none border bg-surface transition-colors',
          'focus-within:border-primary focus-within:ring-1 focus-within:ring-focus',
          'has-[:disabled]:bg-subtle has-[:disabled]:text-fg-muted',
          error ? 'border-danger' : 'border-border-strong hover:border-primary',
        ].join(' ')}
      >
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-h-10 w-full min-w-0 flex-1 rounded-none bg-transparent px-3 text-body-lg font-sans text-fg placeholder:text-fg-muted focus:outline-none disabled:cursor-not-allowed focus-visible:ring-0 focus-visible:ring-offset-0"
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
        <p id={hintId} className="text-[11px] text-fg-muted font-sans">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
