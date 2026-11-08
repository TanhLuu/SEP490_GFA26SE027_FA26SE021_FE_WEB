import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { buttonClassName } from '@/shared/ui/buttonStyles';

export function ReportSupportProblem({
  area,
  tenantId,
}: {
  area: 'association' | 'business';
  tenantId?: string;
}) {
  const { accessContext } = useAuth();
  if (accessContext.status !== 'resolved') return null;
  if (
    area === 'business' &&
    (accessContext.role !== 'BUSINESS_OWNER' || accessContext.scopeType !== 'COMPANY')
  )
    return null;
  if (
    area === 'association' &&
    (accessContext.scopeType !== 'TENANT' ||
      (accessContext.role !== 'ASSOCIATION_ADMIN' &&
        (accessContext.role !== 'CUSTOM' ||
          !accessContext.permissions.includes('TENANT_SUPPORT_CREATE'))))
  )
    return null;
  return (
    <Link
      className={buttonClassName('outline')}
      to={`${area === 'business' ? '/business/support' : '/association/support'}${area === 'business' && tenantId ? `?associationId=${encodeURIComponent(tenantId)}` : ''}`}
    >
      Báo vấn đề
    </Link>
  );
}
