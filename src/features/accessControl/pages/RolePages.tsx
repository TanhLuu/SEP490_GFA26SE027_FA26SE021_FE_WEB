import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { EntityName } from '@/features/directory';
import { useAuth } from '@/core/auth';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, Icon, PageHeader } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { ScopeAuthorityStatus } from '../components/ScopeAuthorityStatus';

import { roleApi, type Permission, type Scope, type GovernanceRole } from '../api/governanceApi';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { SearchInput } from '@/shared/ui/ListToolbar';
import { governanceError } from '../model/governanceErrors';
import { RoleHelpTooltip, RolesTable } from '../components/RolesTable';
import { RoleEditor, PermissionTable } from '../components/RoleEditor';
import { RoleStatusBadge } from '../components/RoleStatusBadge';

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

export function RoleListPage({ embedded = false }: { embedded?: boolean } = {}) {
  const area = useRoleArea();
  if (embedded)
    return area ? (
      <RoleList key={`${area.scope.type}.${area.scope.id}`} {...area} />
    ) : (
      <Alert>Chưa xác nhận quyền quản trị vai trò.</Alert>
    );
  return (
    <ManagementWorkspace
      category="Vai trò & quyền hệ thống"
      icon="shield"
      header={
        <>
          <PageHeader
            title={area?.actor === 'SUPER_ADMIN' ? 'Vai trò hệ thống' : 'Vai trò nhân sự'}
            meta={<RoleHelpTooltip system={area?.actor === 'SUPER_ADMIN'} />}
            description={
              area?.actor === 'SUPER_ADMIN'
                ? 'Vai trò cốt lõi do BizConnect quản lý, dùng để phân quyền truy cập.'
                : 'Mỗi vai trò là một nhóm quyền hạn nhất định. Bạn có thể định nghĩa và gán vai trò tương ứng khi phân công nhân sự hiệp hội.'
            }
          />
        </>
      }
    >
      {area ? (
        <RoleList key={`${area.scope.type}.${area.scope.id}`} {...area} />
      ) : (
        <Alert>Chưa xác nhận quyền quản trị vai trò.</Alert>
      )}
    </ManagementWorkspace>
  );
}

function RoleList({ scope, actor, base }: { scope: Scope; actor: GovernanceRole; base: string }) {
  const authority = useScopedAuthority(scope, actor);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  return (
    <div className="flex flex-col gap-4">
      {!authority.allows('iam.roles.read') ? (
        <ScopeAuthorityStatus authority={authority} showReload={scope.type !== 'TENANT'} />
      ) : null}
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
      roleApi.get(id, signal),
      roleApi.permissions(id, signal),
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

  const permissions = resource.data?.permissions ?? [];
  const editable = !!r && r.roleType === 'CUSTOM' && r.ownerScopeType === 'TENANT';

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
            to={`${area.base}/roles`}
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
                <span>{r.roleType === 'SYSTEM' ? 'Vai trò hệ thống' : 'Vai trò của hiệp hội'}</span>
                {r.ownerScopeId ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <EntityName kind="tenant" id={r.ownerScopeId} />
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>{permissions.length} quyền</span>
                {!editable ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Do BizConnect quản lý, không sửa được</span>
                  </>
                ) : null}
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
            showReload={area.scope.type !== 'TENANT' && Boolean(resource.error)}
            errorMessage={governanceError}
          />
          {candidate && !belongsToArea ? (
            <Alert tone="danger">Vai trò không thuộc khu vực quản trị hiện tại.</Alert>
          ) : null}
        </>
      }
    >
      {r && !editable ? (
        <FillPageArea className="flex flex-col">
          <PermissionBrowser permissions={permissions} />
        </FillPageArea>
      ) : null}
      {r && editable ? (
        <div className="sa-role-record flex flex-col gap-4">
          <PermissionTable permissions={permissions} />
          <RoleEditor
            key={`${r.roleId}.${r.version}`}
            role={r}
            actor={area.actor}
            assigned={permissions}
            resource={resource}
          />
        </div>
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
