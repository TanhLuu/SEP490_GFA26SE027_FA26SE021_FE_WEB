import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, buttonClassName } from '@/shared/ui';
import { tenantPaths } from '../tenantPaths';

/**
 * Tells every page of an association that its platform package has ended, before a form is filled in and refused.
 * The package page explains it by itself; coming back from there reads the package again.
 */
export function ExpiredPackageNotice({
  tenantId,
  onPackagePage,
}: {
  tenantId: string;
  onPackagePage: boolean;
}) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.currentSubscription(tenantId, signal),
    [tenantId],
  );
  const current = useAsyncResource(loader, String(onPackagePage));
  const { accessContext } = useAuth();
  const ended = current.status === 'error' && normalizeError(current.error).status === 404;
  if (onPackagePage || !ended) return null;
  const admin = accessContext.status === 'resolved' && accessContext.role === 'ASSOCIATION_ADMIN';
  return (
    <Alert
      tone="warning"
      title="Gói nền tảng của hiệp hội đã hết hạn"
      action={
        admin ? (
          <Link to={tenantPaths.subscription} className={buttonClassName('primary')}>
            Gia hạn gói
          </Link>
        ) : undefined
      }
    >
      Hiệp hội vẫn xem được hội viên, hóa đơn, tin tức và khảo sát, nhưng chưa dùng được sự kiện,
      chưa tạo hay sửa được nội dung và chưa nhận thêm hội viên.{' '}
      {admin ? 'Gia hạn xong là dùng lại ngay.' : 'Hãy báo quản trị hiệp hội gia hạn gói.'}
    </Alert>
  );
}
