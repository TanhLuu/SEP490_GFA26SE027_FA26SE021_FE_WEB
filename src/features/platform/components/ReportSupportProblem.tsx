import { Link, useLocation } from 'react-router';
import { useAuth } from '@/core/auth';
import { reportProblemHref } from '../model/supportRouting';

export function ReportSupportProblem({
  area,
  category,
  relatedId,
  tenantId,
}: {
  area: 'association' | 'business';
  category: string;
  relatedId?: string;
  tenantId?: string;
}) {
  const location = useLocation();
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
      className="text-primary underline"
      to={reportProblemHref(area, category, relatedId, tenantId, location.pathname)}
    >
      Báo vấn đề
    </Link>
  );
}
