import { ReloadButton } from '@/shared/ui/ReloadButton';
import type { ReactNode } from 'react';
import { getErrorMessage, type AppError } from '@/core/errors';
import { Alert } from './Alert';
import { Icon, type IconName } from './Icon';

/** Skeleton rows shown while a list or section loads (no full-screen blocking spinner). */
export function LoadingBlock({
  label = 'Đang tải dữ liệu…',
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3 p-5">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="h-10 animate-pulse rounded-md bg-subtle" />
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export interface ErrorBlockProps {
  error: AppError;
  /** Feature-specific message; falls back to the category message. */
  message?: string;
  onRetry?: () => void;
}

/** Load failure with a retry action. Never shows raw HTTP codes or server text. */
export function ErrorBlock({ error, message, onRetry }: ErrorBlockProps) {
  return (
    <div className="p-5">
      <Alert
        tone="danger"
        action={
          onRetry ? (
            <ReloadButton variant="outline" onClick={onRetry}>
              Thử lại
            </ReloadButton>
          ) : undefined
        }
      >
        {message ?? getErrorMessage(error)}
      </Alert>
    </div>
  );
}

export interface EmptyBlockProps {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}

/** Explains what is empty, why, and the next action. */
export function EmptyBlock({ icon = 'compass', title, description, action }: EmptyBlockProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-pill bg-primary-subtle text-primary">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="text-body font-semibold text-fg">{title}</p>
      {description ? (
        <div className="max-w-md text-body text-fg-secondary">{description}</div>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
