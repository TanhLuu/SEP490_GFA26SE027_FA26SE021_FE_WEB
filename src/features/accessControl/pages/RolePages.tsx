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
import { ScopeSelector, ScopeAuthorityStatus } from '../components/ScopeSelector';
import {
  customDelegable,
  iam,
  listRoles,
  permissionsFor,
  readIam,
  type Permission,
  type Role,
  type Scope,
} from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';

const roleFields: FormField[] = [
  { key: 'name', label: 'Tên vai trò', required: true, max: 150 },
  { key: 'description', label: 'Mô tả', kind: 'multiline', max: 2000 },
];
export function RoleListPage() {
  const { accessContext } = useAuth();
  const systemAdmin = accessContext.status === 'resolved' && accessContext.role === 'SUPER_ADMIN';
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Vai trò và quyền</h1>
      {systemAdmin ? (
        <RoleList scope={{ type: 'PLATFORM', id: null }} />
      ) : (
        <ScopeSelector types={['TENANT']}>
          {(scope) => <RoleList key={`${scope.type}.${scope.id}`} scope={scope} />}
        </ScopeSelector>
      )}
    </div>
  );
}
function RoleList({ scope }: { scope: Scope }) {
  const authority = useScopedAuthority(scope);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  return (
    <div className="space-y-5">
      <ScopeAuthorityStatus authority={authority} />
      {authority.allows('iam.roles.read') ? (
        <RolesTable
          key={`${page}.${size}`}
          scope={scope}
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
}) {
  const resource = useManagedResource((signal) => listRoles(scope, page, size, signal));
  const [creating, setCreating] = useState(false);
  return (
    <>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {canCreate ? (
        <Button disabled={!resource.writable} onClick={() => setCreating(!creating)}>
          {creating ? 'Đóng biểu mẫu' : 'Tạo CUSTOM role'}
        </Button>
      ) : (
        <Alert>Vai trò SYSTEM chỉ xem; CUSTOM role chỉ thuộc TENANT.</Alert>
      )}
      {creating && canCreate ? (
        <Panel title="Vai trò mới của TENANT">
          <DataForm
            fields={[
              {
                key: 'code',
                label: 'Mã vai trò',
                required: true,
                max: 100,
                validate: (v) =>
                  !/^[A-Z0-9_]+$/.test(v) ||
                  ['SUPER_ADMIN', 'ASSOCIATION_ADMIN', 'BUSINESS_OWNER'].includes(v)
                    ? 'Dùng chữ hoa, số hoặc gạch dưới; không dùng mã SYSTEM.'
                    : undefined,
              },
              ...roleFields,
            ]}
            busy={!resource.writable}
            label="Tạo vai trò"
            onSave={async (v) => {
              const result = await resource.mutate(iam('roles'), {
                method: 'POST',
                body: { ...v, ownerScopeType: 'TENANT', ownerScopeId: scope.id },
              });
              if (result.status === 'success') setCreating(false);
              return result.status === 'success';
            }}
          />
        </Panel>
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
                      <Link
                        to={`/admin/access/roles/${r.roleId}`}
                        className="text-primary underline"
                      >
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
  return <RoleDetail key={roleId} id={roleId} />;
}
function RoleDetail({ id }: { id: string }) {
  const resource = useManagedResource(async (signal) => {
    const [role, permissions] = await Promise.all([
      readIam<Role>(`roles/${id}`, signal),
      readIam<Permission[]>(`roles/${id}/permissions`, signal),
    ]);
    return { role, permissions };
  });
  const r = resource.data?.role;
  return (
    <div className="space-y-5">
      <Link to="/admin/access/roles" className="text-primary underline">
        Vai trò
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết vai trò</h1>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {r ? (
        <>
          <Panel title={r.name}>
            <Facts
              values={{
                Mã: r.code,
                'Role ID': r.roleId,
                Loại: r.roleType,
                'Owner scope': r.ownerScopeType,
                'Phạm vi áp dụng':
                  r.roleType === 'SYSTEM'
                    ? SYSTEM_ROLE_SCOPE[r.code as SystemRole]
                    : 'TENANT / UNIT',
                'Owner ID': r.ownerScopeId,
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
  assigned,
  resource,
}: {
  role: Role;
  assigned: Permission[];
  resource: ReturnType<typeof useManagedResource<{ role: Role; permissions: Permission[] }>>;
}) {
  const scope: Scope = { type: 'TENANT', id: r.ownerScopeId };
  const authority = useScopedAuthority(scope);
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
            Chọn tối đa 100 quyền đang hoạt động, phù hợp TENANT và được phép ủy quyền. Backend còn
            kiểm tra các UNIT đã được gán.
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
export function PermissionCatalogPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Danh mục quyền IAM</h1>
      <ScopeSelector types={['PLATFORM', 'TENANT', 'COMPANY']}>
        {(scope) => <PermissionCatalog key={`${scope.type}.${scope.id}`} scope={scope} />}
      </ScopeSelector>
      <Alert>
        UNIT là phạm vi gán staff; catalog quyền hiện không cấp permission đọc catalog tại UNIT.
        COMPANY chỉ dùng owner, không tạo CUSTOM role.
      </Alert>
    </div>
  );
}
function PermissionCatalog({ scope }: { scope: Scope }) {
  const authority = useScopedAuthority(scope);
  return (
    <>
      <ScopeAuthorityStatus authority={authority} />
      {authority.allows('iam.permissions.read') ? (
        <CatalogData scope={scope} />
      ) : (
        <Alert>Không có quyền đọc catalog tại phạm vi này.</Alert>
      )}
    </>
  );
}
function CatalogData({ scope }: { scope: Scope }) {
  const resource = useManagedResource((signal) => permissionsFor(scope, signal));
  return (
    <>
      <ResourceStatus {...resource} />
      {resource.data ? <PermissionTable permissions={resource.data} /> : null}
    </>
  );
}
function PermissionTable({ permissions }: { permissions: Permission[] }) {
  return (
    <Panel title="Danh sách quyền">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-body">
          <thead>
            <tr>
              {['Quyền', 'Service', 'Phạm vi', 'Cho CUSTOM', 'Trạng thái'].map((s) => (
                <th key={s} className="p-3">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((p) => (
              <tr key={p.code} className="border-t border-border">
                <td className="p-3">
                  {p.name}
                  <small className="block text-fg-muted">{p.code}</small>
                  <span className="block text-caption">{p.description}</span>
                </td>
                <td className="p-3">{p.serviceName}</td>
                <td className="p-3">{p.allowedScopes.join(', ')}</td>
                <td className="p-3">
                  {p.isCustomAssignable &&
                  !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code)
                    ? 'Có'
                    : 'Không'}
                </td>
                <td className="p-3">{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!permissions.length ? <p className="p-4">Chưa có quyền được trả về.</p> : null}
      </div>
    </Panel>
  );
}
