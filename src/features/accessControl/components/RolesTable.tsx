import { useState } from 'react';
import { Link } from 'react-router';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  TEXT_LINK_CLASS,
  Pagination,
} from '@/shared/ui';
import { LIST_TD, LIST_TH, ListToolbar, RowIconButton } from '@/shared/ui/ListToolbar';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { TableRow } from '@/shared/ui/TableRow';
import { listRoles, roleApi, type Role, type Scope } from '../api/governanceApi';
import { roleHoldersPath } from '../model/accessPaths';
import { governanceError } from '../model/governanceErrors';
import { statusDescription, stopBlocked } from '../model/roleStatus';
import { CreateRoleDialog } from './CreateRoleDialog';
import { EditRoleDialog } from './EditRoleDialog';
import { RoleDetailDialog } from './RoleDetailDialog';
import { RoleStatusBadge } from './RoleStatusBadge';

export function RoleHelpTooltip() {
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
        Các vai trò hệ thống được cấu hình sẵn. Mở từng vai trò để đối chiếu danh sách quyền và phạm
        vi được phép sử dụng.
      </span>
    </span>
  );
}

/** Address of a platform role; association roles open as a popup. */
const rolePath = (role: Role) => `/admin/access/roles/${role.roleId}`;

export function RolesTable({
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
  const [notice, setNotice] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [viewingRole, setViewingRole] = useState<Role | null>(null);
  const [statusRole, setStatusRole] = useState<Role | null>(null);
  // Association roles open as a popup; platform roles keep their own page (long, searchable lists).
  const popup = scope.type === 'TENANT';
  const items = resource.data?.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {resource.error ? (
        <ErrorBlock
          error={resource.error}
          message={governanceError(resource.error)}
          onRetry={resource.reload}
        />
      ) : null}
      {!resource.data && !resource.error ? <LoadingBlock /> : null}
      {creating ? (
        <CreateRoleDialog
          scope={scope}
          onClose={() => setCreating(false)}
          onCreated={(role) => {
            setNotice(
              role.codes?.length
                ? `Đã tạo vai trò ${role.name}.`
                : `Đã tạo vai trò ${role.name}. Vai trò này chưa có quyền nào nên chưa gán được cho nhân sự.`,
            );
            resource.reload();
          }}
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
            if (open) return;
            setStatusRole(null);
            // A failed attempt was explained in the dialog; show the current list again.
            if (resource.mutationError) resource.reload();
          }}
          title={statusRole?.status === 'ACTIVE' ? 'Ngừng sử dụng vai trò' : 'Sử dụng lại vai trò'}
          variant={statusRole?.status === 'ACTIVE' ? 'danger' : 'outline'}
          description={
            <>
              {statusDescription(statusRole)}{' '}
              {statusRole && stopBlocked(statusRole) ? (
                <Link to={roleHoldersPath(statusRole.roleId)} className={TEXT_LINK_CLASS}>
                  Xem những nhân sự này
                </Link>
              ) : null}
            </>
          }
          error={resource.mutationError ? governanceError(resource.mutationError) : undefined}
          busy={resource.busy}
          disabled={!resource.writable || stopBlocked(statusRole)}
          onConfirm={async () => {
            const target = statusRole;
            if (!target) return false;
            const active = target.status !== 'ACTIVE';
            const outcome = await resource.mutate(
              (context) => roleApi.setActive(target.roleId, active, target.version, context),
              null,
            );
            if (outcome.status !== 'success') return false;
            setNotice(`Đã ${active ? 'sử dụng lại' : 'ngừng sử dụng'} vai trò ${target.name}.`);
            return true;
          }}
        />
      ) : null}
      {editingRole ? (
        <EditRoleDialog
          role={editingRole}
          onSaved={(name) => setNotice(`Đã lưu vai trò ${name}.`)}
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
                description={canCreate ? 'Tạo vai trò trước khi thêm nhân sự.' : undefined}
              />
            </div>
          ) : (
            <div className="list-scroll overflow-x-auto">
              <table className="stack-table w-full min-w-[640px] border-collapse text-left">
                <caption className="sr-only">Danh sách vai trò</caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${LIST_TH} w-[32%]`}>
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
                      {...(popup ? { onOpen: () => setViewingRole(r) } : { href: rolePath(r) })}
                    >
                      <td data-label="Vai trò" className={LIST_TD}>
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-primary"
                          >
                            <Icon name="shield" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 [overflow-wrap:anywhere]">
                            {popup ? (
                              <button
                                type="button"
                                onClick={() => setViewingRole(r)}
                                className="text-left font-semibold whitespace-normal! text-fg hover:text-primary transition-colors"
                              >
                                {r.name}
                              </button>
                            ) : (
                              <Link
                                to={rolePath(r)}
                                className="font-semibold whitespace-normal! text-fg hover:text-primary transition-colors"
                              >
                                {r.name}
                              </Link>
                            )}
                          </div>
                        </div>
                      </td>
                      <td data-label="Mô tả" className={`${LIST_TD} max-w-md text-fg-secondary`}>
                        <p className="line-clamp-2 text-[13px]">{r.description ?? '—'}</p>
                      </td>
                      <td
                        data-label="Nhân sự"
                        className={`${LIST_TD} tabular-nums text-fg-secondary`}
                      >
                        {popup && r.activeHolders ? (
                          <Link
                            to={roleHoldersPath(r.roleId)}
                            aria-label={`Xem ${r.activeHolders} nhân sự đang giữ ${r.name}`}
                            className={TEXT_LINK_CLASS}
                          >
                            {r.activeHolders}
                          </Link>
                        ) : (
                          (r.activeHolders ?? '—')
                        )}
                      </td>
                      <td data-label="Trạng thái" className={LIST_TD}>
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
                              to={rolePath(r)}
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

          <Pagination
            page={page}
            totalPages={Math.ceil(resource.data.total / size)}
            totalCount={resource.data.total}
            onPageChange={onPage}
            pageSize={size}
            onPageSizeChange={onSize}
          />
        </section>
      ) : null}
    </div>
  );
}
