import { useCallback, useState } from 'react';
import { normalizeError } from '@/core/errors';
import { getAccountStatusLabel, getAccountStatusTone } from '@/features/account';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, Button, FormDialog, LoadingBlock, StatusBadge, Timeline } from '@/shared/ui';
import { FilterTabs } from '@/shared/ui/ListToolbar';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { customDelegable, staffApi, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';
import { GroupedPermissionList } from './PermissionPicker';

const ASSIGNMENT_STATUS: Record<string, string> = {
  ACTIVE: 'Đang giữ vai trò',
  REVOKED: 'Đã thu hồi',
  EXPIRED: 'Hết hạn',
};

/** Read-only profile of one Staff member: account, sign-in state, role history and permissions. */
export function StaffDetailDialog({
  accountId,
  scope,
  onClose,
  onReinstate,
}: {
  accountId: string | undefined;
  scope: Scope;
  onClose: () => void;
  /** Offered when the person no longer holds a role here; omitted for viewers who cannot manage Staff. */
  onReinstate?: (staff: ReinstateTarget) => void;
}) {
  return (
    <FormDialog
      open={Boolean(accountId)}
      title="Chi tiết nhân sự"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
        </div>
      }
    >
      {accountId ? (
        <StaffDetail
          key={accountId}
          accountId={accountId}
          scope={scope}
          onReinstate={onReinstate}
        />
      ) : null}
    </FormDialog>
  );
}

export interface ReinstateTarget {
  accountId: string;
  name: string;
  /** The role held last, preselected when it can still be granted. */
  roleId?: string;
}

function StaffDetail({
  accountId,
  scope,
  onReinstate,
}: {
  accountId: string;
  scope: Scope;
  onReinstate?: (staff: ReinstateTarget) => void;
}) {
  const { type, id } = scope;
  const loader = useCallback(
    (signal: AbortSignal) => staffApi.get(accountId, { type, id }, signal),
    [accountId, type, id],
  );
  const detail = useAsyncResource(loader);
  const [tab, setTab] = useState('info');
  if (detail.status === 'error')
    return <Alert tone="danger">{governanceError(normalizeError(detail.error))}</Alert>;
  if (!detail.data) return <LoadingBlock />;
  const staff = detail.data;
  const newestFirst = [...staff.assignments].reverse();
  // A role change ends the old assignment at the instant the next one starts.
  const replaced = (a: (typeof newestFirst)[number]) =>
    a.revokedAt !== null && staff.assignments.some((n) => n.effectiveFrom === a.revokedAt);
  const current = newestFirst.find((a) => a.status === 'ACTIVE') ?? newestFirst[0];
  const withoutRole = current?.status !== 'ACTIVE';
  // The same list as the role itself shows: old roles can hold permissions that staff no longer get.
  const permissions =
    current?.roleType === 'CUSTOM'
      ? staff.permissions.filter((p) => customDelegable(p, 'TENANT'))
      : staff.permissions;
  const facts: [label: string, value: string][] = [
    ['Email', staff.email],
    ['Số điện thoại', staff.phone || '—'],
    [
      'Mật khẩu',
      staff.awaitingFirstPassword ? 'Đang dùng mật khẩu tạm, chưa đổi' : 'Đã đặt mật khẩu riêng',
    ],
    [
      'Đăng nhập gần nhất',
      staff.lastSignInAt ? (formatDateTime(staff.lastSignInAt) ?? '—') : 'Chưa đăng nhập',
    ],
    ['Ngày tạo tài khoản', formatDateTime(staff.createdAt) ?? '—'],
    ['Người tạo', staff.createdByName || '—'],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-subtle text-base font-bold text-primary"
        >
          {staff.displayName.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase() ?? '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold [overflow-wrap:anywhere] text-fg">
            {staff.displayName}
          </p>
          <p className="text-sm [overflow-wrap:anywhere] text-fg-secondary">
            {current?.roleName ?? 'Chưa có vai trò'}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <StatusBadge
            label={getAccountStatusLabel(staff.accountStatus)}
            tone={getAccountStatusTone(staff.accountStatus)}
          />
          {staff.awaitingFirstPassword && !withoutRole ? (
            <StatusBadge
              label={current?.canUpdateStaffEmail ? 'Chưa kích hoạt' : 'Chờ đổi mật khẩu'}
              tone="warning"
            />
          ) : null}
        </div>
      </div>

      {withoutRole ? (
        <Alert tone="warning">
          Người này đã bị thu hồi quyền nên không còn vào được khu vực hiệp hội.
          {onReinstate ? (
            <span className="mt-3 block">
              <Button
                variant="outline"
                onClick={() =>
                  onReinstate({ accountId, name: staff.displayName, roleId: current?.roleId })
                }
              >
                Cấp lại quyền
              </Button>
            </span>
          ) : null}
        </Alert>
      ) : null}

      {staff.accountStatus === 'SUSPENDED' ? (
        <Alert tone="warning">
          Quản trị nền tảng đang khóa tài khoản này nên người này chưa đăng nhập được. Chỉ quản trị
          nền tảng mở khóa được; hiệp hội vẫn có thể thu hồi quyền.
        </Alert>
      ) : null}

      <div className="-mx-3">
        <FilterTabs
          label="Thông tin nhân sự"
          value={tab}
          onChange={setTab}
          options={[
            ['info', 'Thông tin'],
            ['permissions', `Quyền (${permissions.length})`],
            ['history', `Lịch sử vai trò (${newestFirst.length})`],
          ]}
        />
      </div>

      {tab === 'info' ? (
        <dl className="grid gap-x-6 gap-y-3 rounded-lg border border-border px-4 py-3 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-fg-muted">{label}</dt>
              <dd className="text-sm font-medium [overflow-wrap:anywhere] text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {tab === 'permissions' ? (
        permissions.length === 0 ? (
          <p className="text-sm text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
        ) : (
          <GroupedPermissionList permissions={permissions} />
        )
      ) : null}

      {tab === 'history' ? (
        <Timeline
          label="Lịch sử vai trò"
          entries={newestFirst.map((a) => ({
            id: a.assignmentId,
            title: `${a.roleName ?? 'Vai trò'} · ${replaced(a) ? 'Đã đổi vai trò' : (ASSIGNMENT_STATUS[a.status] ?? a.status)}`,
            meta: [
              `Từ ${formatDateTime(a.effectiveFrom) ?? ''}`,
              a.revokedAt
                ? `${replaced(a) ? 'đến' : 'thu hồi'} ${formatDateTime(a.revokedAt) ?? ''}`
                : null,
              a.revokedByAccountName ? `bởi ${a.revokedByAccountName}` : null,
            ]
              .filter(Boolean)
              .join(' · '),
            description: a.revokeReason
              ? replaced(a)
                ? a.revokeReason
                : `Lý do: ${a.revokeReason}`
              : undefined,
          }))}
        />
      ) : null}
    </div>
  );
}
