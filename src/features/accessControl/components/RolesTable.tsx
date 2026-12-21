import { TableRow } from '@/shared/ui/TableRow';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, EmptyBlock, Icon } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ConfirmOperation, Pagination, ResourceStatus } from '@/shared/ui/ManagementControls';
import { LIST_TD, LIST_TH, ListToolbar, RowIconButton } from '@/shared/ui/ListToolbar';

import { CreateRoleDialog } from './CreateRoleDialog';
import { listRoles, roleApi, type Role, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { RoleListEditor } from './RoleListEditor';
import { RoleDetailDialog } from './RoleDetailDialog';
import { RoleStatusBadge } from './RoleStatusBadge';
import { statusDescription, stopBlocked } from '../model/roleStatus';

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
  const [viewingRole, setViewingRole] = useState<Role | null>(null);
  const [statusRole, setStatusRole] = useState<Role | null>(null);
  // Association roles open as a popup; platform roles keep their own page (long, searchable lists).
  const popup = scope.type === 'TENANT';
  const items = resource.data?.items ?? [];

  return (
    <>
      <ResourceStatus
        {...resource}
        reload={onReload}
        showReload={scope.type !== 'TENANT' && Boolean(resource.error)}
        errorMessage={governanceError}
      />
      {canCreate ? (
        <CreateRoleDialog
          open={creating}
          scope={scope}
          onClose={() => setCreating(false)}
          onCreated={resource.reload}
        />
      ) : null}
      {viewingRole ? (
        <RoleDetailDialog
          role={viewingRole}
          canManage={canCreate}
          onClose={() => setViewingRole(null)}
          onEdit={(r) => {
            setViewingRole(null);
            setEditingRole(r);
          }}
          onToggleStatus={(r) => {
            setViewingRole(null);
            setStatusRole(r);
          }}
        />
      ) : null}
      {canCreate ? (
        <ConfirmOperation
          open={statusRole !== null}
          onOpenChange={(open) => {
            if (!open) setStatusRole(null);
          }}
          title={statusRole?.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
          variant={statusRole?.status === 'ACTIVE' ? 'danger' : 'outline'}
          description={statusDescription(statusRole)}
          busy={resource.busy}
          disabled={!resource.writable || stopBlocked(statusRole)}
          onConfirm={async () => {
            const target = statusRole;
            if (!target) return false;
            const active = target.status !== 'ACTIVE';
            const outcome = await resource.mutate(
              (context) => roleApi.setActive(target.roleId, active, target.version, context),
              active
                ? `Đã sử dụng lại vai trò ${target.name}.`
                : `Đã ngừng sử dụng vai trò ${target.name}.`,
            );
            return outcome.status === 'success';
          }}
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
        <section
          aria-label="Danh sách vai trò"
          className="list-panel min-w-0 overflow-hidden rounded-[14px] border border-border bg-surface"
        >
          <ListToolbar>
            <p className="text-[13px] text-fg-secondary">
              {canCreate
                ? 'Mỗi vai trò là một nhóm quyền; gán vai trò khi thêm nhân sự.'
                : 'Vai trò hệ thống do BizConnect thiết lập sẵn và không chỉnh sửa trực tiếp.'}
            </p>
            {canCreate ? (
              <div className="ml-auto">
                <Button
                  variant="primary"
                  disabled={!resource.writable}
                  onClick={() => setCreating(true)}
                >
                  <Icon name="plus" className="h-4 w-4" />
                  Tạo vai trò
                </Button>
              </div>
            ) : null}
          </ListToolbar>
          {!items.length ? (
            <div className="p-8">
              <EmptyBlock
                icon="shield"
                title="Chưa có vai trò nào"
                description="Không tìm thấy vai trò nào trong phạm vi quản trị đã chọn."
              />
            </div>
          ) : (
            <div className="list-scroll overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <caption className="sr-only">Danh sách vai trò</caption>
                <thead>
                  <tr>
                    <th scope="col" className={LIST_TH}>
                      Vai trò
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Mô tả
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Nhân sự
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Trạng thái
                    </th>
                    <th scope="col" className={LIST_TH}>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <TableRow
                      key={r.roleId}
                      {...(popup
                        ? { onOpen: () => setViewingRole(r) }
                        : { href: `${base}/roles/${r.roleId}` })}
                    >
                      <td className={LIST_TD}>
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-primary"
                          >
                            <Icon name="shield" className="h-4 w-4" />
                          </span>
                          <div>
                            {popup ? (
                              <button
                                type="button"
                                onClick={() => setViewingRole(r)}
                                className="text-left font-semibold text-fg hover:text-primary transition-colors"
                              >
                                {r.name}
                              </button>
                            ) : (
                              <Link
                                to={`${base}/roles/${r.roleId}`}
                                className="font-semibold text-fg hover:text-primary transition-colors"
                              >
                                {r.name}
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className={`${LIST_TD} max-w-md text-fg-secondary`}>
                        <p className="line-clamp-2 text-[13px]">{r.description ?? '—'}</p>
                      </td>
                      <td className={`${LIST_TD} tabular-nums text-fg-secondary`}>
                        {r.activeHolders ?? '—'}
                      </td>
                      <td className={LIST_TD}>
                        <RoleStatusBadge status={r.status} />
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          {r.roleType === 'CUSTOM' && canCreate ? (
                            <RowIconButton
                              icon="edit"
                              label={`Chỉnh sửa ${r.name}`}
                              onClick={() => setEditingRole(r)}
                            />
                          ) : null}
                          {popup ? (
                            <RowIconButton
                              icon="chevronRight"
                              label={`Xem chi tiết ${r.name}`}
                              onClick={() => setViewingRole(r)}
                            />
                          ) : (
                            <Link
                              to={`${base}/roles/${r.roleId}`}
                              aria-label={`Xem chi tiết ${r.name}`}
                              title="Xem chi tiết"
                              className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                            >
                              <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </TableRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-border px-4 py-3">
            <Pagination
              page={page}
              size={size}
              total={resource.data.total}
              onPage={onPage}
              onSize={onSize}
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
