import { useState } from 'react';
import { Link } from 'react-router';
import type {
  TenantDetail,
  TenantLifecycleAction,
  TenantLifecycleItem,
  TenantLifecycleView,
} from '@/features/platform';
import { Alert, ConfirmDialog, TextAreaField } from '@/shared/ui';
import {
  LIFECYCLE_COPY,
  blockerLink,
  oneLine,
  unavailableText,
  warningsFor,
} from '../model/tenantLifecycle';

const REASON_MAX = 500;

export function LifecycleItems({ items }: { items: readonly TenantLifecycleItem[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item.code}>{item.message}</li>
      ))}
    </ul>
  );
}

/** What stops the closing, each with a link to where it is settled. */
export function LifecycleBlockers({
  items,
  tenant,
  onFollow,
}: {
  items: readonly TenantLifecycleItem[];
  tenant: Pick<TenantDetail, 'status' | 'legalName'>;
  onFollow?: () => void;
}) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => {
        const link = blockerLink(item.code, tenant);
        return (
          <li key={item.code}>
            {item.message}{' '}
            {link ? (
              <Link
                className="font-semibold whitespace-nowrap text-primary underline"
                to={link.to}
                onClick={onFollow}
              >
                {link.label}
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Confirms one step of the association lifecycle with its reason; closing also lists what stops it. */
export function TenantLifecycleDialog({
  action,
  tenant,
  lifecycle,
  error,
  busy,
  onCancel,
  onConfirm,
}: {
  action: TenantLifecycleAction;
  tenant: Pick<TenantDetail, 'status' | 'legalName'>;
  lifecycle: TenantLifecycleView | null;
  error: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const copy = LIFECYCLE_COPY[action];
  const blockers = action === 'close' ? (lifecycle?.blockers ?? []) : [];
  const unread = action === 'close' ? (lifecycle?.unavailable ?? []) : [];
  const warnings = warningsFor(action, lifecycle);
  return (
    <ConfirmDialog
      open
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.label}
      confirmVariant={copy.confirm}
      confirmDisabled={!reason.trim() || blockers.length > 0}
      busy={busy}
      onCancel={onCancel}
      onConfirm={() => onConfirm(oneLine(reason))}
    >
      {blockers.length > 0 ? (
        <Alert tone="danger" title="Cần xử lý trước khi đóng">
          <LifecycleBlockers items={blockers} tenant={tenant} onFollow={onCancel} />
        </Alert>
      ) : null}
      {unread.length > 0 ? (
        <Alert tone="warning">
          Chưa kiểm tra được dữ liệu {unavailableText(unread)}. Hệ thống sẽ kiểm tra lại khi bạn xác
          nhận.
        </Alert>
      ) : null}
      {warnings.length > 0 ? (
        <Alert tone="warning" title="Lưu ý">
          <LifecycleItems items={warnings} />
        </Alert>
      ) : null}
      <TextAreaField
        label="Lý do"
        required
        rows={3}
        maxLength={REASON_MAX}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        hint={
          action === 'suspend'
            ? 'Quản trị hiệp hội thấy lý do này.'
            : 'Lý do được lưu vào lịch sử trạng thái.'
        }
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </ConfirmDialog>
  );
}
