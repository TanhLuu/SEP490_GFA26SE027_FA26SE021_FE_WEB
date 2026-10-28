import { useAuth } from '@/core/auth';
import { SYSTEM_ROLE_SCOPE, type ScopeType, type SystemRole } from '@/core/permissions/systemRoles';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  SelectField,
  TextField,
} from '@/shared/ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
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
import { ScopeAuthorityStatus } from '../components/ScopeSelector';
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3">
      <PageHeader
        title="Vai trò và quyền"
        description={
          area?.scope.type === 'TENANT'
            ? 'Tạo vai trò nhân sự và quản lý quyền truy cập phù hợp với công việc trong hiệp hội.'
            : 'Tra cứu vai trò hệ thống và phạm vi quyền được áp dụng.'
        }
      />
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3">
      <ScopeAuthorityStatus authority={authority} showReload={false} />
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
      <ResourceStatus {...resource} errorMessage={governanceError} showReload={false} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          disabled={resource.status === 'loading'}
          onClick={resource.reload}
        >
          Tải lại
        </Button>
        {canCreate ? (
          <Button
            className="min-h-10 px-3 text-[11px] tracking-[0.08em]"
            disabled={!resource.writable}
            onClick={() => setCreating(!creating)}
          >
            {creating ? 'Đóng biểu mẫu' : 'Tạo CUSTOM role'}
          </Button>
        ) : null}
      </div>
      {creating && canCreate ? (
        <Panel
          title="Tạo CUSTOM role"
          description="Tạo vai trò theo nhiệm vụ của nhân sự. Sau khi tạo, hãy mở vai trò để chọn quyền phù hợp."
        >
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
        <Panel
          title="Danh sách vai trò"
          description="Chọn tên vai trò để xem thông tin và quyền đã gán."
        >
          {resource.data.items.length ? (
            <div className="overflow-x-auto rounded-lg border border-border bg-surface">
              <table className="w-full text-left text-body">
                <thead className="bg-subtle text-caption font-semibold text-fg-secondary">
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
                    <tr
                      className="border-t border-border transition-colors hover:bg-subtle/60"
                      key={r.roleId}
                    >
                      <td className="p-3">
                        <Link
                          to={`${base}/roles/${r.roleId}`}
                          className="font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
            </div>
          ) : (
            <EmptyBlock
              icon="shield"
              title="Chưa có vai trò nào"
              description={
                canCreate
                  ? 'Tạo CUSTOM role đầu tiên để bắt đầu phân quyền cho nhân sự hiệp hội.'
                  : 'Không có vai trò trong phạm vi này.'
              }
            />
          )}
          {resource.data.total > 0 ? (
            <Pagination
              page={page}
              size={size}
              total={resource.data.total}
              onPage={onPage}
              onSize={onSize}
            />
          ) : null}
        </Panel>
      ) : resource.status === 'loading' ? (
        <Panel title="Danh sách vai trò">
          <LoadingBlock rows={3} />
        </Panel>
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
      <PageHeader
        title="Chi tiết vai trò"
        description="Xem thông tin phạm vi và quản lý quyền của vai trò."
        breadcrumbs={[
          { label: 'Vai trò', to: `${area.base}/roles` },
          { label: r?.name ?? 'Chi tiết vai trò' },
        ]}
      />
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
  const area = useRoleArea();
  if (!area) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <PageHeader
          title="Danh mục quyền hệ thống"
          description="Tra cứu danh mục quyền hạn, phân bổ phạm vi áp dụng và tính tương thích với vai trò tùy biến."
        />
        <Alert>Chưa xác nhận quyền đọc danh mục.</Alert>
      </div>
    );
  }

  return <PermissionCatalogView scope={area.scope} actor={area.actor} />;
}

