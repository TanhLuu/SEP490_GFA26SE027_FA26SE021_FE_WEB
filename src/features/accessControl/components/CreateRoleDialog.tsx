import { useState } from 'react';
import { normalizeError } from '@/core/errors';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, FormDialog } from '@/shared/ui';
import { roleApi, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { RoleForm, type RoleDraft } from './RoleForm';

/** Creates a role of the association and, in the same request, its permission set. */
export function CreateRoleDialog({
  scope,
  onCreated,
  onClose,
}: {
  scope: Scope;
  onCreated: (role: RoleDraft) => void;
  onClose: () => void;
}) {
  const [failure, setFailure] = useState<string>();
  // One request: a failed permission grant never leaves an empty role behind.
  const action = useSubmitAction((signal, { codes, ...role }: RoleDraft) =>
    roleApi.create(
      {
        ...role,
        ownerScopeType: 'TENANT',
        ownerScopeId: scope.id,
        ...(codes?.length ? { permissionCodes: codes } : {}),
      },
      { signal },
    ),
  );
  async function create(draft: RoleDraft) {
    const outcome = await action.run(draft);
    if (outcome.status === 'error') setFailure(governanceError(normalizeError(outcome.error)));
    if (outcome.status !== 'success') return;
    onCreated(draft);
    onClose();
  }
  return (
    <FormDialog
      open
      title="Tạo vai trò nhân sự"
      size="xl"
      description="Vai trò gồm các quyền nhân sự được làm trong hiệp hội. Có thể sửa quyền sau khi tạo."
      busy={action.pending}
      onClose={onClose}
    >
      <RoleForm
        scope={scope}
        submitLabel="Tạo vai trò"
        pending={action.pending}
        failure={failure ? <Alert tone="danger">{failure}</Alert> : null}
        onSubmit={(draft) => void create(draft)}
        onCancel={onClose}
      />
    </FormDialog>
  );
}
