import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, Button, TextAreaField, TextField } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { customDelegable, permissionsFor, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { PermissionPicker } from './PermissionPicker';
import { ScopeAuthorityStatus } from './ScopeAuthorityStatus';

export interface RoleDraft {
  name: string;
  description: string | null;
  /** Null while the permission list cannot be shown: the permissions of the role stay as they are. */
  codes: string[] | null;
}

/** Name, description and permissions of an association role: creates one and edits one. */
export function RoleForm({
  scope,
  initial,
  holders = 0,
  submitLabel,
  pending,
  failure,
  onSubmit,
  onCancel,
}: {
  scope: Scope;
  initial?: { name: string; description: string | null; codes: string[] };
  /** People holding the role now: it must keep at least one permission for them. */
  holders?: number;
  submitLabel: string;
  pending: boolean;
  /** Why the last attempt failed, shown next to the button that was pressed. */
  failure?: ReactNode;
  onSubmit: (draft: RoleDraft) => void;
  onCancel: () => void;
}) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const catalog = useManagedResource((signal) => permissionsFor(scope, signal));
  const nameField = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial?.name ?? '');
  const [nameError, setNameError] = useState<string>();
  const [description, setDescription] = useState(initial?.description ?? '');
  const [chosen, setChosen] = useState<readonly string[]>(initial?.codes ?? []);

  const canGrant = authority.allows('iam.role_permissions.manage');
  const offered = canGrant
    ? catalog.data?.filter(
        (p) => customDelegable(p, 'TENANT') && authority.data?.permissions.includes(p.code),
      )
    : undefined;
  const codes = offered ? chosen.filter((code) => offered.some((p) => p.code === code)) : null;
  const emptied = holders > 0 && codes?.length === 0;
  const loading = authority.status === 'loading' || catalog.status === 'loading';

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Vui lòng nhập tên vai trò.');
      nameField.current?.focus();
      return;
    }
    onSubmit({ name: name.trim(), description: description.trim() || null, codes });
  }

  return (
    <form noValidate aria-label={submitLabel} className="flex flex-col gap-4" onSubmit={submit}>
      <TextField
        ref={nameField}
        label="Tên vai trò"
        required
        maxLength={150}
        placeholder="Ví dụ: Nhân sự sự kiện"
        value={name}
        error={nameError}
        onChange={(event) => {
          setName(event.target.value);
          setNameError(undefined);
        }}
      />
      <TextAreaField
        label="Mô tả"
        maxLength={2000}
        rows={2}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-body font-medium text-fg">Quyền của vai trò</legend>
        {!canGrant ? (
          <ScopeAuthorityStatus authority={authority} />
        ) : offered ? (
          <PermissionPicker
            permissions={offered}
            selected={codes ?? []}
            onChange={setChosen}
            disabled={pending}
          />
        ) : (
          <ResourceStatus
            {...catalog}
            showReload={Boolean(catalog.error)}
            errorMessage={governanceError}
          />
        )}
      </fieldset>
      {/* Stays in view while the permissions scroll, so the reason is always next to the button. */}
      <div className="management-form-actions">
        {emptied || failure ? (
          <div className="flex w-full flex-col gap-3">
            {emptied ? (
              <Alert tone="warning">
                Vai trò đang có {holders} nhân sự giữ nên phải còn ít nhất 1 quyền. Muốn họ ngừng
                làm việc, hãy thu hồi quyền ở trang Nhân sự.
              </Alert>
            ) : null}
            {failure}
          </div>
        ) : null}
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" loading={pending} disabled={pending || loading || emptied}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
