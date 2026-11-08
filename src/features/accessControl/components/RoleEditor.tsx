import { useScopedAuthority } from '../model/useScopedAuthority';
import { useState } from 'react';

import { Alert, Button, FormDialog } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { DataForm, Panel, ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { ScopeAuthorityStatus } from './ScopeAuthorityStatus';

import {
  customDelegable,
  permissionsFor,
  roleApi,
  type Permission,
  type Role,
  type Scope,
  type GovernanceRole,
} from '../api/governanceApi';
import { roleFields } from '../model/roleLabels';

export function RoleEditor({
  role: r,
  actor,
  assigned,
  resource,
  openOnMount = false,
  showTrigger = false,
  onClose,
}: {
  role: Role;
  actor: GovernanceRole;
  assigned: Permission[];
  resource: ReturnType<typeof useManagedResource<{ role: Role; permissions: Permission[] }>>;
  openOnMount?: boolean;
  showTrigger?: boolean;
  onClose?: () => void;
}) {
  const [editOpen, setEditOpen] = useState(openOnMount);
  const scope: Scope = { type: 'TENANT', id: r.ownerScopeId };
  const authority = useScopedAuthority(scope, actor);
  const catalog = useManagedResource((signal) => permissionsFor(scope, signal));
  const [selected, setSelected] = useState(assigned.map((p) => p.code));
  const eligible =
    catalog.data?.filter(
      (p) => customDelegable(p, 'TENANT') && authority.data?.permissions.includes(p.code),
    ) ?? [];
  const invalid =
    selected.length > 100 || selected.some((c) => !eligible.some((p) => p.code === c));
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} showReload={false} />
      {showTrigger && authority.allows('iam.roles.manage') ? (
        <div className="flex justify-end">
          <Button onClick={() => setEditOpen(true)}>Chỉnh sửa</Button>
        </div>
      ) : null}
      {authority.allows('iam.roles.manage') ? (
        <div className="flex justify-end">
          <ConfirmOperation
            title={r.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
            variant={r.status === 'ACTIVE' ? 'danger' : 'outline'}
            description={
              r.status === 'ACTIVE'
                ? `Không gán được ${r.name} cho nhân sự mới cho tới khi sử dụng lại.`
                : r.name
            }
            busy={resource.busy}
            disabled={!resource.writable}
            onConfirm={async () =>
              (
                await resource.mutate((context) =>
                  roleApi.setActive(r.roleId, r.status !== 'ACTIVE', r.version, context),
                )
              ).status === 'success'
            }
          />
        </div>
      ) : null}
      <FormDialog
        open={editOpen}
        title="Chỉnh sửa vai trò"
        description="Cập nhật thông tin và quyền được cấp cho vai trò."
        size="xl"
        onClose={() => {
          setEditOpen(false);
          onClose?.();
        }}
      >
        <div className="max-h-[calc(100dvh-13rem)] space-y-6 overflow-y-auto px-6 py-5">
          <DataForm
            fields={authority.allows('iam.roles.manage') ? roleFields : []}
            initial={{ name: r.name, description: r.description }}
            fieldLayout="single-column"
            fieldsPanelTitle={
              authority.allows('iam.roles.manage') ? 'Sửa thông tin vai trò' : undefined
            }
            actionsAlign="end"
            busy={!resource.writable}
            validate={() =>
              authority.allows('iam.role_permissions.manage') && invalid
                ? 'Một số quyền không còn được phép ủy quyền hoặc đã vượt quá giới hạn 100 quyền.'
                : undefined
            }
            onSave={async (v) => {
              let version = r.version;
              if (authority.allows('iam.roles.manage')) {
                const updateRole = await resource.mutate((context) =>
                  roleApi.update(
                    r.roleId,
                    { ...v, name: String(v.name ?? '').trim() || r.name, version },
                    context,
                  ),
                );
                if (updateRole.status !== 'success') return false;
                version = (await roleApi.get(r.roleId)).version;
              }
              if (authority.allows('iam.role_permissions.manage')) {
                const updatePermissions = await resource.mutate((context) =>
                  roleApi.setPermissions(r.roleId, selected, version, context),
                );
                return updatePermissions.status === 'success';
              }
              return true;
            }}
            onSaveSuccess={() => {
              setEditOpen(false);
              onClose?.();
            }}
          >
            {authority.allows('iam.role_permissions.manage') ? (
              <Panel title="Chọn quyền cho vai trò">
                <ResourceStatus {...catalog} showReload={false} />
                <p className="text-body text-fg-secondary">
                  Nhân sự giữ vai trò này được làm những việc đã chọn (tối đa 100 quyền).
                </p>
                {invalid ? (
                  <Alert tone="warning">Kiểm tra lại các quyền đã chọn trước khi lưu.</Alert>
                ) : null}
                <div className="sa-permission-picker grid gap-3 md:grid-cols-2">
                  {catalog.data
                    ?.filter((p) => customDelegable(p, 'TENANT') || selected.includes(p.code))
                    .map((p) => (
                      <label
                        key={p.code}
                        className="flex gap-3 rounded-md border border-border p-3 text-body"
                      >
                        <input
                          type="checkbox"
                          checked={selected.includes(p.code)}
                          disabled={
                            !resource.writable ||
                            (!eligible.some((e) => e.code === p.code) && !selected.includes(p.code))
                          }
                          onChange={(e) =>
                            setSelected((v) =>
                              e.target.checked ? [...v, p.code] : v.filter((c) => c !== p.code),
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
              </Panel>
            ) : null}
          </DataForm>
        </div>
      </FormDialog>
    </div>
  );
}

export function PermissionTable({ permissions }: { permissions: Permission[] }) {
  return (
    <Panel title={`Quyền hiện có (${permissions.length})`}>
      {permissions.length ? (
        <ul className="sa-permission-list grid gap-3 md:grid-cols-2">
          {permissions.map((p) => (
            <li key={p.code} className="rounded-md border border-border p-3">
              <p className="font-medium text-fg">{p.name}</p>
              {p.description ? (
                <p className="text-caption text-fg-secondary">{p.description}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
      )}
    </Panel>
  );
}
