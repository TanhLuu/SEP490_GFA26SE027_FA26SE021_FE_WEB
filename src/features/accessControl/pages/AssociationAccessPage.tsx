import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { SectionTabs } from '@/shared/ui/SectionTabs';
import { StaffPage } from './StaffPage';

const Roles = lazy(async () => ({ default: (await import('./RolePages')).RoleListPage }));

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader
        title="Nhân sự & phân quyền"
        description="Quản lý tài khoản nhân sự và nhóm quyền trong hiệp hội."
      />
      <SectionTabs
        label="Nhân sự và phân quyền"
        items={[
          { to: '/association/access/staff', label: 'Nhân sự', active: !roles },
          { to: '/association/access/staff?tab=roles', label: 'Vai trò & quyền', active: roles },
        ]}
      />
      {roles ? (
        <Suspense fallback={<LoadingBlock rows={2} />}>
          <Roles embedded />
        </Suspense>
      ) : (
        <StaffPage embedded />
      )}
    </div>
  );
}
