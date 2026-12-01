import { FormDialog } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';

import { roleApi, type Role, type GovernanceRole } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';

import { RoleEditor } from './RoleEditor';

export function RoleListEditor({
  role,
  actor,
  onClose,
}: {
  role: Role;
  actor: GovernanceRole;
  onClose: () => void;
}) {
  const resource = useManagedResource(async (signal) => {
    const [currentRole, permissions] = await Promise.all([
      roleApi.get(role.roleId, signal),
      roleApi.permissions(role.roleId, signal),
    ]);
    return { role: currentRole, permissions };
  });

  if (!resource.data) {
    return (
      <FormDialog open title="Chỉnh sửa vai trò" onClose={onClose}>
        <div className="space-y-4">
          <ResourceStatus {...resource} showReload={false} errorMessage={governanceError} />
        </div>
      </FormDialog>
    );
  }

  const currentRole = resource.data.role;
  if (currentRole.roleType !== 'CUSTOM' || currentRole.ownerScopeType !== 'TENANT') return null;

  return (
    <RoleEditor
      key={`${currentRole.roleId}.${currentRole.version}`}
      role={currentRole}
      actor={actor}
      assigned={resource.data.permissions}
      resource={resource}
      openOnMount
      showTrigger={false}
      showStatusAction={false}
      onClose={onClose}
    />
  );
}
