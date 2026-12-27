import { Link } from 'react-router';
import { Button, FormDialog, Icon, TEXT_LINK_CLASS } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { customDelegable, roleApi, type Role } from '../api/governanceApi';
import { roleHoldersPath } from '../model/accessPaths';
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
    // Old roles can hold permissions that Staff no longer get; the editor does not offer them either.
    return { role: current, permissions: permissions.filter((p) => customDelegable(p, 'TENANT')) };
  });
  const current = resource.data?.role ?? role;
  const permissions = resource.data?.permissions ?? [];
  const holders = current.activeHolders ?? 0;

  return (
    <FormDialog
      open
      title={current.name}
      description={resource.data ? `${permissions.length} quyền` : undefined}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {canManage && resource.data ? (
            <Button
              variant={current.status === 'ACTIVE' ? 'danger' : 'outline'}
              onClick={() => onToggleStatus(current)}
            >
              {current.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
            </Button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            {canManage && resource.data ? (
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
          <p className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere] text-fg">
            {current.description || <span className="text-fg-muted">Chưa có mô tả.</span>}
          </p>
        </div>
        <p className="text-sm text-fg-secondary">
          {holders > 0 ? (
            <Link to={roleHoldersPath(current.roleId)} className={TEXT_LINK_CLASS}>
              Xem {holders} nhân sự đang giữ vai trò này
            </Link>
          ) : (
            'Chưa có nhân sự nào giữ vai trò này.'
          )}
        </p>
        {resource.data ? (
          permissions.length ? (
            <GroupedPermissionList permissions={permissions} />
          ) : (
            <p className="text-sm text-fg-secondary">
              Vai trò này chưa có quyền nào nên chưa gán được cho nhân sự.
            </p>
          )
        ) : (
          <ResourceStatus
            {...resource}
            showReload={Boolean(resource.error)}
            errorMessage={governanceError}
          />
        )}
      </div>
    </FormDialog>
  );
}
