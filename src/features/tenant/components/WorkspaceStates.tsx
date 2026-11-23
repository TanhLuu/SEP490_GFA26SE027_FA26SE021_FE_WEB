import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { normalizeError } from '@/core/errors';
import { Alert, buttonClassName } from '@/shared/ui';
import { useTenantId, workspaceErrorMessage } from '../model/tenantScope';
import { tenantPaths } from '../tenantPaths';

/** Load error of a workspace section with a recovery path to the subscription page. */
export function WorkspaceError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const status = normalizeError(error).status;
  const gated = status === 403 || status === 409;
  return (
    <Alert
      tone={gated ? 'warning' : 'danger'}
      title={gated ? 'Không gian làm việc chưa khả dụng' : undefined}
      action={
        <span className="flex flex-wrap gap-2">
          {gated ? (
            <Link to={tenantPaths.subscription} className={buttonClassName('primary')}>
              Xem gói & thanh toán
            </Link>
          ) : null}
          <button type="button" className={buttonClassName('outline')} onClick={onRetry}>
            Thử lại
          </button>
        </span>
      }
    >
      {workspaceErrorMessage(error)}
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
