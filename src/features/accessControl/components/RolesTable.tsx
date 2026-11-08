import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, EmptyBlock, Icon } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Pagination, ResourceStatus } from '@/shared/ui/ManagementControls';

import { CreateRoleDialog } from './CreateRoleDialog';
import { listRoles, type Role, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { RoleListEditor } from './RoleListEditor';
import { RoleStatusBadge } from './RoleStatusBadge';

export function RoleHelpTooltip({ system }: { system: boolean }) {
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        aria-label="Hướng dẫn về vai trò"
        aria-describedby="role-help-tooltip"
      >
        <Icon name="help" className="h-5 w-5" />
      </button>
      <span
        id="role-help-tooltip"
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-surface p-4 text-left text-sm font-normal leading-relaxed text-fg-secondary opacity-0 shadow-overlay transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:left-1/2 sm:-translate-x-1/2"
      >
        {system
          ? 'Các vai trò hệ thống được cấu hình sẵn. Mở từng vai trò để đối chiếu danh sách quyền và phạm vi được phép sử dụng.'
          : 'Mở từng vai trò để đối chiếu danh sách quyền và phạm vi được phép sử dụng. Bạn có thể tạo vai trò nhân sự theo quyền quản trị được cấp.'}
      </span>
    </span>
  );
}

export function RolesTable({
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
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const items = resource.data?.items ?? [];

  return (
    <>
      <ResourceStatus
        {...resource}
        reload={onReload}
        showReload={scope.type !== 'TENANT'}
        errorMessage={governanceError}
      />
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
      {editingRole ? (
        <RoleListEditor
          role={editingRole}
          actor={scope.type === 'TENANT' ? 'ASSOCIATION_ADMIN' : 'SUPER_ADMIN'}
          onClose={() => {
            setEditingRole(null);
            resource.reload();
          }}
        />
      ) : null}
      {resource.data ? (
        <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Danh sách vai trò</h2>
            <span className="text-xs text-fg-muted font-medium">
              Tổng số: {resource.data.total}
            </span>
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
                      <td className="px-4 py-4">
                        <RoleStatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {r.roleType === 'CUSTOM' && canCreate ? (
                            <Button variant="secondary" onClick={() => setEditingRole(r)}>
                              Chỉnh sửa
                            </Button>
                          ) : null}
                          <Link
                            to={`${base}/roles/${r.roleId}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                          >
                            <span>Chi tiết</span>
                            <Icon name="arrowRight" className="h-3.5 w-3.5" />
                          </Link>
                        </div>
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
