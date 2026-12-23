import { loadAllPages } from '@/shared/loadAllPages';
import { TableRow } from '@/shared/ui/TableRow';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { normalizeError } from '@/core/errors';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  EmptyBlock,
  Icon,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  type StatusTone,
} from '@/shared/ui';
import { ActionMenu, type ActionMenuItem } from '@/shared/ui/ActionMenu';
import { FilterTabs, LIST_TD, LIST_TH, ListPanel, ListToolbar } from '@/shared/ui/ListToolbar';
import type { Assignment } from '../api/governanceApi';
import { ConfirmOperation, Pagination, ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useScopedAuthority } from '../model/useScopedAuthority';
import { listRoles, staffApi, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { accountIssue } from '../model/roleLabels';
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

/** `/association/access/staff`: Association Staff accounts and their CUSTOM roles. */
export function StaffPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { accessContext } = useAuth();
  if (
    accessContext.status !== 'resolved' ||
    accessContext.role !== 'ASSOCIATION_ADMIN' ||
    accessContext.scopeType !== 'TENANT' ||
    !accessContext.scopeId
  )
    return <Alert>Chỉ quản trị hiệp hội được quản lý nhân sự của hiệp hội mình.</Alert>;
  return (
    <Staff
      key={accessContext.scopeId}
      embedded={embedded}
      scope={{ type: 'TENANT', id: accessContext.scopeId }}
    />
  );
}

