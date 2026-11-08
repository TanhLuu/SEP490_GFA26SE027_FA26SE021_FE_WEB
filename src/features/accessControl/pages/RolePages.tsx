import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { EntityName } from '@/features/directory';
import { useAuth } from '@/core/auth';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Alert, Icon, PageHeader } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Facts, Panel, ResourceStatus } from '@/shared/ui/ManagementControls';
import { ScopeAuthorityStatus } from '../components/ScopeAuthorityStatus';

import { roleApi, type Scope, type GovernanceRole } from '../api/governanceApi';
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
                ? 'Danh mục các vai trò cốt lõi toàn nền tảng do BizConnect quản lý, áp dụng cho phân quyền truy cập và chức năng quản trị.'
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
    <div className="space-y-6">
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

  return (
    <ManagementWorkspace
      className="sa-role-detail-heading"
      category="Chi tiết vai trò"
      icon="shield"
      header={
        <>
          <PageHeader
            title={r?.name ?? 'Chi tiết vai trò'}
            meta={
              r ? (
                <div className="flex items-center gap-2">
                  <RoleStatusBadge status={r.status} />
                  <RoleDetailHelpTooltip />
                </div>
              ) : undefined
            }
          />
        </>
      }
      feedback={
        <>
          <ResourceStatus
            {...resource}
            showReload={area.scope.type !== 'TENANT'}
            errorMessage={governanceError}
          />
          {candidate && !belongsToArea ? (
            <Alert tone="danger">Vai trò không thuộc khu vực quản trị hiện tại.</Alert>
          ) : null}
        </>
      }
    >
      {r ? (
        <div className="sa-role-record space-y-6">
          <Panel title="Thông tin vai trò">
            <Facts
              values={{
                Loại: r.roleType === 'SYSTEM' ? 'Vai trò hệ thống' : 'Vai trò của hiệp hội',
                ...(r.ownerScopeId
                  ? { 'Hiệp hội': <EntityName kind="tenant" id={r.ownerScopeId} /> }
                  : {}),
                'Trạng thái': <RoleStatusBadge status={r.status} />,
                'Mô tả': r.description || 'Không có mô tả',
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
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
function RoleDetailHelpTooltip() {
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Hướng dẫn xem chi tiết vai trò"
        aria-describedby="role-detail-help-tooltip"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="role-detail-help-tooltip"
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-surface p-4 text-left text-sm font-normal leading-relaxed text-fg-secondary opacity-0 shadow-overlay transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:left-1/2 sm:-translate-x-1/2"
      >
        Kiểm tra mô tả và danh sách quyền để hiểu phạm vi sử dụng của vai trò. Vai trò hệ thống được
        quản lý sẵn.
      </span>
    </span>
  );
}
