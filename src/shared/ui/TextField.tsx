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
          'flex items-center rounded-sm border bg-surface shadow-card transition-colors',
          'focus-within:border-primary focus-within:ring-2 focus-within:ring-focus',
          'has-[:disabled]:bg-subtle has-[:disabled]:text-fg-muted',
          error ? 'border-danger' : 'border-border-strong hover:border-fg-placeholder',
        ].join(' ')}
      >
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className="min-h-11 w-full min-w-0 flex-1 rounded-sm bg-transparent px-3 text-body-lg text-fg placeholder:text-fg-placeholder focus:outline-none disabled:cursor-not-allowed focus-visible:ring-0 focus-visible:ring-offset-0"
          {...inputProps}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <div id={hintId} className="text-caption text-fg-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
});
