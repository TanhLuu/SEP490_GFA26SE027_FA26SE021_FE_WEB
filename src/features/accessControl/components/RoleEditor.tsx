import { useScopedAuthority } from '../model/useScopedAuthority';
import { useState } from 'react';

import { Alert, Button, FormDialog } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { DataForm, Panel, ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { ScopeAuthorityStatus } from './ScopeAuthorityStatus';
import { GroupedPermissionList, PermissionPicker } from './PermissionPicker';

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
import { governanceError } from '../model/governanceErrors';

export function RoleEditor({
  role: r,
  actor,
  assigned,
  resource,
  openOnMount = false,
  showTrigger = false,
  showStatusAction = true,
  onClose,
}: {
  role: Role;
  actor: GovernanceRole;
  assigned: Permission[];
  resource: ReturnType<typeof useManagedResource<{ role: Role; permissions: Permission[] }>>;
  openOnMount?: boolean;
  showTrigger?: boolean;
  /** The list opens the editor alone; its status button belongs to the detail view. */
  showStatusAction?: boolean;
  onClose?: () => void;
}) {
  const [editOpen, setEditOpen] = useState(openOnMount);
  const scope: Scope = { type: 'TENANT', id: r.ownerScopeId };
  const authority = useScopedAuthority(scope, actor);
  const catalog = useManagedResource((signal) => permissionsFor(scope, signal));
  const custom =
    actor === 'ASSOCIATION_ADMIN' && r.roleType === 'CUSTOM' && r.ownerScopeType === 'TENANT';
  const canManageRole = custom && authority.allows('iam.roles.manage');
  const canManagePermissions = custom && authority.allows('iam.role_permissions.manage');
  const [selected, setSelected] = useState(
    assigned.filter((p) => customDelegable(p, 'TENANT')).map((p) => p.code),
  );
  const eligible =
    catalog.data?.filter(
      (p) => customDelegable(p, 'TENANT') && authority.data?.permissions.includes(p.code),
    ) ?? [];
  const invalid =
    selected.length > 100 || selected.some((c) => !eligible.some((p) => p.code === c));
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} showReload={false} />
      {showTrigger && (canManageRole || canManagePermissions) ? (
        <div className="flex justify-end">
          <Button
            disabled={!resource.writable}
            onClick={() => {
              setSelected(assigned.filter((p) => customDelegable(p, 'TENANT')).map((p) => p.code));
              setEditOpen(true);
            }}
          >
            Chỉnh sửa
          </Button>
        </div>
      ) : null}
      {canManageRole && showStatusAction ? (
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
        busy={resource.busy}
        title="Chỉnh sửa vai trò"
        description="Cập nhật thông tin và quyền được cấp cho vai trò."
        size="xl"
        onClose={() => {
          setEditOpen(false);
          onClose?.();
        }}
      >
        <div className="space-y-5">
          {resource.status === 'loading' ||
          resource.error ||
          resource.mutationError ||
          resource.notice ? (
            <ResourceStatus
              {...resource}
              showReload={Boolean(resource.mutationError)}
              errorMessage={governanceError}
            />
          ) : null}
          {authority.status !== 'success' || !authority.verified ? (
            <ScopeAuthorityStatus authority={authority} />
          ) : canManageRole || canManagePermissions ? (
            <DataForm
              fields={canManageRole ? roleFields : []}
              initial={{ name: r.name, description: r.description }}
              fieldLayout="single-column"
              actionsAlign="end"
              busy={!resource.writable || (canManagePermissions && catalog.status !== 'success')}
              validate={() =>
                canManagePermissions && invalid
                  ? 'Một số quyền không còn được phép ủy quyền hoặc đã vượt quá giới hạn 100 quyền.'
                  : undefined
              }
              onSave={async (v) => {
                // Reload once after all writes, so the version-keyed editor stays mounted until permissions finish.
                const outcome = await resource.mutate(async (context) => {
                  let current = r;
                  const name = String(v.name ?? '').trim() || r.name;
                  const description =
                    v.description === undefined
                      ? r.description
                      : String(v.description ?? '').trim() || null;
                  if (canManageRole && (name !== r.name || description !== r.description))
                    current = await roleApi.update(
                      r.roleId,
                      { name, description, version: current.version },
                      context,
                    );
                  if (canManagePermissions)
                    current = await roleApi.setPermissions(
                      r.roleId,
                      selected,
                      current.version,
                      context,
                    );
                  return current;
                });
                return outcome.status === 'success';
              }}
              onSaveSuccess={() => {
                setEditOpen(false);
                onClose?.();
              }}
            >
              {canManagePermissions ? (
                <section className="space-y-3 pt-2" aria-label="Quyền của vai trò">
                  <div>
                    <h3 className="text-sm font-semibold text-fg">Quyền của vai trò</h3>
                    <p className="mt-0.5 text-[13px] text-fg-secondary">
                      Nhân sự giữ vai trò này được làm những việc đã chọn (tối đa 100 quyền).
                    </p>
                  </div>
                  {catalog.status === 'loading' || catalog.error ? (
                    <ResourceStatus {...catalog} showReload={false} />
                  ) : null}
                  {invalid ? (
                    <Alert tone="warning">Kiểm tra lại các quyền đã chọn trước khi lưu.</Alert>
                  ) : null}
                  <PermissionPicker
                    permissions={catalog.data?.filter((p) => customDelegable(p, 'TENANT')) ?? []}
                    selected={selected}
                    onChange={setSelected}
                    canToggle={(code) => eligible.some((e) => e.code === code)}
                    disabled={!resource.writable}
                  />
                </section>
              ) : null}
            </DataForm>
          ) : (
            <Alert>Không có quyền chỉnh sửa vai trò này.</Alert>
          )}
        </div>
      </FormDialog>
    </div>
  );
}

export function PermissionTable({ permissions }: { permissions: Permission[] }) {
  return (
    <Panel title={`Quyền hiện có (${permissions.length})`}>
      {permissions.length ? (
        <GroupedPermissionList permissions={permissions} />
      ) : (
        <p className="text-body text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
      )}
    </Panel>
  );
}
