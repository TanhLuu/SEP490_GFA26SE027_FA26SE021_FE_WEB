import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { loadAllPages } from '@/shared/loadAllPages';
import { useListState } from '@/shared/hooks/useListState';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { isGuid } from '@/shared/types/serverRecords';
import {
  Alert,
  Button,
  EmptyBlock,
  ErrorBlock,
  Icon,
  LoadingBlock,
  StatusBadge,
  TEXT_LINK_CLASS,
  type StatusTone,
  Pagination,
} from '@/shared/ui';
import { ActionMenu, type ActionMenuItem } from '@/shared/ui/ActionMenu';
import {
  ClearFiltersButton,
  FilterSelect,
  FilterTabs,
  LIST_SCROLL,
  LIST_TD,
  LIST_TH,
  ListPanel,
  ListToolbar,
  type FilterOption,
} from '@/shared/ui/ListToolbar';
import { ConfirmOperation } from '@/shared/ui/ManagementControls';
import { SearchBox } from '@/shared/ui/SearchBox';
import { TableRow } from '@/shared/ui/TableRow';
import { formatDate } from '@/shared/utils/formatDateTime';
import { listRoles, staffApi, type Assignment, type Scope } from '../api/governanceApi';
import { ROLES_PATH } from '../model/accessPaths';
import { governanceError } from '../model/governanceErrors';
import { accountIssue } from '../model/roleLabels';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { ScopeAuthorityStatus } from '../components/ScopeAuthorityStatus';
import { StaffDetailDialog, type ReinstateTarget } from '../components/StaffDetailDialog';
import {
  ReinstateDialog,
  AddStaffDialog,
  ChangeRoleDialog,
  EditEmailDialog,
} from '../components/StaffDialogs';

const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  REVOKED: { label: 'Đã thu hồi', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'warning' },
};
const STATUS_FILTERS = [
  ['', 'Tất cả'],
  ['ACTIVE', 'Đang hoạt động'],
  ['REVOKED', 'Đã thu hồi'],
] as const;
const STATUSES = ['ACTIVE', 'REVOKED'];

/** `/association/access/staff`: the accounts of the association and the role each one holds. */
export function StaffPage() {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý nhân sự của hiệp hội mình.</Alert>;
  return (
    <Staff key={accessContext.scopeId} scope={{ type: 'TENANT', id: accessContext.scopeId }} />
  );
}

