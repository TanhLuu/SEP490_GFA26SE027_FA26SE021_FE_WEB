import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAuth } from '@/core/auth';
import { SYSTEM_ROLE_SCOPE, type SystemRole } from '@/core/permissions/systemRoles';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, Button } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  DataForm,
  Facts,
  Pagination,
  Panel,
  ResourceStatus,
  StatusBadge,
  ConfirmOperation,
  type FormField,
} from '@/shared/ui/ManagementControls';
import { ScopeAuthorityStatus } from '../components/ScopeAuthorityStatus';
import { CreateRoleDialog } from '../components/CreateRoleDialog';
import {
  customDelegable,
  iam,
  listRoles,
  permissionsFor,
  readIam,
  type Permission,
  type Role,
  type Scope,
  type GovernanceRole,
} from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';

const roleFields: FormField[] = [
  { key: 'name', label: 'Tên vai trò', required: true, max: 150 },
  { key: 'description', label: 'Mô tả', kind: 'multiline', max: 2000 },
];
/** SYSTEM definitions belong to Super Admin; CUSTOM definitions belong to the current AA tenant. */
function useRoleArea() {
  const { accessContext } = useAuth();
  if (accessContext.status !== 'resolved') return null;
  if (accessContext.role === 'SUPER_ADMIN')
    return {
      scope: { type: 'PLATFORM', id: null } as Scope,
      actor: 'SUPER_ADMIN' as const,
      base: '/admin/access',
    };
  if (
    accessContext.role === 'ASSOCIATION_ADMIN' &&
    accessContext.scopeType === 'TENANT' &&
    accessContext.scopeId
  )
    return {
      scope: { type: 'TENANT', id: accessContext.scopeId } as Scope,
      actor: 'ASSOCIATION_ADMIN' as const,
      base: '/association/access',
    };
  return null;
}
export function RoleListPage() {
  const area = useRoleArea();
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Vai trò và quyền</h1>
      {area ? (
        <RoleList key={`${area.scope.type}.${area.scope.id}`} {...area} />
      ) : (
        <Alert>Chưa xác nhận quyền quản trị vai trò.</Alert>
      )}
    </div>
  );
}
function RoleList({ scope, actor, base }: { scope: Scope; actor: GovernanceRole; base: string }) {
  const authority = useScopedAuthority(scope, actor);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} />
      {authority.allows('iam.roles.read') ? (
        <RolesTable
          key={`${page}.${size}`}
          scope={scope}
          base={base}
          page={page}
          size={size}
          onPage={setPage}
          onSize={(n) => {
            setSize(n);
            setPage(1);
          }}
          canCreate={scope.type === 'TENANT' && authority.allows('iam.roles.manage')}
        />
      ) : (
        <Alert>Danh sách cần quyền đọc vai trò trong phạm vi đã chọn.</Alert>
      )}
    </div>
  );
}
function RolesTable({
  scope,
  base,
  page,
  size,
  onPage,
  onSize,
  canCreate,
}: {
  scope: Scope;
  page: number;
  size: number;
  onPage: (p: number) => void;
  onSize: (n: number) => void;
  canCreate: boolean;
  base: string;
}) {
  const resource = useManagedResource((signal) => listRoles(scope, page, size, signal));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {canCreate ? (
        <div>
          <Button disabled={!resource.writable} onClick={() => setCreating(true)}>
            Tạo vai trò
          </Button>
        </div>
      ) : (
        <Alert>Vai trò SYSTEM chỉ xem; CUSTOM role chỉ thuộc TENANT.</Alert>
      )}
      {canCreate ? (
        <CreateRoleDialog
          open={creating}
          scope={scope}
          onClose={() => setCreating(false)}
          onCreated={resource.reload}
        />
      ) : null}
      {resource.data ? (
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full text-left text-body">
              <thead className="bg-subtle">
                <tr>
                  {['Tên', 'Mã', 'Loại', 'Owner', 'Trạng thái', 'Version'].map((h) => (
                    <th className="p-3" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resource.data.items.map((r) => (
                  <tr className="border-t border-border" key={r.roleId}>
                    <td className="p-3">
                      <Link to={`${base}/roles/${r.roleId}`} className="text-primary underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="p-3">{r.code}</td>
                    <td className="p-3">{r.roleType}</td>
                    <td className="p-3">{r.ownerScopeType}</td>
                    <td className="p-3">
                      <StatusBadge value={r.status} />
                    </td>
                    <td className="p-3">{r.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!resource.data.items.length ? (
              <p className="p-4">Chưa có vai trò tại phạm vi này.</p>
            ) : null}
          </div>
          <Pagination
            page={page}
            size={size}
            total={resource.data.total}
            onPage={onPage}
            onSize={onSize}
          />
        </>
      ) : null}
    </>
  );
}
export function RoleDetailPage() {
  const { roleId = '' } = useParams();
  const area = useRoleArea();
  return area ? (
    <RoleDetail key={`${area.base}.${roleId}`} id={roleId} area={area} />
  ) : (
    <Alert>Chưa xác nhận quyền quản trị vai trò.</Alert>
  );
}
function RoleDetail({
  id,
  area,
}: {
  id: string;
  area: NonNullable<ReturnType<typeof useRoleArea>>;
}) {
  const resource = useManagedResource(async (signal) => {
    const [role, permissions] = await Promise.all([
      readIam<Role>(`roles/${id}`, signal),
      readIam<Permission[]>(`roles/${id}/permissions`, signal),
    ]);
    return { role, permissions };
  });
  const candidate = resource.data?.role;
  const belongsToArea =
    candidate &&
    (area.actor === 'SUPER_ADMIN'
      ? candidate.roleType === 'SYSTEM' && candidate.ownerScopeType === 'PLATFORM'
      : candidate.roleType === 'CUSTOM' &&
        candidate.ownerScopeType === 'TENANT' &&
        candidate.ownerScopeId?.toLowerCase() === area.scope.id?.toLowerCase());
  const r = belongsToArea ? candidate : undefined;
  return (
    <div className="space-y-5">
      <Link to={`${area.base}/roles`} className="text-primary underline">
        Vai trò
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết vai trò</h1>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {candidate && !belongsToArea ? (
        <Alert tone="danger">Vai trò không thuộc khu vực quản trị hiện tại.</Alert>
      ) : null}
      {r ? (
        <>
          <Panel title={r.name}>
            <Facts
              values={{
                Mã: r.code,
                Loại: r.roleType,
                'Owner scope': r.ownerScopeType,
                'Phạm vi áp dụng':
                  r.roleType === 'SYSTEM' ? SYSTEM_ROLE_SCOPE[r.code as SystemRole] : 'TENANT',
                'Hiệp hội': <EntityName kind="tenant" id={r.ownerScopeId} />,
                'Trạng thái': r.status,
                Version: r.version,
                'Mô tả': r.description,
              }}
            />
          </Panel>
          <PermissionTable permissions={resource.data?.permissions ?? []} />
          {r.roleType === 'CUSTOM' && r.ownerScopeType === 'TENANT' ? (
            <RoleEditor
              key={`${r.roleId}.${r.version}`}
              role={r}
              actor={area.actor}
              assigned={resource.data?.permissions ?? []}
              resource={resource}
            />
          ) : (
            <Alert>
              Vai trò SYSTEM bất biến. Provisioning chịu trách nhiệm về các vai trò này.
            </Alert>
          )}
        </>
      ) : null}
    </div>
  );
}
function RoleEditor({
  role: r,
  actor,
  assigned,
  resource,
}: {
  role: Role;
  actor: GovernanceRole;
  assigned: Permission[];
  resource: ReturnType<typeof useManagedResource<{ role: Role; permissions: Permission[] }>>;
}) {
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
      <ScopeAuthorityStatus authority={authority} />
      {authority.allows('iam.roles.manage') ? (
        <>
          <Panel title="Sửa CUSTOM role">
            <DataForm
              fields={roleFields}
              initial={{ name: r.name, description: r.description }}
              busy={!resource.writable}
              onSave={async (v) =>
                (
                  await resource.mutate(iam(`roles/${r.roleId}`), {
                    method: 'PATCH',
                    body: { ...v, version: r.version },
                  })
                ).status === 'success'
              }
            />
          </Panel>
          <ConfirmOperation
            title={r.status === 'ACTIVE' ? 'Ngừng CUSTOM role' : 'Kích hoạt CUSTOM role'}
            description={r.name}
            busy={resource.busy}
            disabled={!resource.writable}
            onConfirm={async () =>
              (
                await resource.mutate(
                  iam(`roles/${r.roleId}/${r.status === 'ACTIVE' ? 'deactivate' : 'activate'}`),
                  { method: 'POST', body: { version: r.version } },
                )
              ).status === 'success'
            }
          />
        </>
      ) : null}
      {authority.allows('iam.role_permissions.manage') ? (
        <Panel title="Thay thế quyền của CUSTOM role">
          <ResourceStatus {...catalog} />
          <p className="text-body text-fg-secondary">
            Chọn tối đa 100 quyền đang hoạt động, phù hợp TENANT và được phép ủy quyền.
          </p>
          {invalid ? (
            <Alert tone="warning">
              Một số quyền đang chọn không còn được phép ủy quyền. Bỏ chọn trước khi lưu.
            </Alert>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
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
                    <small className="block text-fg-muted">{p.code}</small>
                  </span>
                </label>
              ))}
          </div>
          <ConfirmOperation
            title="Lưu bộ quyền"
            description={`${selected.length} quyền sẽ thay thế bộ quyền hiện có của ${r.name}.`}
            busy={resource.busy}
            disabled={!resource.writable || catalog.status !== 'success' || invalid}
            onConfirm={async () =>
              (
                await resource.mutate(iam(`roles/${r.roleId}/permissions`), {
                  method: 'PUT',
                  body: { permissionCodes: selected, version: r.version },
                })
              ).status === 'success'
            }
          />
        </Panel>
      ) : null}
    </div>
  );
}
function PermissionTable({ permissions }: { permissions: Permission[] }) {
  return (
    <Panel title="Danh sách quyền">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-body">
          <thead>
            <tr className="border-b border-border bg-subtle/50 text-caption font-semibold text-fg-muted uppercase tracking-wider">
              <th className="py-3 px-4">Quyền</th>
              <th className="py-3 px-4">Service</th>
              <th className="py-3 px-4">Phạm vi</th>
              <th className="py-3 px-4 text-center">Cho CUSTOM</th>
              <th className="py-3 px-4 text-center">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {permissions.map((p) => (
              <tr key={p.code} className="hover:bg-subtle/40 transition-colors">
                <td className="py-3 px-4">
                  <div className="font-semibold text-fg">{p.name}</div>
                  <code className="text-caption font-mono text-fg-muted">{p.code}</code>
                  {p.description ? (
                    <span className="block text-caption text-fg-secondary">{p.description}</span>
                  ) : null}
                </td>
                <td className="py-3 px-4">{p.serviceName}</td>
                <td className="py-3 px-4">{p.allowedScopes.join(', ')}</td>
                <td className="py-3 px-4 text-center">
                  {p.isCustomAssignable &&
                  !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code)
                    ? 'Có'
                    : 'Không'}
                </td>
                <td className="py-3 px-4 text-center">{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!permissions.length ? (
          <p className="p-4 text-caption text-fg-muted">Chưa có quyền được trả về.</p>
        ) : null}
      </div>
    </Panel>
  );
}
