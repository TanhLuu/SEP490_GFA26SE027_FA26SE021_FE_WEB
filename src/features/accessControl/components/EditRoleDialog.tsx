import { useState } from 'react';
import { normalizeError, type AppError } from '@/core/errors';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { customDelegable, roleApi, type Role } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { RoleForm, type RoleDraft } from './RoleForm';

const sameCodes = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((code) => b.includes(code));

/** Edits a role of the association; only what changed is written. */
export function EditRoleDialog({
  role,
  onSaved,
  onClose,
}: {
  role: Role;
  onSaved: (name: string) => void;
  onClose: () => void;
}) {
  const resource = useManagedResource(async (signal) => {
    const [current, permissions] = await Promise.all([
      roleApi.get(role.roleId, signal),
      roleApi.permissions(role.roleId, signal),
    ]);
    return {
      role: current,
      codes: permissions.filter((p) => customDelegable(p, 'TENANT')).map((p) => p.code),
    };
  });
  const loaded = resource.data;
  // The name is saved before the permissions; when only the second step fails, a retry continues from here.
  const [renamed, setRenamed] = useState<Role>();
  const [error, setError] = useState<AppError>();
  const action = useSubmitAction(
    async (signal, from: { role: Role; codes: string[] }, { codes, ...next }: RoleDraft) => {
      const context = { signal, replayOnUnauthorized: false };
      let current = renamed ?? from.role;
      if (next.name !== current.name || next.description !== (current.description || null)) {
        current = await roleApi.update(
          current.roleId,
          { ...next, version: current.version },
          context,
        );
        setRenamed(current);
      }
      if (codes && !sameCodes(codes, from.codes))
        await roleApi.setPermissions(current.roleId, codes, current.version, context);
    },
  );
  async function save(from: { role: Role; codes: string[] }, draft: RoleDraft) {
    const outcome = await action.run(from, draft);
    if (outcome.status === 'error') setError(normalizeError(outcome.error));
    if (outcome.status !== 'success') return;
    onSaved(draft.name);
    onClose();
  }
  function reload() {
    setRenamed(undefined);
    setError(undefined);
    resource.reload();
  }

  return (
    <FormDialog
      open
      title="Chỉnh sửa vai trò"
      size="xl"
      description="Cập nhật thông tin và quyền được cấp cho vai trò."
      busy={action.pending}
      onClose={onClose}
    >
      {loaded ? (
        <RoleForm
          key={loaded.role.version}
          scope={{ type: 'TENANT', id: loaded.role.ownerScopeId }}
          initial={{ ...loaded.role, codes: loaded.codes }}
          holders={loaded.role.activeHolders ?? 0}
          submitLabel="Lưu thay đổi"
          pending={action.pending}
          failure={
            error ? (
              <Alert
                tone="danger"
                action={
                  error.code === 'CONCURRENCY_CONFLICT' ? (
                    <Button variant="outline" onClick={reload}>
                      Tải bản mới
                    </Button>
                  ) : undefined
                }
              >
                {governanceError(error)}
              </Alert>
            ) : null
          }
          onSubmit={(draft) => void save(loaded, draft)}
          onCancel={onClose}
        />
      ) : (
        <ResourceStatus
          {...resource}
          showReload={Boolean(resource.error)}
          errorMessage={governanceError}
        />
      )}
    </FormDialog>
  );
}