function Staff({ scope }: { scope: Scope }) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const canRead = authority.allows('iam.role_assignments.read');
  const canManage = authority.allows('iam.role_assignments.manage');
  const { status, search, page, pageSize, ...list } = useListState(STATUSES);
  const requestedRole = list.filter('role');
  const roleId = isGuid(requestedRole) ? requestedRole : '';
  const filtered = Boolean(status || search || roleId);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<string>();
  const [reinstating, setReinstating] = useState<ReinstateTarget>();
  const [revoking, setRevoking] = useState<Assignment | null>(null);
  const [resettingMfa, setResettingMfa] = useState<Assignment | null>(null);
  const [changing, setChanging] = useState<Assignment>();
  const [editingEmail, setEditingEmail] = useState<Assignment>();
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string }>();
  const roles = useManagedResource((signal) =>
    loadAllPages((page) => listRoles(scope, page, 100, signal)),
  );
  // One row per person (their newest role here), current Staff first; revoked Staff stay listed.
  const staff = useManagedResource(
    (signal) =>
      staffApi.list(
        scope,
        {
          status: status || undefined,
          roleId: roleId || undefined,
          search: search || undefined,
          page,
          pageSize,
        },
        signal,
      ),
    [status, roleId, search, page, pageSize].join(':'),
  );
  const customRoles = (roles.data ?? []).filter((role) => role.roleType === 'CUSTOM');
  const activeRoles = customRoles.filter((role) => role.status === 'ACTIVE');
  const roleFilter: FilterOption[] = [
    ['', 'Tất cả'],
    ...customRoles.map((role): FilterOption => [
      role.roleId,
      role.status === 'ACTIVE' ? role.name : `${role.name} (ngừng sử dụng)`,
    ]),
  ];
  if (roleId && !customRoles.some((role) => role.roleId === roleId))
    roleFilter.push([roleId, 'Vai trò đã chọn']);
  // A failed action explains itself inside its dialog; closing the dialog shows the current data again.
  const failure = staff.mutationError ? governanceError(staff.mutationError) : undefined;
  const afterConfirm = () => {
    if (staff.mutationError) staff.reload();
  };
  const reissue = useSubmitAction((signal, accountId: string) =>
    staffApi.reissueTemporaryPassword(accountId, scope, { signal }),
  );

  const sendPassword = (a: Assignment) =>
    void reissue.run(a.accountId).then((outcome) =>
      setNotice(
        outcome.status === 'success'
          ? outcome.value.emailSent
            ? {
                tone: 'success',
                text: `Đã gửi mật khẩu tạm mới cho ${a.accountName ?? 'nhân sự'}.`,
              }
            : {
                tone: 'warning',
                text: 'Đã tạo mật khẩu tạm mới nhưng chưa gửi được email. Thử lại sau.',
              }
          : outcome.status === 'error'
            ? { tone: 'warning', text: governanceError(normalizeError(outcome.error)) }
            : undefined,
      ),
    );
  const menuFor = (a: Assignment): ActionMenuItem[] => {
    // The association administrator is managed by the platform.
    if (!canManage || a.roleType !== 'CUSTOM') return [];
    return a.status === 'ACTIVE'
      ? [
          // IAM changes the role or e-mail of a usable account only; a locked one can still lose its role.
          ...(accountIssue(a.accountStatus)
            ? []
            : [
                {
                  key: 'role',
                  label: 'Đổi vai trò',
                  disabled: !roles.data,
                  onSelect: () => setChanging(a),
                },
              ]),
          // After MFA recovery the password can be reissued only to the existing mailbox.
          ...(a.awaitingFirstPassword && !accountIssue(a.accountStatus)
            ? [
                {
                  key: 'password',
                  label: 'Gửi lại mật khẩu tạm',
                  disabled: reissue.pending,
                  onSelect: () => sendPassword(a),
                },
                ...(a.canUpdateStaffEmail
                  ? [{ key: 'email', label: 'Sửa email', onSelect: () => setEditingEmail(a) }]
                  : []),
              ]
            : []),
          // Staff who never signed in have no second factor yet.
          ...(!a.awaitingFirstPassword && !accountIssue(a.accountStatus)
            ? [
                {
                  key: 'mfa',
                  label: 'Đặt lại xác thực hai lớp',
                  disabled: !staff.writable,
                  onSelect: () => setResettingMfa(a),
                },
              ]
            : []),
          {
            key: 'revoke',
            label: 'Thu hồi quyền',
            tone: 'danger',
            disabled: !staff.writable,
            onSelect: () => setRevoking(a),
          },
        ]
      : [
          {
            key: 'reinstate',
            label: 'Cấp lại quyền',
            disabled: !roles.data,
            onSelect: () =>
              setReinstating({
                accountId: a.accountId,
                name: a.accountName ?? 'nhân sự',
                roleId: a.roleId,
              }),
          },
        ];
  };

  return (
    <div className="flex w-full flex-col gap-4">
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {canManage && roles.error ? (
        <Alert
          tone="warning"
          action={
            <Button variant="outline" onClick={roles.reload}>
              Thử lại
            </Button>
          }
        >
          Chưa tải được danh sách vai trò nên chưa thêm nhân sự hoặc đổi vai trò được.
        </Alert>
      ) : null}
      {canManage && roles.data && activeRoles.length === 0 ? (
        <Alert>
          {customRoles.length === 0
            ? 'Hiệp hội chưa có vai trò nhân sự nào.'
            : 'Mọi vai trò nhân sự đang ngừng sử dụng.'}{' '}
          Hãy{' '}
          <Link to={ROLES_PATH} className={TEXT_LINK_CLASS}>
            {customRoles.length === 0 ? 'tạo vai trò' : 'sử dụng lại hoặc tạo vai trò mới'}
          </Link>{' '}
          trước khi thêm nhân sự.
        </Alert>
      ) : null}
      {!canRead ? (
        <ScopeAuthorityStatus authority={authority} />
      ) : (
        <ListPanel label="Nhân sự">
          <FilterTabs
            label="Trạng thái"
            options={STATUS_FILTERS}
            value={status}
            onChange={list.setStatus}
          />
          <ListToolbar>
            <SearchBox
              label="Tìm nhân sự"
              placeholder="Tên hoặc email"
              value={search}
              onSearch={list.setSearch}
            />
            <FilterSelect
              label="Vai trò"
              value={roleId}
              options={roleFilter}
              onChange={(value) => list.setFilter('role', value)}
            />
            {filtered ? <ClearFiltersButton onClick={() => list.clear('role')} /> : null}
            {canManage ? (
              <div className="ml-auto">
                <Button
                  variant="primary"
                  disabled={activeRoles.length === 0}
                  onClick={() => setAdding(true)}
                >
                  <Icon name="plus" className="h-4 w-4" />
                  Thêm nhân sự
                </Button>
              </div>
            ) : null}
          </ListToolbar>
          {staff.error ? (
            <ErrorBlock
              error={staff.error}
              message={governanceError(staff.error)}
              onRetry={staff.reload}
            />
          ) : null}
          {!staff.data ? (
            staff.error ? null : (
              <LoadingBlock />
            )
          ) : staff.data.items.length === 0 ? (
            <EmptyBlock
              icon="members"
              title={filtered || page > 1 ? 'Không có nhân sự nào phù hợp' : 'Chưa có nhân sự nào'}
            />
          ) : (
            <div
              aria-busy={staff.status === 'loading'}
              className={`${LIST_SCROLL} ${staff.status === 'loading' ? 'opacity-60' : ''}`}
            >
              <table className="stack-table w-full min-w-[880px] border-collapse">
                <caption className="sr-only">Nhân sự hiệp hội</caption>
                <thead>
                  <tr>
                    <th className={LIST_TH}>Nhân sự</th>
                    <th className={`${LIST_TH} w-1/4`}>Vai trò</th>
                    <th className={LIST_TH}>Trạng thái</th>
                    <th className={LIST_TH}>Thời gian</th>
                    <th className={LIST_TH}>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {staff.data.items.map((a) => {
                    const state = STATUS[a.status] ?? {
                      label: a.status,
                      tone: 'neutral' as StatusTone,
                    };
                    const active = a.status === 'ACTIVE';
                    const issue = active ? accountIssue(a.accountStatus) : undefined;
                    const menu = menuFor(a);
                    return (
                      <TableRow
                        key={a.assignmentId}
                        onOpen={() => setViewing(a.accountId)}
                        className={active ? undefined : 'bg-subtle/40'}
                      >
                        <td data-label="Nhân sự" className={LIST_TD}>
                          <div className="min-w-52 [overflow-wrap:anywhere]">
                            <button
                              type="button"
                              className="min-h-0! text-left font-semibold whitespace-normal! text-fg hover:text-primary"
                              onClick={() => setViewing(a.accountId)}
                            >
                              {a.accountName || 'Nhân sự chưa có tên'}
                            </button>
                            {a.accountEmail ? (
                              <p className="text-[13px] text-fg-secondary">{a.accountEmail}</p>
                            ) : null}
                          </div>
                        </td>
                        <td data-label="Vai trò" className={`${LIST_TD} [overflow-wrap:anywhere]`}>
                          {a.roleName || 'Vai trò nhân sự'}
                        </td>
                        <td data-label="Trạng thái" className={LIST_TD}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              label={issue ?? state.label}
                              tone={issue ? 'warning' : state.tone}
                            />
                            {active && !issue && a.awaitingFirstPassword ? (
                              <span title="Nhân sự chưa đổi mật khẩu tạm.">
                                <StatusBadge
                                  label={
                                    a.canUpdateStaffEmail ? 'Chưa kích hoạt' : 'Chờ đổi mật khẩu'
                                  }
                                  tone="warning"
                                />
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td
                          data-label="Thời gian"
                          className={`${LIST_TD} whitespace-nowrap text-fg-secondary tabular-nums`}
                        >
                          {active
                            ? a.effectiveFrom
                              ? `Từ ${formatDate(a.effectiveFrom) ?? ''}`
                              : '—'
                            : a.revokedAt
                              ? `Thu hồi ${formatDate(a.revokedAt) ?? ''}`
                              : '—'}
                        </td>
                        <td className={LIST_TD}>
                          <div className="flex items-center justify-end gap-1">
                            {menu.length ? (
                              <ActionMenu
                                compact
                                label={`Thao tác với ${a.accountName ?? 'nhân sự'}`}
                                items={menu}
                              />
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setViewing(a.accountId)}
                              aria-label={`Xem ${a.accountName ?? 'nhân sự'}`}
                              title="Chi tiết"
                              className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                            >
                              <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                            </button>
                          </div>
                        </td>
                      </TableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {staff.data ? (
            <Pagination
              page={page}
              totalPages={Math.ceil(staff.data.total / pageSize)}
              totalCount={staff.data.total}
              onPageChange={list.setPage}
              pageSize={pageSize}
              onPageSizeChange={list.setPageSize}
            />
          ) : null}
        </ListPanel>
      )}
      <ConfirmOperation
        open={revoking !== null}
        onOpenChange={(open) => {
          if (open) return;
          setRevoking(null);
          afterConfirm();
        }}
        title="Thu hồi quyền"
        description={`${revoking?.accountName ?? 'Nhân sự'} sẽ mất quyền truy cập hiệp hội ngay lập tức.`}
        reason
        error={failure}
        disabled={!staff.writable}
        busy={staff.busy}
        onConfirm={async (reason) => {
          const target = revoking;
          if (!target) return false;
          // The page notice below names the person, so skip the generic "saved" notice.
          const outcome = await staff.mutate(
            (context) =>
              staffApi.revokeAssignment(target.assignmentId, target.version, reason, context),
            null,
          );
          if (outcome.status !== 'success') return false;
          setNotice({
            tone: 'success',
            text: `Đã thu hồi quyền của ${target.accountName ?? 'nhân sự'}. Người này vẫn ở trong danh sách với trạng thái “Đã thu hồi” và có thể được cấp lại quyền.`,
          });
          return true;
        }}
      />
      <ConfirmOperation
        open={resettingMfa !== null}
        onOpenChange={(open) => {
          if (open) return;
          setResettingMfa(null);
          afterConfirm();
        }}
        title="Đặt lại xác thực hai lớp"
        variant="warning"
        description={`Chỉ dùng khi ${resettingMfa?.accountName ?? 'nhân sự'} đã mất cả ứng dụng xác thực và mã khôi phục. Hãy gọi điện xác minh danh tính người yêu cầu trước khi đặt lại. Mật khẩu cũ ngừng dùng được, mọi thiết bị bị đăng xuất, mật khẩu tạm được gửi tới email hiện tại của người này.`}
        reason
        error={failure}
        disabled={!staff.writable}
        busy={staff.busy}
        onConfirm={async (reason) => {
          const target = resettingMfa;
          if (!target) return false;
          const outcome = await staff.mutate(
            (context) => staffApi.resetMfa(target.accountId, reason, scope, context),
            null,
          );
          if (outcome.status !== 'success') return false;
          const name = target.accountName ?? 'nhân sự';
          setNotice(
            (outcome.value as { emailSent?: boolean } | undefined)?.emailSent
              ? {
                  tone: 'success',
                  text: `Đã đặt lại xác thực hai lớp cho ${name} và gửi mật khẩu tạm qua email.`,
                }
              : {
                  tone: 'warning',
                  text: `Đã đặt lại xác thực hai lớp cho ${name} nhưng chưa gửi được email. Dùng “Gửi lại mật khẩu tạm”.`,
                },
          );
          return true;
        }}
      />
      <StaffDetailDialog
        accountId={viewing}
        scope={scope}
        onClose={() => setViewing(undefined)}
        onReinstate={
          canManage && roles.data
            ? (target) => {
                setViewing(undefined);
                setReinstating(target);
              }
            : undefined
        }
      />
      {canManage ? (
        <ReinstateDialog
          target={reinstating}
          scope={scope}
          roles={activeRoles}
          onClose={() => setReinstating(undefined)}
          onDone={(name) => {
            setNotice({ tone: 'success', text: `Đã cấp lại quyền cho ${name}.` });
            staff.reload();
          }}
        />
      ) : null}
      {canManage ? (
        <ChangeRoleDialog
          target={changing}
          scope={scope}
          roles={activeRoles}
          onClose={() => setChanging(undefined)}
          onDone={(name, role) => {
            setNotice({ tone: 'success', text: `Đã đổi vai trò của ${name} sang ${role}.` });
            staff.reload();
          }}
        />
      ) : null}
      {canManage ? (
        <EditEmailDialog
          target={editingEmail}
          scope={scope}
          onClose={() => setEditingEmail(undefined)}
          onDone={(name, result) => {
            setNotice(
              result.emailSent
                ? {
                    tone: 'success',
                    text: `Đã sửa email của ${name} và gửi mật khẩu tạm mới tới email này.`,
                  }
                : {
                    tone: 'warning',
                    text: `Đã sửa email của ${name} nhưng chưa gửi được email. Dùng “Gửi lại mật khẩu tạm”.`,
                  },
            );
            staff.reload();
          }}
        />
      ) : null}
      {canManage ? (
        <AddStaffDialog
          open={adding}
          scope={scope}
          roles={activeRoles}
          onClose={() => setAdding(false)}
          onCreated={(result, name) => {
            setNotice(
              result.emailSent
                ? {
                    tone: 'success',
                    text: `Đã tạo tài khoản cho ${name} và gửi mật khẩu tạm qua email.`,
                  }
                : {
                    tone: 'warning',
                    text: `Đã tạo tài khoản cho ${name} nhưng chưa gửi được email. Dùng “Gửi lại mật khẩu tạm”.`,
                  },
            );
            staff.reload();
          }}
        />
      ) : null}
    </div>
  );
}
