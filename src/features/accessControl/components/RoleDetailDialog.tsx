import { Button, FormDialog, Icon } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { roleApi, type Role } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { GroupedPermissionList } from './PermissionPicker';
import { RoleStatusBadge } from './RoleStatusBadge';

/** Association role details in a popup; editing and (de)activation are handed back to the list. */
export function RoleDetailDialog({
  role,
  canManage,
  onClose,
  onEdit,
  onToggleStatus,
}: {
  role: Role;
  canManage: boolean;
  onClose: () => void;
  onEdit: (role: Role) => void;
  onToggleStatus: (role: Role) => void;
}) {
  const resource = useManagedResource(async (signal) => {
    const [current, permissions] = await Promise.all([
      roleApi.get(role.roleId, signal),
      roleApi.permissions(role.roleId, signal),
    ]);
    return { role: current, permissions };
  });
  const current = resource.data?.role ?? role;
  const permissions = resource.data?.permissions ?? [];
  const custom = current.roleType === 'CUSTOM' && current.ownerScopeType === 'TENANT';

  return (
    <FormDialog
      open
      title={current.name}
      description={`Vai trò của hiệp hội · ${resource.data ? `${permissions.length} quyền · ${current.activeHolders ?? 0} nhân sự đang giữ` : 'đang tải quyền'}`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {canManage && custom && resource.data ? (
            <Button
              variant={current.status === 'ACTIVE' ? 'danger' : 'outline'}
              onClick={() => onToggleStatus(current)}
            >
              {current.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
            </Button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Đóng
            </Button>
            {canManage && custom && resource.data ? (
              <Button variant="primary" onClick={() => onEdit(current)}>
                <Icon name="edit" className="h-4 w-4" />
                Chỉnh sửa
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start gap-3">
          <RoleStatusBadge status={current.status} />
          <p className="min-w-0 flex-1 text-sm text-fg">
            {current.description || <span className="text-fg-muted">Chưa có mô tả.</span>}
          </p>
        </div>
        {resource.status === 'loading' || resource.error ? (
          <ResourceStatus {...resource} showReload={false} errorMessage={governanceError} />
        ) : null}
        {resource.data ? (
          permissions.length ? (
            <GroupedPermissionList permissions={permissions} />
          ) : (
            <p className="text-sm text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
          )
        ) : null}
      </div>
    </FormDialog>
  );
}
