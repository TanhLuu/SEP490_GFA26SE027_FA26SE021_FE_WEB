import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAuth } from '@/core/auth';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, Button, StatusBadge as Badge, type StatusTone } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  DataForm,
  Facts,
  Pagination,
  Panel,
  ResourceStatus,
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

const ROLE_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang sử dụng', tone: 'success' },
  INACTIVE: { label: 'Ngừng sử dụng', tone: 'neutral' },
};
const roleStatus = (status: string) => {
  const s = ROLE_STATUS[status] ?? { label: status, tone: 'neutral' as StatusTone };
  return <Badge label={s.label} tone={s.tone} />;
};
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
      <h1 className="text-h1 font-bold">
        {area?.actor === 'SUPER_ADMIN' ? 'Vai trò hệ thống' : 'Vai trò nhân sự'}
      </h1>
      {area?.actor === 'ASSOCIATION_ADMIN' ? (
        <p className="text-body text-fg-secondary">
          Mỗi vai trò là một nhóm quyền. Khi thêm nhân sự, bạn chọn vai trò phù hợp cho họ.
        </p>
      ) : null}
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
      {!authority.allows('iam.roles.read') ? <ScopeAuthorityStatus authority={authority} /> : null}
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
          onReload={authority.reload}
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
  onReload,
}: {
  scope: Scope;
  page: number;
  size: number;
  onPage: (p: number) => void;
  onSize: (n: number) => void;
  canCreate: boolean;
  base: string;
  onReload: () => void;
}) {
  const resource = useManagedResource((signal) => listRoles(scope, page, size, signal));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <ResourceStatus {...resource} reload={onReload} errorMessage={governanceError} />
      {canCreate ? (
        <div>
          <Button disabled={!resource.writable} onClick={() => setCreating(true)}>
            Tạo vai trò
          </Button>
        </div>
      ) : (
        <Alert>Vai trò hệ thống do BizConnect quản lý và chỉ để xem.</Alert>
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
                  {['Tên vai trò', 'Mô tả', 'Trạng thái'].map((h) => (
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
                    <td className="p-3 text-fg-secondary">{r.description ?? '—'}</td>
                    <td className="p-3">{roleStatus(r.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!resource.data.items.length ? <p className="p-4">Chưa có vai trò nào.</p> : null}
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
      <h1 className="text-h1 font-bold">{r?.name ?? 'Chi tiết vai trò'}</h1>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {candidate && !belongsToArea ? (
        <Alert tone="danger">Vai trò không thuộc khu vực quản trị hiện tại.</Alert>
      ) : null}
      {r ? (
        <>
          <Panel title="Thông tin vai trò">
            <Facts
              values={{
                Loại: r.roleType === 'SYSTEM' ? 'Vai trò hệ thống' : 'Vai trò của hiệp hội',
                ...(r.ownerScopeId
                  ? { 'Hiệp hội': <EntityName kind="tenant" id={r.ownerScopeId} /> }
                  : {}),
                'Trạng thái': roleStatus(r.status),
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
            <Alert>Vai trò hệ thống do BizConnect quản lý nên không sửa được.</Alert>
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
          <Panel title="Sửa thông tin vai trò">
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
            title={r.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
            description={
              r.status === 'ACTIVE'
                ? `Không gán được ${r.name} cho nhân sự mới cho tới khi sử dụng lại.`
                : r.name
            }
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
        <Panel title="Chọn quyền cho vai trò">
          <ResourceStatus {...catalog} />
          <p className="text-body text-fg-secondary">
            Nhân sự giữ vai trò này được làm những việc đã chọn (tối đa 100 quyền).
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
                    {p.description ? (
                      <small className="block text-fg-muted">{p.description}</small>
                    ) : null}
                  </span>
                </label>
              ))}
          </div>
          <ConfirmOperation
            title="Lưu bộ quyền"
            description={`${r.name} sẽ có ${selected.length} quyền đã chọn.`}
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
    <Panel title={`Quyền hiện có (${permissions.length})`}>
      {permissions.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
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
