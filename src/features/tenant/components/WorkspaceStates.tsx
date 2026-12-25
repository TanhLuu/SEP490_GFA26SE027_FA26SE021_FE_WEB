import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useMutationsBlocked } from '@/core/permissions/mutationAvailabilityState';
import { Alert, buttonClassName } from '@/shared/ui';
import { useTenantId, workspaceErrorMessage } from '../model/tenantScope';
import { useTenantPermission } from '../model/useTenantPermission';
import { tenantPaths } from '../tenantPaths';

/** Load error of a workspace section: the real reason, and the way out when there is one. */
export function WorkspaceError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const suspended = useMutationsBlocked();
  const canReadSubscription = useTenantPermission('TENANT_SUBSCRIPTION_READ');
  const status = normalizeError(error).status;
  const gated = status === 403 || status === 409;
  // While suspended the package is not the reason, so it is not offered as the way out.
  const paused = gated && suspended;
  return (
    <Alert
      tone={gated ? 'warning' : 'danger'}
      title={
        paused
          ? 'Hiệp hội đang tạm đình chỉ'
          : gated
            ? 'Không gian làm việc chưa khả dụng'
            : undefined
      }
      action={
        <span className="flex flex-wrap gap-2">
          {gated && !paused && canReadSubscription ? (
            <Link to={tenantPaths.subscription} className={buttonClassName('primary')}>
              Xem gói nền tảng
            </Link>
          ) : null}
          <button type="button" className={buttonClassName('outline')} onClick={onRetry}>
            Thử lại
          </button>
        </span>
      }
    >
      {paused
        ? 'Phần này tạm chưa xem được cho đến khi hiệp hội hoạt động trở lại.'
        : workspaceErrorMessage(error)}
    </Alert>
  );
}

/**
 * Renders the section only with the IAM-resolved tenant. Reaching the area without it should not
 * happen behind the role guard; the user is asked to sign in again instead of guessing a tenant.
 */
export function WithTenant({ children }: { children: (tenantId: string) => ReactNode }) {
  const tenantId = useTenantId();
  if (!tenantId) {
    return (
      <Alert tone="warning" title="Chưa xác định được hiệp hội">
        Không xác định được hiệp hội mà tài khoản đang quản trị. Vui lòng đăng nhập lại.
      </Alert>
    );
  }
  return <>{children(tenantId)}</>;
}
