import { useCallback, useState } from 'react';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock, StatusBadge } from '@/shared/ui';
import { FilterTabs } from '@/shared/ui/ListToolbar';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import {
  adminAccountsApi,
  type AccountHistoryEvent,
  type AccountStatusChange,
} from '../api/adminAccountsApi';

/** Administrator actions kept by IAM with their reason. */
const ADMIN_ACTIONS: Record<string, string> = {
  AccountLocked: 'Khóa tài khoản',
  AccountUnlocked: 'Mở khóa tài khoản',
  AccountSuspended: 'Tạm ngưng',
  AccountReactivated: 'Kích hoạt lại',
  AccountDeactivated: 'Vô hiệu hóa',
  AccountHandedOver: 'Bàn giao cho người khác',
  AccountSessionsForceRevoked: 'Thu hồi mọi phiên',
  MfaResetByAdministrator: 'Quản trị viên đặt lại xác thực hai lớp',
};

const STATUS: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  PENDING_VERIFICATION: 'Chờ xác minh email',
  SUSPENDED: 'Đã khóa',
  DEACTIVATED: 'Đã vô hiệu hóa',
};

/** Every audited event, for the "all activity" view. */
const EVENTS: Record<string, string> = {
  ...ADMIN_ACTIONS,
  AccountRegistered: 'Tạo tài khoản',
  AccountEmailVerified: 'Xác minh email',
  AccountTemporarilyLocked: 'Khóa tạm thời do đăng nhập sai',
  AccountLoggedIn: 'Đăng nhập',
  PasswordChanged: 'Đổi mật khẩu',
  PasswordResetRequested: 'Yêu cầu đặt lại mật khẩu',
  PasswordResetCompleted: 'Đặt lại mật khẩu',
  MfaEnabled: 'Bật xác thực hai lớp',
  MfaDisabled: 'Tắt xác thực hai lớp',
  MfaResetCompleted: 'Đặt lại xác thực hai lớp',
  MfaRecoveryCodeUsed: 'Dùng mã khôi phục MFA',
  MfaRecoveryCodesRegenerated: 'Tạo lại mã khôi phục MFA',
  AllSessionsRevoked: 'Đăng xuất mọi thiết bị',
  SessionRevoked: 'Kết thúc một phiên',
  DeviceRevoked: 'Gỡ một thiết bị',
  RefreshTokenReuseDetected: 'Phát hiện dùng lại phiên cũ',
  SystemRoleAssignmentGranted: 'Cấp vai trò hệ thống',
  SystemRoleAssignmentRevoked: 'Thu hồi vai trò hệ thống',
  RoleAssignmentGranted: 'Cấp vai trò',
  RoleAssignmentRevoked: 'Thu hồi vai trò',
};

const RESULT = {
  SUCCESS: null,
  FAILURE: { label: 'Thất bại', tone: 'danger' },
  DENIED: { label: 'Bị từ chối', tone: 'warning' },
} as const;

/** Suspensions, reactivations… with who did it, the status change and the reason given. */
function AdminActions({ accountId }: { accountId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => adminAccountsApi.statusHistory(accountId, signal),
    [accountId],
  );
  const history = useAsyncResource(loader);
  if (history.status === 'error' && !history.data)
    return <ErrorBlock error={history.error} onRetry={history.reload} />;
  if (!history.data) return <LoadingBlock rows={3} />;
  if (history.data.length === 0)
    return (
      <p className="px-5 py-6 text-sm text-fg-secondary">
        Chưa có thao tác khóa, mở khóa hoặc bàn giao nào.
      </p>
    );
  const status = (value: string | null) => (value ? (STATUS[value] ?? value) : null);
  const by = (change: AccountStatusChange) =>
    change.actorAccountId === accountId ? 'Chính tài khoản' : change.actorName || 'Quản trị viên';
  return (
    <ol aria-label="Thao tác quản trị trên tài khoản" className="divide-y divide-border">
      {history.data.map((change) => (
        <li key={change.eventId} className="flex flex-col gap-1 px-5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold text-fg">
              {ADMIN_ACTIONS[change.action] ?? change.action}
            </p>
            <span className="shrink-0 text-xs text-fg-secondary tabular-nums">
              {formatDateTime(change.occurredAt)}
            </span>
          </div>
          <p className="text-xs text-fg-secondary">
            {by(change)}
            {change.previousStatus && change.status && change.previousStatus !== change.status
              ? ` · ${status(change.previousStatus)} → ${status(change.status)}`
              : ''}
          </p>
          <p className="rounded-[8px] bg-subtle px-2.5 py-1.5 text-[13px] whitespace-pre-line text-fg">
            <span className="text-fg-muted">Lý do: </span>
            {change.reason || <span className="text-fg-muted">không ghi</span>}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Everything the audit recorded about the account in the last year (no reasons are audited). */
function AllActivity({ accountId }: { accountId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => adminAccountsApi.history(accountId, signal),
    [accountId],
  );
  const history = useAsyncResource(loader);
  if (history.status === 'error' && !history.data)
    return <ErrorBlock error={history.error} onRetry={history.reload} />;
  if (!history.data) return <LoadingBlock rows={3} />;
  const events = [...history.data.items].sort(
    (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
  );
  if (events.length === 0)
    return (
      <p className="px-5 py-6 text-sm text-fg-secondary">Chưa có hoạt động nào được ghi nhận.</p>
    );
  const actor = (event: AccountHistoryEvent) =>
    event.actorType === 'SYSTEM'
      ? 'Hệ thống'
      : event.actorId === accountId
        ? 'Chính tài khoản'
        : event.actorId
          ? 'Quản trị viên'
          : 'Không rõ';
  return (
    <ol aria-label="Hoạt động của tài khoản" className="divide-y divide-border">
      {events.map((event) => {
        const result = RESULT[event.result];
        return (
          <li key={event.auditEventId} className="flex items-start gap-3 px-5 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fg">{EVENTS[event.action] ?? event.action}</p>
              <p className="text-xs text-fg-secondary tabular-nums">
                {formatDateTime(event.occurredAt)} · {actor(event)}
              </p>
            </div>
            {result ? <StatusBadge label={result.label} tone={result.tone} /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * History of one account. Administrator actions come from IAM with their reasons; the full activity
 * (sign-ins, password and MFA changes…) comes from the audit, which needs its own permission.
 */
export function AccountHistory({
  accountId,
  canReadAudit,
  refreshKey,
}: {
  accountId: string;
  canReadAudit: boolean;
  /** Changes after every action on the account, so the history reloads without a page refresh. */
  refreshKey: string;
}) {
  const [view, setView] = useState<'admin' | 'all'>('admin');
  return (
    <ScrollPanel
      title="Lịch sử tài khoản"
      description={
        view === 'admin'
          ? 'Khóa, mở khóa, bàn giao và các thao tác trước đây kèm lý do'
          : 'Mọi hoạt động trong 12 tháng gần nhất'
      }
      bodyClassName="p-0"
      pinned={
        canReadAudit ? (
          <div className="-m-2">
            <FilterTabs
              label="Loại lịch sử"
              value={view}
              options={[
                ['admin', 'Thao tác quản trị'],
                ['all', 'Tất cả hoạt động'],
              ]}
              onChange={(value) => setView(value as 'admin' | 'all')}
            />
          </div>
        ) : undefined
      }
    >
      {view === 'admin' || !canReadAudit ? (
        <AdminActions key={refreshKey} accountId={accountId} />
      ) : (
        <AllActivity key={refreshKey} accountId={accountId} />
      )}
    </ScrollPanel>
  );
}