function PermissionCatalogView({ scope, actor }: { scope: Scope; actor: GovernanceRole }) {
  const authority = useScopedAuthority(scope, actor);
  const loader = useCallback(
    (signal: AbortSignal) => permissionsFor(scope, signal),
    [scope.type, scope.id],
  );
  const catalog = useAsyncResource(loader);

  const [search, setSearch] = useState('');
  const [scopeTypeFilter, setScopeTypeFilter] = useState('ALL');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [customFilter, setCustomFilter] = useState('ALL');

  const allPermissions = catalog.data ?? [];
  const uniqueServices = useMemo(() => {
    const set = new Set<string>();
    allPermissions.forEach((p) => {
      if (p.serviceName) set.add(p.serviceName);
    });
    return Array.from(set).sort();
  }, [allPermissions]);

  const filteredPermissions = useMemo(() => {
    return allPermissions.filter((p) => {
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchCode = p.code.toLowerCase().includes(q);
        const matchName = p.name.toLowerCase().includes(q);
        const matchDesc = p.description?.toLowerCase().includes(q) ?? false;
        if (!matchCode && !matchName && !matchDesc) return false;
      }

      if (scopeTypeFilter !== 'ALL') {
        if (!p.allowedScopes.includes(scopeTypeFilter as ScopeType)) return false;
      }

      if (serviceFilter !== 'ALL') {
        if (p.serviceName !== serviceFilter) return false;
      }

      if (customFilter === 'YES') {
        const isEligible =
          p.isCustomAssignable &&
          !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code);
        if (!isEligible) return false;
      } else if (customFilter === 'NO') {
        const isEligible =
          p.isCustomAssignable &&
          !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code);
        if (isEligible) return false;
      }

      return true;
    });
  }, [allPermissions, search, scopeTypeFilter, serviceFilter, customFilter]);

  const hasActiveFilters =
    search.trim() !== '' ||
    scopeTypeFilter !== 'ALL' ||
    serviceFilter !== 'ALL' ||
    customFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearch('');
    setScopeTypeFilter('ALL');
    setServiceFilter('ALL');
    setCustomFilter('ALL');
  };

  const handleReload = () => {
    authority.reload();
    catalog.reload();
  };

  const isBusy = authority.status === 'loading' || catalog.status === 'loading';

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Danh mục quyền hệ thống"
        description="Tra cứu danh mục quyền hạn, phân bổ phạm vi áp dụng và tính tương thích với vai trò tùy biến."
        actions={
          <Button variant="outline" onClick={handleReload} loading={isBusy} disabled={isBusy}>
            <span className="flex items-center gap-1.5">
              <Icon name="refresh" className="h-4 w-4" />
              <span>Tải lại</span>
            </span>
          </Button>
        }
      />

      {authority.status === 'error' ? (
        <ErrorBlock error={authority.error} onRetry={handleReload} />
      ) : authority.status === 'success' && !authority.verified ? (
        <Alert tone="danger">IAM không xác nhận quyền quản trị tại phạm vi này.</Alert>
      ) : authority.status === 'success' && !authority.allows('iam.permissions.read') ? (
        <Alert tone="danger">Bạn không có quyền đọc danh mục quyền tại phạm vi này.</Alert>
      ) : catalog.status === 'error' && !catalog.data ? (
        <ErrorBlock error={catalog.error} onRetry={catalog.reload} />
      ) : isBusy && !catalog.data ? (
        <LoadingBlock label="Đang tải danh mục quyền…" />
      ) : (
        <>
          {/* Bộ lọc & Tìm kiếm */}
          <Panel title="Bộ lọc tra cứu">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <TextField
                  label="Tìm kiếm quyền"
                  placeholder="Nhập tên, mã code hoặc mô tả…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div>
                <SelectField
                  label="Loại phạm vi"
                  name="scopeTypeFilter"
                  value={scopeTypeFilter}
                  onChange={(e) => setScopeTypeFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'Tất cả phạm vi' },
                    { value: 'PLATFORM', label: 'PLATFORM (Nền tảng)' },
                    { value: 'TENANT', label: 'TENANT (Hiệp hội)' },
                    { value: 'COMPANY', label: 'COMPANY (Doanh nghiệp)' },
                    { value: 'UNIT', label: 'UNIT (Chi hội / Ban)' },
                  ]}
                />
              </div>

              <div>
                <SelectField
                  label="Dịch vụ (Service)"
                  name="serviceFilter"
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'Tất cả dịch vụ' },
                    ...uniqueServices.map((s) => ({ value: s, label: s })),
                  ]}
                />
              </div>

              <div>
                <SelectField
                  label="Ủy quyền CUSTOM"
                  name="customFilter"
                  value={customFilter}
                  onChange={(e) => setCustomFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'Tất cả quyền' },
                    { value: 'YES', label: 'Cho phép gán CUSTOM' },
                    { value: 'NO', label: 'Không cho gán CUSTOM' },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-caption text-fg-secondary">
              <span>
                Hiển thị <strong>{filteredPermissions.length}</strong> / {allPermissions.length}{' '}
                quyền
              </span>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="font-medium text-primary hover:underline"
                >
                  Đặt lại bộ lọc
                </button>
              ) : null}
            </div>
          </Panel>

          {/* Bảng danh sách quyền */}
          <Panel title="Danh sách quyền">
            {filteredPermissions.length === 0 ? (
              <EmptyBlock
                icon="shield"
                title="Không tìm thấy quyền phù hợp"
                description={
                  hasActiveFilters
                    ? 'Không có quyền nào khớp với từ khóa hoặc tiêu chí lọc hiện tại.'
                    : 'Chưa có quyền nào trong hệ thống.'
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" onClick={handleResetFilters}>
                      Đặt lại bộ lọc
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-body">
                  <thead>
                    <tr className="border-b border-border bg-subtle/50 text-caption font-semibold text-fg-muted uppercase tracking-wider">
                      <th className="py-3.5 px-4">Quyền & Mã hệ thống</th>
                      <th className="py-3.5 px-4">Dịch vụ</th>
                      <th className="py-3.5 px-4">Phạm vi áp dụng</th>
                      <th className="py-3.5 px-4 text-center">Cho CUSTOM</th>
                      <th className="py-3.5 px-4 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredPermissions.map((p) => {
                      const isEligibleCustom =
                        p.isCustomAssignable &&
                        !['iam.roles.manage', 'iam.role_permissions.manage'].includes(p.code);
                      return (
                        <tr key={p.code} className="hover:bg-subtle/40 transition-colors">
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-semibold text-fg">{p.name}</div>
                            <code className="mt-1 inline-block rounded bg-subtle px-1.5 py-0.5 font-mono text-caption text-primary">
                              {p.code}
                            </code>
                            {p.description ? (
                              <p className="mt-1 max-w-lg text-caption text-fg-secondary">
                                {p.description}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <span className="inline-flex rounded-pill bg-subtle px-2.5 py-0.5 text-caption font-medium text-fg">
                              {p.serviceName}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="flex flex-wrap gap-1">
                              {p.allowedScopes.map((sc) => (
                                <span
                                  key={sc}
                                  className="inline-flex items-center rounded border border-border/80 bg-surface px-2 py-0.5 text-[11px] font-mono font-medium text-fg-secondary"
                                >
                                  {sc}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-top text-center">
                            {isEligibleCustom ? (
                              <span className="inline-flex items-center gap-1 rounded-pill border border-success/30 bg-success/10 px-2.5 py-0.5 text-caption font-medium text-success">
                                <Icon name="check" className="h-3 w-3" />
                                <span>Có</span>
                              </span>
                            ) : (
                              <span className="inline-flex rounded-pill bg-subtle px-2.5 py-0.5 text-caption font-medium text-fg-muted">
                                Không
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top text-center">
                            <span className="inline-flex rounded-pill border border-success/30 bg-success/10 px-2.5 py-0.5 text-caption font-medium text-success">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

export function PermissionTable({ permissions }: { permissions: Permission[] }) {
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
