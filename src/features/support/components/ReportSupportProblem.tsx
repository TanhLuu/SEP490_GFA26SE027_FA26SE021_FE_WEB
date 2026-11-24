import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { buttonClassName } from '@/shared/ui/buttonStyles';

/** "Báo vấn đề": opens the association's support channel to the platform when the account may use it. */
export function ReportSupportProblem({ area }: { area: 'association' }) {
  const { accessContext } = useAuth();
  if (accessContext.status !== 'resolved') return null;
  if (
    area === 'association' &&
    (accessContext.scopeType !== 'TENANT' ||
      (accessContext.role !== 'ASSOCIATION_ADMIN' &&
        (accessContext.role !== 'CUSTOM' ||
          !accessContext.permissions.includes('TENANT_SUPPORT_CREATE'))))
  )
    return null;
  return (
    <Link className={buttonClassName('outline')} to="/association/support">
      Báo vấn đề
    </Link>
  );
}
