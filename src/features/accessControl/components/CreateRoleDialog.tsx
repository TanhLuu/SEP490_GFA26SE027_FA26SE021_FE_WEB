import { useState, type FormEvent } from 'react';
import { normalizeError } from '@/core/errors';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, TextAreaField, TextField } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { customDelegable, permissionsFor, roleApi, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { PermissionPicker } from './PermissionPicker';

/** Creates a CUSTOM role of the tenant and, in the same step, its permission set. */
export function CreateRoleDialog({
  open,
  scope,
  onClose,
  onCreated,
}: {
  open: boolean;
  scope: Scope;
  onClose: () => void;
  onCreated: () => void;
}) {
  // One request: a failed permission grant never leaves an empty role behind.
  const action = useSubmitAction(
    (signal, body: { role: Record<string, unknown>; codes: string[] }) =>
      roleApi.create(
        { ...body.role, ...(body.codes.length > 0 ? { permissionCodes: body.codes } : {}) },
        { signal },
      ),
  );
  return (
    <FormDialog
      open={open}
      title="Tạo vai trò nhân sự"
      size="xl"
      description="Vai trò gồm các quyền nhân sự được làm trong hiệp hội. Có thể sửa quyền sau khi tạo."
      busy={action.pending}
      onClose={onClose}
    >
      {open ? (
        <RoleForm
          scope={scope}
          pending={action.pending}
          onCancel={onClose}
          onSubmit={async (role, codes) => {
            const outcome = await action.run({ role, codes });
            if (outcome.status === 'success') {
              onCreated();
              onClose();
              return undefined;
            }
            return outcome.status === 'error'
              ? governanceError(normalizeError(outcome.error))
              : undefined;
          }}
        />
      ) : null}
    </FormDialog>
  );
}

function RoleForm({
  scope,
  pending,
  onCancel,
  onSubmit,
}: {
  scope: Scope;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (role: Record<string, unknown>, codes: string[]) => Promise<string | undefined>;
}) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const catalog = useManagedResource((signal) => permissionsFor(scope, signal));
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const canGrant = authority.allows('iam.role_permissions.manage');
  const eligible = (catalog.data ?? []).filter(
    (p) => customDelegable(p, 'TENANT') && authority.data?.permissions.includes(p.code),
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError('Nhập tên vai trò.');
    if (selected.length > 100) return setError('Chọn tối đa 100 quyền.');
    setError(
      await onSubmit(
        {
          name: name.trim(),
          description: description.trim() || null,
          ownerScopeType: 'TENANT',
          ownerScopeId: scope.id,
        },
        selected,
      ),
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      aria-label="Tạo vai trò"
      onSubmit={(event) => void submit(event)}
    >
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <TextField
        label="Tên vai trò"
        required
        maxLength={150}
        placeholder="Ví dụ: Nhân sự sự kiện"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextAreaField
        label="Mô tả"
        maxLength={2000}
        rows={2}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">Quyền của vai trò</legend>
        <ResourceStatus {...catalog} showReload={false} errorMessage={governanceError} />
        {!canGrant ? (
          <Alert>
            Tài khoản chưa có quyền gán quyền cho vai trò; có thể tạo vai trò trước rồi bổ sung sau.
          </Alert>
        ) : eligible.length === 0 && catalog.data ? (
          <p className="text-body text-fg-secondary">Không có quyền nào có thể ủy quyền.</p>
        ) : (
          <div className="max-h-[55dvh] overflow-y-auto pr-1">
            <PermissionPicker permissions={eligible} selected={selected} onChange={setSelected} />
          </div>
        )}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending}>
          Tạo vai trò
        </Button>
      </div>
    </form>
  );
}
