import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { StaffPage } from './StaffPage';

const Roles = lazy(async () => ({ default: (await import('./RolePages')).RoleListPage }));

/** `/association/access/staff` (and `?tab=roles`): both sections are sidebar entries. */
export function AssociationAccessPage() {
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT'
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý nhân sự và phân quyền.</Alert>;
  const roles = params.get('tab') === 'roles';
  return (
    <ManagementWorkspace
      category="Hiệp hội"
      icon="shield"
      header={
        <PageHeader
          title={roles ? 'Vai trò & quyền' : 'Nhân sự'}
          description="Quản lý tài khoản nhân sự và nhóm quyền trong hiệp hội."
        />
      }
    >
      {roles ? (
        <Suspense fallback={<LoadingBlock rows={2} />}>
          <Roles embedded />
        </Suspense>
      ) : (
        <StaffPage embedded />
      )}
    </ManagementWorkspace>
  );
}
