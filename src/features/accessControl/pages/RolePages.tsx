import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Alert, Icon, PageHeader } from '@/shared/ui';
import { SearchInput } from '@/shared/ui/ListToolbar';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { roleApi, type GovernanceRole, type Permission, type Scope } from '../api/governanceApi';
import { RoleHelpTooltip, RolesTable } from '../components/RolesTable';
import { RoleStatusBadge } from '../components/RoleStatusBadge';
import { ScopeAuthorityStatus } from '../components/ScopeAuthorityStatus';
import { governanceError } from '../model/governanceErrors';
import { useScopedAuthority } from '../model/useScopedAuthority';

/** `/admin/access/roles`: the platform's own roles, read only. */
export function RoleListPage() {
  return (
    <ManagementWorkspace
      category="Vai trò & quyền hệ thống"
      icon="shield"
      header={
        <PageHeader
          title="Vai trò hệ thống"
          meta={<RoleHelpTooltip />}
          description="Vai trò cốt lõi do BizConnect quản lý, dùng để phân quyền truy cập."
        />
      }
    >
      <RoleList scope={{ type: 'PLATFORM', id: null }} actor="SUPER_ADMIN" />
    </ManagementWorkspace>
  );
}

/** Roles tab of `/association/access/staff`: the roles the association made for its Staff. */
export function AssociationRoles({ tenantId }: { tenantId: string }) {
  return <RoleList scope={{ type: 'TENANT', id: tenantId }} actor="ASSOCIATION_ADMIN" />;
}

function RoleList({ scope, actor }: { scope: Scope; actor: GovernanceRole }) {
  const authority = useScopedAuthority(scope, actor);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  if (!authority.allows('iam.roles.read')) return <ScopeAuthorityStatus authority={authority} />;
  return (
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
  );
}

/** `/admin/access/roles/:roleId`: one platform role and everything it allows. */
export function RoleDetailPage() {
  const { roleId = '' } = useParams();
  return <RoleDetail key={roleId} id={roleId} />;
}

function RoleDetail({ id }: { id: string }) {
  const resource = useManagedResource(async (signal) => {
    const [role, permissions] = await Promise.all([
      roleApi.get(id, signal),
      roleApi.permissions(id, signal),
    ]);
    return { role, permissions };
  });
  const candidate = resource.data?.role;
  // A role made by an association is managed there, not here.
  const r =
    candidate?.roleType === 'SYSTEM' && candidate.ownerScopeType === 'PLATFORM'
      ? candidate
      : undefined;
  const permissions = resource.data?.permissions ?? [];

  return (
    <ManagementWorkspace
      className="sa-role-detail-heading"
      category="Chi tiết vai trò"
      icon="shield"
      header={
        <section
          aria-labelledby="role-detail-title"
          className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border bg-surface px-4 py-3"
        >
          <Link
            to="/admin/access/roles"
            aria-label="Quay lại danh sách vai trò"
            title="Danh sách vai trò"
            className="inline-grid size-9 shrink-0 place-items-center rounded-[10px] text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            <Icon name="chevronLeft" className="h-5 w-5" />
          </Link>
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-primary"
          >
            <Icon name="shield" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1
                id="role-detail-title"
                className="truncate text-lg leading-6 font-semibold text-fg"
              >
                {r?.name ?? 'Chi tiết vai trò'}
              </h1>
              {r ? <RoleStatusBadge status={r.status} /> : null}
            </div>
            {r ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary">
                <span>Vai trò hệ thống</span>
                <span aria-hidden="true">·</span>
                <span>{permissions.length} quyền</span>
                <span aria-hidden="true">·</span>
                <span>Do BizConnect quản lý, không sửa được</span>
              </p>
            ) : null}
            {r ? (
              <p className="mt-0.5 line-clamp-2 text-[13px] text-fg">
                <span className="text-fg-muted">Mô tả: </span>
                {r.description || <span className="text-fg-muted">chưa có mô tả</span>}
              </p>
            ) : null}
          </div>
        </section>
      }
      feedback={
        <>
          <ResourceStatus
            {...resource}
            showReload={Boolean(resource.error)}
            errorMessage={governanceError}
          />
          {candidate && !r ? <Alert tone="danger">Đây không phải vai trò hệ thống.</Alert> : null}
        </>
      }
    >
      {r ? (
        <FillPageArea className="flex flex-col">
          <PermissionBrowser permissions={permissions} />
        </FillPageArea>
      ) : null}
    </ManagementWorkspace>
  );
}

/** Friendly names for the services that own permissions; unknown services keep their own name. */
const SERVICE_GROUPS: readonly [match: string, label: string][] = [
  ['iam', 'Tài khoản & phân quyền'],
  ['platform', 'Nền tảng & hiệp hội'],
  ['tenant', 'Nền tảng & hiệp hội'],
  ['membership', 'Doanh nghiệp & hội viên'],
  ['company', 'Doanh nghiệp & hội viên'],
  ['community', 'Tin tức, sự kiện & khảo sát'],
  ['b2b', 'Kết nối B2B'],
  ['networking', 'Kết nối B2B'],
  ['ai', 'Trợ lý AI'],
  ['notification', 'Thông báo'],
  ['billing', 'Thanh toán'],
  ['payment', 'Thanh toán'],
  ['insights', 'Phân tích & nhật ký'],
  ['audit', 'Phân tích & nhật ký'],
];
const serviceLabel = (name: string) =>
  SERVICE_GROUPS.find(([match]) => name.toLowerCase().includes(match))?.[1] ?? name;

/** Read-only permissions of a role, grouped by service, with a filter that stays in view. */
function PermissionBrowser({ permissions }: { permissions: readonly Permission[] }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLocaleLowerCase('vi-VN');
  const shown = term
    ? permissions.filter((p) =>
        `${p.name} ${p.description ?? ''} ${p.code}`.toLocaleLowerCase('vi-VN').includes(term),
      )
    : permissions;
  const groups = new Map<string, Permission[]>();
  for (const permission of shown) {
    const label = serviceLabel(permission.serviceName);
    groups.set(label, [...(groups.get(label) ?? []), permission]);
  }
  return (
    <ScrollPanel
      title={`Quyền của vai trò (${permissions.length})`}
      description="Rê chuột vào một quyền để xem mô tả."
      className="lg:h-full"
      pinned={
        <div className="px-2 py-1">
          <SearchInput
            label="Tìm quyền"
            placeholder="Tên, mô tả hoặc mã quyền"
            value={query}
            onChange={setQuery}
          />
        </div>
      }
    >
      {permissions.length === 0 ? (
        <p className="text-sm text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-fg-secondary">Không có quyền nào khớp “{query.trim()}”.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {[...groups].map(([label, items]) => (
            <section key={label} aria-label={label} className="flex flex-col gap-3">
              <h3 className="text-[12.5px] font-semibold! text-fg-secondary">
                {label} <span className="font-normal text-fg-muted">({items.length})</span>
              </h3>
              <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((p) => (
                  <li
                    key={p.code}
                    title={p.description ?? undefined}
                    className="flex min-w-0 items-center gap-2 text-sm text-fg"
                  >
                    <Icon name="check" className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">{p.name}</span>
                    {p.description ? <span className="sr-only">: {p.description}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </ScrollPanel>
  );
}
