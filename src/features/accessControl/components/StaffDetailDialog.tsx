import { useCallback } from 'react';
import { normalizeError } from '@/core/errors';
import { getAccountStatusLabel, getAccountStatusTone } from '@/features/account';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DetailList,
  FormDialog,
  LoadingBlock,
  StatusBadge,
  Timeline,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { readIam, type Assignment, type Permission, type Scope } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';

interface StaffAccountDetail {
  accountId: string;
  displayName: string;
  email: string;
  phone: string | null;
  accountStatus: string;
  createdAt: string;
  createdByName: string | null;
  /** Still signing in with the emailed temporary password. */
  awaitingFirstPassword: boolean;
  lastSignInAt: string | null;
  /** Roles held in this association, oldest first. */
  assignments: Assignment[];
  /** What the current (or last) role allows. */
  permissions: Permission[];
}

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
    <FormDialog open={Boolean(accountId)} title="Chi tiết nhân sự" onClose={onClose}>
      {accountId ? (
        <StaffDetail
          key={accountId}
          accountId={accountId}
          scope={scope}
          onReinstate={onReinstate}
        />
      ) : null}
      <div className="mt-6 flex justify-end">
        <Button variant="ghost" onClick={onClose}>
          Đóng
        </Button>
      </div>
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
  const loader = useCallback(
    (signal: AbortSignal) =>
      readIam<StaffAccountDetail>(`staff-accounts/${accountId}`, signal, {
        targetScopeType: scope.type,
        targetScopeId: scope.id,
      }),
    [accountId, scope.type, scope.id],
  );
  const detail = useAsyncResource(loader);
  if (detail.status === 'error')
    return <Alert tone="danger">{governanceError(normalizeError(detail.error))}</Alert>;
  if (!detail.data) return <LoadingBlock />;
  const staff = detail.data;
  const newestFirst = [...staff.assignments].reverse();
  const current = newestFirst.find((a) => a.status === 'ACTIVE') ?? newestFirst[0];
  const withoutRole = current?.status !== 'ACTIVE';
  return (
    <div className="flex flex-col gap-6">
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-h3 font-semibold text-fg">{staff.displayName}</p>
          <p className="text-body text-fg-secondary">{current?.roleName ?? 'Chưa có vai trò'}</p>
        </div>
        <StatusBadge
          label={getAccountStatusLabel(staff.accountStatus)}
          tone={getAccountStatusTone(staff.accountStatus)}
        />
      </div>
      <DetailList
        items={[
          { label: 'Email', value: staff.email },
          { label: 'Số điện thoại', value: staff.phone },
          {
            label: 'Mật khẩu',
            value: staff.awaitingFirstPassword
              ? 'Đang dùng mật khẩu tạm, chưa đổi'
              : 'Đã đặt mật khẩu riêng',
          },
          {
            label: 'Đăng nhập gần nhất',
            value: staff.lastSignInAt ? formatDateTime(staff.lastSignInAt) : 'Chưa đăng nhập',
          },
          { label: 'Ngày tạo tài khoản', value: formatDateTime(staff.createdAt) },
          { label: 'Người tạo', value: staff.createdByName },
        ]}
      />
      <section className="flex flex-col gap-3">
        <h3 className="text-body font-semibold text-fg">
          Quyền của vai trò{staff.permissions.length ? ` (${staff.permissions.length})` : ''}
        </h3>
        {staff.permissions.length === 0 ? (
          <p className="text-body text-fg-secondary">Vai trò này chưa được cấp quyền nào.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {staff.permissions.map((p) => (
              <li
                key={p.code}
                title={p.description ?? undefined}
                className="rounded-pill border border-border bg-subtle/40 px-3 py-1 text-caption text-fg"
              >
                {p.name}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-body font-semibold text-fg">Lịch sử vai trò</h3>
        <Timeline
          label="Lịch sử vai trò"
          entries={newestFirst.map((a) => ({
            id: a.assignmentId,
            title: `${a.roleName ?? 'Vai trò'} · ${ASSIGNMENT_STATUS[a.status] ?? a.status}`,
            meta: [
              `Từ ${formatDateTime(a.effectiveFrom) ?? ''}`,
              a.revokedAt ? `thu hồi ${formatDateTime(a.revokedAt) ?? ''}` : null,
              a.revokedByAccountName ? `bởi ${a.revokedByAccountName}` : null,
            ]
              .filter(Boolean)
              .join(' · '),
            description: a.revokeReason ? `Lý do: ${a.revokeReason}` : undefined,
          }))}
        />
      </section>
    </div>
  );
}
