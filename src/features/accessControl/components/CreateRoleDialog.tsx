import { useState, type FormEvent } from 'react';
import { apiRequest } from '@/core/api';
import { normalizeError } from '@/core/errors';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, TextAreaField, TextField } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { useScopedAuthority } from '../hooks/useScopedAuthority';
import { customDelegable, iam, permissionsFor, type Role, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { SYSTEM_CODES, suggestRoleCode } from '../model/roleCode';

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
  const action = useSubmitAction(
    async (signal, body: { role: Record<string, unknown>; codes: string[] }) => {
      const role = await apiRequest<Role>(iam('roles'), {
        method: 'POST',
        body: body.role,
        authenticated: true,
        signal,
      });
      if (body.codes.length > 0)
        await apiRequest<Role>(iam(`roles/${role.roleId}/permissions`), {
          method: 'PUT',
          body: { permissionCodes: body.codes, version: role.version },
          authenticated: true,
          signal,
        });
      return role;
    },
  );
  return (
    <FormDialog
      open={open}
      title="Tạo vai trò nhân sự"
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
  const [code, setCode] = useState('');
  const [codeEdited, setCodeEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const canGrant = authority.allows('iam.role_permissions.manage');
  const eligible = (catalog.data ?? []).filter(
    (p) => customDelegable(p, 'TENANT') && authority.data?.permissions.includes(p.code),
  );
  const effectiveCode = codeEdited ? code : suggestRoleCode(name);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError('Nhập tên vai trò.');
    if (!/^[A-Z0-9_]+$/.test(effectiveCode) || SYSTEM_CODES.includes(effectiveCode))
      return setError('Mã vai trò chỉ gồm chữ hoa, số, gạch dưới và không trùng vai trò hệ thống.');
    if (selected.length > 100) return setError('Chọn tối đa 100 quyền.');
    setError(
      await onSubmit(
        {
          code: effectiveCode,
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
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Tên vai trò"
          required
          maxLength={150}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          label="Mã vai trò"
          required
          maxLength={100}
          hint="Tự sinh từ tên; có thể sửa. Không đổi được sau khi tạo."
          value={effectiveCode}
          onChange={(event) => {
            setCodeEdited(true);
            setCode(event.target.value.toUpperCase());
          }}
        />
      </div>
      <TextAreaField
        label="Mô tả"
        maxLength={2000}
        rows={2}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">Quyền của vai trò</legend>
        <ResourceStatus {...catalog} errorMessage={governanceError} />
        {!canGrant ? (
          <Alert>
            Tài khoản chưa có quyền gán quyền cho vai trò; có thể tạo vai trò trước rồi bổ sung sau.
          </Alert>
        ) : eligible.length === 0 && catalog.data ? (
          <p className="text-body text-fg-secondary">Không có quyền nào có thể ủy quyền.</p>
        ) : (
          <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
            {eligible.map((p) => (
              <label
                key={p.code}
                className="flex gap-3 rounded-md border border-border p-3 text-body"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(p.code)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, p.code]
                        : current.filter((c) => c !== p.code),
                    )
                  }
                />
                <span>
                  {p.name}
                  {p.description ? (
                    <small className="block text-fg-muted">{p.description}</small>
                  ) : null}
                </span>
              </label>
            ))}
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