function Staff({ scope, embedded }: { scope: Scope; embedded: boolean }) {
  const authority = useScopedAuthority(scope, 'ASSOCIATION_ADMIN');
  const canRead = authority.allows('iam.role_assignments.read');
  const canManage = authority.allows('iam.role_assignments.manage');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<string>();
  const [reinstating, setReinstating] = useState<ReinstateTarget>();
  const [revoking, setRevoking] = useState<Assignment | null>(null);
  const [changing, setChanging] = useState<Assignment>();
  const [editingEmail, setEditingEmail] = useState<Assignment>();
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string }>();
  const roles = useManagedResource((signal) =>
    loadAllPages((page) => listRoles(scope, page, 100, signal)),
  );
  // One row per person (their newest role here), current Staff first; revoked Staff stay listed.
  const staff = useManagedResource(
    (signal) =>
      staffApi.list(scope, { ...(status ? { status } : {}), page, pageSize: size }, signal),
    `${status}:${page}:${size}`,
  );
  const customRoles = (roles.data ?? []).filter((role) => role.roleType === 'CUSTOM');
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
  const menuFor = (a: Assignment, custom: boolean): ActionMenuItem[] => {
    if (!canManage || !custom) return [];
    return a.status === 'ACTIVE'
      ? [
          // IAM changes the role or e-mail of a usable account only; a locked one can still lose its role.
          ...(accountIssue(a.accountStatus)
            ? []
            : [{ key: 'role', label: 'Đổi vai trò', onSelect: () => setChanging(a) }]),
          // IAM refuses a new temporary password or e-mail once the owner has set their own password.
          ...(a.awaitingFirstPassword && !accountIssue(a.accountStatus)
            ? [
                {
                  key: 'password',
                  label: 'Gửi lại mật khẩu tạm',
                  disabled: reissue.pending,
                  onSelect: () => sendPassword(a),
                },
                { key: 'email', label: 'Sửa email', onSelect: () => setEditingEmail(a) },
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
      {embedded ? null : (
        <PageHeader
          title="Nhân sự hiệp hội"
          description="Tạo tài khoản cho nhân sự với vai trò phù hợp. Hệ thống gửi mật khẩu tạm qua email và yêu cầu đổi mật khẩu ở lần đăng nhập đầu tiên."
        />
      )}
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
      {canManage && roles.data && customRoles.length === 0 ? (
        <Alert>
          Hiệp hội chưa có vai trò nhân sự nào.{' '}
          <Link to="/association/access/staff?tab=roles" className="text-primary underline">
            Tạo vai trò
          </Link>{' '}
          trước khi thêm nhân sự.
        </Alert>
      ) : null}
      {!canRead ? (
        authority.status === 'success' ? (
          <Alert>Tài khoản chưa được cấp quyền xem nhân sự của hiệp hội.</Alert>
        ) : null
      ) : (
        <ListPanel label="Nhân sự">
          <FilterTabs
            label="Trạng thái"
            options={STATUS_FILTERS}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <ListToolbar>
            <p className="text-[13px] text-fg-secondary">
              Mật khẩu tạm được gửi qua email; nhân sự đổi mật khẩu ở lần đăng nhập đầu.
            </p>
            {canManage ? (
              <div className="ml-auto">
                <Button variant="primary" disabled={!roles.data} onClick={() => setAdding(true)}>
                  <Icon name="plus" className="h-4 w-4" />
                  Thêm nhân sự
                </Button>
              </div>
            ) : null}
          </ListToolbar>
          <ResourceStatus {...staff} showReload={false} errorMessage={governanceError} />
          {!staff.data ? (
            staff.error ? null : (
              <LoadingBlock />
            )
          ) : staff.data.items.length === 0 ? (
            <EmptyBlock icon="members" title="Chưa có nhân sự nào" />
          ) : (
            <div className="list-scroll min-h-0 flex-1 overflow-auto [scrollbar-width:thin]">
              <table className="w-full border-collapse">
                <caption className="sr-only">Nhân sự hiệp hội</caption>
                <thead>
                  <tr>
                    <th className={LIST_TH}>Nhân sự</th>
                    <th className={LIST_TH}>Vai trò</th>
                    <th className={LIST_TH}>Trạng thái</th>
                    <th className={LIST_TH}>Thời gian</th>
                    <th className={`${LIST_TH} text-right`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.data.items.map((a) => {
                    const custom = customRoles.some((role) => role.roleId === a.roleId);
                    const state = STATUS[a.status] ?? {
                      label: a.status,
                      tone: 'neutral' as StatusTone,
                    };
                    const active = a.status === 'ACTIVE';
                    const issue = active ? accountIssue(a.accountStatus) : undefined;
                    const menu = menuFor(a, custom);
                    return (
                      <TableRow
                        key={a.assignmentId}
                        onOpen={() => setViewing(a.accountId)}
                        className={active ? undefined : 'bg-subtle/40'}
                      >
                        <td className={LIST_TD}>
                          <button
                            type="button"
                            className="text-left font-semibold text-fg hover:text-primary"
                            onClick={() => setViewing(a.accountId)}
                          >
                            {a.accountName || 'Nhân sự chưa có tên'}
                          </button>
                        </td>
                        <td className={LIST_TD}>
                          {custom ? a.roleName || 'Vai trò nhân sự' : 'Quản trị hiệp hội'}
                        </td>
                        <td className={LIST_TD}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              label={issue ?? state.label}
                              tone={issue ? 'warning' : state.tone}
                            />
                            {active && !issue && a.awaitingFirstPassword ? (
                              <span title="Nhân sự chưa đổi mật khẩu tạm.">
                                <StatusBadge label="Chưa kích hoạt" tone="warning" />
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className={`${LIST_TD} text-fg-secondary tabular-nums`}>
                          {active
                            ? a.effectiveFrom
                              ? `Từ ${formatDateTime(a.effectiveFrom) ?? ''}`
                              : '—'
                            : a.revokedAt
                              ? `Thu hồi ${formatDateTime(a.revokedAt) ?? ''}`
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
            <div className="border-t border-border px-4 py-2">
              <Pagination
                page={page}
                size={size}
                total={staff.data.total}
                onPage={setPage}
                onSize={(n) => {
                  setSize(n);
                  setPage(1);
                }}
              />
            </div>
          ) : null}
        </ListPanel>
      )}
      <ConfirmOperation
        open={revoking !== null}
        onOpenChange={(open) => {
          if (!open) setRevoking(null);
        }}
        title="Thu hồi quyền"
        description={`${revoking?.accountName ?? 'Nhân sự'} sẽ mất quyền truy cập hiệp hội ngay lập tức.`}
        reason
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
      <StaffDetailDialog
        accountId={viewing}
        scope={scope}
        onClose={() => setViewing(undefined)}
        onReinstate={
          canManage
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
          roles={customRoles.filter((role) => role.status === 'ACTIVE')}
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
          roles={customRoles.filter((role) => role.status === 'ACTIVE')}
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
          roles={customRoles.filter((role) => role.status === 'ACTIVE')}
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
