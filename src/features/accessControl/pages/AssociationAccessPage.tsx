import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { Alert, LoadingBlock, PageHeader } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { StaffPage } from './StaffPage';

const Roles = lazy(async () => ({ default: (await import('./RolePages')).AssociationRoles }));

/** `/association/access/staff` (and `?tab=roles`): both sections are sidebar entries. */
export function AssociationAccessPage() {
  const { accessContext } = useAuth();
  const [params] = useSearchParams();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý nhân sự và phân quyền.</Alert>;
  const roles = params.get('tab') === 'roles';
  return (
    <ManagementWorkspace
      category="Hiệp hội"
      icon="shield"
      header={
        roles ? (
          <PageHeader
            title="Vai trò & quyền"
            description="Mỗi vai trò là một nhóm quyền. Tạo vai trò ở đây rồi gán cho nhân sự ở trang Nhân sự."
          />
        ) : (
          <PageHeader
            title="Nhân sự"
            description="Thêm nhân sự và chọn vai trò cho họ. Mật khẩu tạm được gửi qua email, nhân sự đổi mật khẩu ở lần đăng nhập đầu."
          />
        )
      }
    >
      {roles ? (
        <Suspense fallback={<LoadingBlock rows={2} />}>
          <Roles key={accessContext.scopeId} tenantId={accessContext.scopeId} />
        </Suspense>
      ) : (
        <StaffPage />
      )}
    </ManagementWorkspace>
  );
}
