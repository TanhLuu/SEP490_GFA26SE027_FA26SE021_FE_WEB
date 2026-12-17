import { useState, type ReactNode } from 'react';
import type { AppError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  ConfirmDialog,
  DetailHeaderNotice,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Pagination,
  StatusBadge,
  TextAreaField,
  type ButtonVariant,
  type IconName,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import type { CommunityPage } from '../model/contracts';

import type { StatusLabel } from '../model/labels';

export function CommunityStatus({ status, expired }: { status: StatusLabel; expired: boolean }) {
  if (!expired) return <StatusBadge {...status} />;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <StatusBadge {...status} />
      <StatusBadge tone="warning" label="Đã quá thời gian" />
    </span>
  );
}

interface LoadState<T> {
  status: 'loading' | 'success' | 'error';
  data: T | null;
  error: AppError | null;
  reload: () => void;
}

/** Loading → error (with retry) → content. Previously loaded data stays visible while reloading. */
export function ResourceView<T>({
  resource,
  errorCopy,
  describe,
  loadingLabel,
  children,
}: {
  resource: LoadState<T>;
  errorCopy?: CommunityErrorCopy;
  /** Feature-specific error copy (for example B2B ProblemDetails codes); overrides `errorCopy`. */
  describe?: (error: unknown) => string;
  loadingLabel?: string;
  children: (data: T) => ReactNode;
}) {
  const message = (error: AppError) => describe?.(error) ?? communityErrorMessage(error, errorCopy);
  // A revoked association state must also hide content retained from an earlier successful read.
  if (resource.error?.code === 'TENANT_NOT_ACTIVE')
    return (
      <ErrorBlock
        error={resource.error}
        message={communityErrorMessage(resource.error)}
        onRetry={resource.reload}
      />
    );
  if (resource.status === 'error' && resource.error && !resource.data) {
    return (
      <ErrorBlock
        error={resource.error}
        message={message(resource.error)}
        onRetry={resource.reload}
      />
    );
  }
  // A loaded `null` is a real answer (new record, "not registered yet"), not a pending load.
  if (resource.status === 'loading' && resource.data === null) {
    return <LoadingBlock label={loadingLabel} />;
  }
  return (
    <>
      {resource.status === 'error' && resource.error ? (
        <div className="p-5 pb-0">
          <Alert tone="danger">{message(resource.error)}</Alert>
        </div>
      ) : null}
      {children(resource.data as T)}
    </>
  );
}

/** Server-paged list body: empty state or rows plus Backend-driven pagination. */
export function PagedList<T>({
  page,
  loading,
  onPage,
  controlsBesideSummary = false,
  pageSize,
  onPageSize,
  empty,
  children,
}: {
  page: CommunityPage<T>;
  loading: boolean;
  onPage: (page: number) => void;
  controlsBesideSummary?: boolean;
  /** Inside a list card (administration): rows per page 20–50 and a divider above the controls. */
  pageSize?: number;
  onPageSize?: (size: number) => void;
  empty: { icon?: IconName; title: string; description?: ReactNode; action?: ReactNode };
  children: (items: T[]) => ReactNode;
}) {
  if (page.items.length === 0 && page.page <= 1) return <EmptyBlock {...empty} />;
  return (
    <>
      {children(page.items)}
      <div className={onPageSize ? 'border-t border-border' : undefined}>
        <Pagination
          page={page.page}
          totalPages={Math.ceil(page.totalCount / Math.max(page.pageSize, 1))}
          totalCount={page.totalCount}
          disabled={loading}
          controlsBesideSummary={controlsBesideSummary}
          onPageChange={onPage}
          pageSize={pageSize}
          onPageSizeChange={onPageSize}
        />
      </div>
    </>
  );
}

export interface LifecycleAction {
  key: string;
  label: string;
  variant?: ButtonVariant;
  /** Lifecycle changes are confirmed; trivial actions (navigation) are not. */
  confirm?: { title: string; description: ReactNode; confirmLabel: string; danger?: boolean };
  /** Asks why in the confirm dialog; members affected are told the reason. */
  reason?: { label: string; required: boolean };
  run: (signal: AbortSignal, reason?: string) => Promise<unknown>;
}

const REASON_MAX = 500;

/**
 * Buttons for the commands the current status allows (the caller computes them from Backend state).
 * One command runs at a time; failures keep the page and explain the HTTP outcome.
 */
export function LifecycleActions({
  actions,
  errorCopy,
  describe,
  onDone,
}: {
  actions: readonly LifecycleAction[];
  errorCopy?: CommunityErrorCopy;
  describe?: (error: unknown) => string;
  onDone: (key: string, result: unknown) => void;
}) {
  const [confirming, setConfirming] = useState<LifecycleAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const submit = useSubmitAction((signal, action: LifecycleAction) =>
    action.run(signal, action.reason ? reason.trim() || undefined : undefined),
  );
  const reasonMissing = !!confirming?.reason?.required && reason.trim() === '';

  async function execute(action: LifecycleAction) {
    setError(null);
    setRunningKey(action.key);
    const outcome = await submit.run(action);
    setRunningKey(null);
    // A refused confirmed command keeps its dialog open, so the reason shows where it was asked.
    if (outcome.status === 'error')
      setError(describe?.(outcome.error) ?? communityErrorMessage(outcome.error, errorCopy));
    else setConfirming(null);
    if (outcome.status === 'success') onDone(action.key, outcome.value);
  }

  if (actions.length === 0) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <Button
            key={action.key}
            variant={action.variant ?? 'outline'}
            loading={runningKey === action.key && !confirming}
            disabled={submit.pending}
            onClick={() => {
              if (!action.confirm) return void execute(action);
              setError(null);
              setReason('');
              setConfirming(action);
            }}
          >
            {action.label}
          </Button>
        ))}
      </div>
      {error && !confirming ? (
        <DetailHeaderNotice>
          <Alert tone="danger">{error}</Alert>
        </DetailHeaderNotice>
      ) : null}
      <ConfirmDialog
        open={!!confirming}
        title={confirming?.confirm?.title ?? ''}
        description={confirming?.confirm?.description}
        confirmLabel={confirming?.confirm?.confirmLabel ?? 'Xác nhận'}
        confirmVariant={confirming?.confirm?.danger ? 'danger' : 'primary'}
        size="md"
        busy={submit.pending}
        confirmDisabled={reasonMissing}
        onCancel={() => {
          setConfirming(null);
          setError(null);
        }}
        onConfirm={() => confirming && !reasonMissing && void execute(confirming)}
      >
        {confirming?.reason ? (
          <TextAreaField
            label={confirming.reason.label}
            required={confirming.reason.required}
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            hint="Người liên quan sẽ nhận được lý do này trong thông báo."
          />
        ) : null}
        {error && confirming ? <Alert tone="danger">{error}</Alert> : null}
      </ConfirmDialog>
    </>
  );
}

/** Formatted local date/time, or a dash for missing values. */
export function When({ value }: { value: string | null | undefined }) {
  return <>{formatDateTime(value) ?? '—'}</>;
}

/** Inline mutation failure for forms; keeps entered values intact. */
export function MutationError({ message }: { message: string | null }) {
  return message ? <Alert tone="danger">{message}</Alert> : null;
}
