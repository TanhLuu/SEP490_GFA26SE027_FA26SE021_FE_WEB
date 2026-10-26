import { ManagementWorkspace, ManagementGuide } from '@/shared/ui/ManagementWorkspace';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useAuth } from '@/core/auth';
import { useScopedAuthority } from '@/features/accessControl/hooks/useScopedAuthority';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  Alert,
  Button,
  EmptyBlock,
  Icon,
  PageHeader,
  StatusBadge as Badge,
  type StatusTone,
} from '@/shared/ui';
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
import '../styles/adminRoleDetail.css';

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
    <ManagementWorkspace
      category="Vai trò & quyền hệ thống"
      icon="shield"
      header={
        <>
          <PageHeader
            title={area?.actor === 'SUPER_ADMIN' ? 'Vai trò hệ thống' : 'Vai trò nhân sự'}
            description={
              area?.actor === 'SUPER_ADMIN'
                ? 'Danh mục các vai trò cốt lõi toàn nền tảng do BizConnect quản lý, áp dụng cho phân quyền truy cập và chức năng quản trị.'
                : 'Mỗi vai trò là một nhóm quyền hạn nhất định. Bạn có thể định nghĩa và gán vai trò tương ứng khi phân công nhân sự hiệp hội.'
            }
          />
        </>
      }
      aside={
        <>
          <ManagementGuide title="Phạm vi vai trò">
            Các vai trò hệ thống được cấu hình sẵn. Mở từng vai trò để đối chiếu danh sách quyền và
            phạm vi được phép sử dụng.
          </ManagementGuide>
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
    <div className={scope.type === 'PLATFORM' ? 'sa-role-list space-y-6' : 'space-y-6'}>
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
  const items = resource.data?.items ?? [];

  return (
    <>
      <ResourceStatus {...resource} reload={onReload} errorMessage={governanceError} />
      {canCreate ? (
        <div className="flex justify-end">
          <Button disabled={!resource.writable} onClick={() => setCreating(true)}>
            Tạo vai trò
          </Button>
        </div>
      ) : (
        <Alert>
          Các vai trò hệ thống thuộc quyền sở hữu của nền tảng BizConnect, được thiết lập sẵn và
          không được chỉnh sửa trực tiếp.
        </Alert>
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
        <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Danh sách vai trò</h2>
            {scope.type === 'PLATFORM' ? (
              <span className="sa-list-count" aria-live="polite">
                Trang {page}: {items.length} vai trò · Tổng trong phạm vi nền tảng:{' '}
                {resource.data.total}
              </span>
            ) : (
              <span className="text-xs text-fg-muted font-medium">
                Tổng số: {resource.data.total}
              </span>
            )}
          </div>

          {!items.length ? (
            <div className="p-8">
              <EmptyBlock
                icon="shield"
                title="Chưa có vai trò nào"
                description="Không tìm thấy vai trò nào trong phạm vi quản trị đã chọn."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                {scope.type === 'PLATFORM' && (
                  <caption className="sr-only">
                    Danh sách vai trò hệ thống trong phạm vi nền tảng
                  </caption>
                )}
                <thead className="bg-subtle text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border">
                  <tr>
                    <th className="px-5 py-3.5">Tên vai trò</th>
                    <th className="px-4 py-3.5">Mô tả</th>
                    <th className="px-4 py-3.5">Trạng thái</th>
                    <th className="px-5 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((r) => (
                    <tr className="hover:bg-subtle/50 transition-colors" key={r.roleId}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                            <Icon name="shield" className="h-4 w-4" />
                          </div>
                          <div>
                            <Link
                              to={`${base}/roles/${r.roleId}`}
                              title={scope.type === 'PLATFORM' ? r.name : undefined}
                              className="font-semibold text-fg hover:text-primary transition-colors"
                            >
                              {r.name}
                            </Link>
                            <p className="font-mono text-xs text-fg-muted">{r.roleId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-fg-secondary max-w-md">
                        <p className="line-clamp-2 text-xs">{r.description ?? '—'}</p>
                      </td>
                      <td className="px-4 py-4">{roleStatus(r.status)}</td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`${base}/roles/${r.roleId}`}
                          title={
                            scope.type === 'PLATFORM'
                              ? `Xem quyền của vai trò ${r.name}`
                              : undefined
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                        >
                          <span>Chi tiết</span>
                          <Icon name="arrowRight" className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-border">
            <Pagination
              page={page}
              size={size}
              total={resource.data.total}
              onPage={onPage}
              onSize={onSize}
            />
          </div>
        </div>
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
  const roleHeader = (
    <PageHeader
      title={r?.name ?? 'Chi tiết vai trò'}
      description={
        r
          ? r.roleType === 'SYSTEM'
            ? 'Vai trò cấp hệ thống được cấu hình sẵn.'
            : 'Vai trò tùy chỉnh của hiệp hội.'
          : 'Đang tải thông tin...'
      }
      meta={r ? roleStatus(r.status) : undefined}
    />
  );

  return (
    <ManagementWorkspace
      category={area.actor === 'SUPER_ADMIN' ? '' : 'Chi tiết vai trò'}
      icon="shield"
      back={
        <>
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            <Link
              className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
              to={`${area.base}/roles`}
            >
              <Icon name="arrowLeft" className="h-4 w-4" />
              <span>Danh sách vai trò</span>
            </Link>
            {area.actor !== 'SUPER_ADMIN' ? (
              <>
                <span>/</span>
                <span className="text-fg font-medium truncate max-w-md">
                  {r?.name ?? 'Chi tiết vai trò'}
                </span>
              </>
            ) : null}
          </div>
        </>
      }
      header={
        area.actor === 'SUPER_ADMIN' ? (
          <div className="sa-role-detail-heading">{roleHeader}</div>
        ) : (
          roleHeader
        )
      }
      feedback={
        <>
          <ResourceStatus {...resource} errorMessage={governanceError} />
          {candidate && !belongsToArea ? (
            <Alert tone="danger">Vai trò không thuộc khu vực quản trị hiện tại.</Alert>
          ) : null}
        </>
      }
      aside={
        <>
          <ManagementGuide title="Đối chiếu quyền">
            Kiểm tra mô tả và danh sách quyền để hiểu phạm vi sử dụng của vai trò. Vai trò hệ thống
            được quản lý sẵn.
          </ManagementGuide>
        </>
      }
    >
      {r ? (
        <div className="space-y-6">
          <Panel title="Thông tin vai trò">
            <Facts
              values={{
                ...(area.actor === 'SUPER_ADMIN' ? { 'Mã vai trò': r.code } : {}),
                Loại: r.roleType === 'SYSTEM' ? 'Vai trò hệ thống' : 'Vai trò của hiệp hội',
                ...(r.ownerScopeId
                  ? { 'Hiệp hội': <EntityName kind="tenant" id={r.ownerScopeId} /> }
                  : {}),
                'Trạng thái': roleStatus(r.status),
                'Mô tả': r.description || 'Không có mô tả',
              }}
            />
          </Panel>
          <PermissionTable
            permissions={resource.data?.permissions ?? []}
            showMetadata={area.actor === 'SUPER_ADMIN'}
          />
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
function PermissionTable({
  permissions,
  showMetadata = false,
}: {
  permissions: Permission[];
  showMetadata?: boolean;
}) {
  return (
    <Panel title={`Quyền hiện có (${permissions.length})`}>
      {showMetadata ? (
        <p className="sa-role-permission-note">
          Danh sách quyền được cấp cho vai trò này. Quyền truy cập thực tế của tài khoản còn phụ
          thuộc phạm vi và trạng thái do IAM kiểm tra.
        </p>
      ) : null}
      {permissions.length ? (
        <ul className="sa-role-permissions grid gap-3 md:grid-cols-2">
          {permissions.map((p) => (
            <li key={p.code} className="rounded-md border border-border p-3">
              <p className="font-medium text-fg">{p.name}</p>
              {showMetadata ? <code className="sa-role-permission-code">{p.code}</code> : null}
              {p.description ? (
                <p className="text-caption text-fg-secondary">{p.description}</p>
              ) : null}
              {showMetadata && p.serviceName ? (
                <p className="sa-role-permission-service">Dịch vụ: {p.serviceName}</p>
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
