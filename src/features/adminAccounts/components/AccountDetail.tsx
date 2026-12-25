import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';
import { Link } from 'react-router';

import { useAuth, useAuthSession } from '@/core/auth';
import { Alert, Icon } from '@/shared/ui';
import { ActionMenu, type ActionMenuItem } from '@/shared/ui/ActionMenu';
import { InfoGroup } from '@/shared/ui/InfoGroup';
import { FillPageArea, ScrollPanel } from '@/shared/ui/ScrollPanel';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { usePlatformAuthority, governanceError } from '@/features/accessControl';
import { EntityName } from '@/features/directory';
import { adminAccountsApi } from '../api/adminAccountsApi';
import { AccountHandover } from './AccountHandover';
import { AccountHistory } from './AccountHistory';
import {
  accountActions,
  accountActionLabels,
  type AccountAction,
} from '../model/accountAdministration';

import { AccountStatusBadge } from './AccountStatusBadge';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

const SOURCE_LABELS: Record<string, string> = {
  SELF_REGISTRATION: 'Tự đăng ký',
  INVITATION: 'Được mời',
  BOOTSTRAP: 'Hệ thống khởi tạo',
};

type Pending = AccountAction | 'handover' | 'mfa' | 'revoke';

export function AccountDetail({ id }: { id: string }) {
  useBodyClass('sa-account-detail-open');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const { account: actor } = useAuth();
  const session = useAuthSession();
  const authority = usePlatformAuthority();
  const resource = useManagedResource((signal) => adminAccountsApi.get(id, signal));

  if (!authority?.permissions.includes('iam.accounts.read'))
    return <Alert tone="danger">Không có quyền đọc tài khoản.</Alert>;

  const detail = resource.data;
  const a = detail?.account;
  const canManage = authority.permissions.includes('iam.accounts.manage');
  const statusActions = a && canManage ? accountActions(a, actor?.id ?? '') : [];
  const canHandover =
    !!a &&
    canManage &&
    actor?.id !== id &&
    !detail?.isStaff &&
    !detail?.effectiveSystemRoles.includes('SUPER_ADMIN');
  const canResetMfa = canHandover && a.mfaEnabled && a.status === 'ACTIVE' && a.emailVerified;
  const canRevoke =
    !!a && authority.permissions.includes('iam.sessions.force_revoke') && a.activeSessionCount > 0;
  const soleAdmin = detail?.soleAdministratorOfTenants?.length
    ? detail.soleAdministratorOfTenants
    : null;

  // Reactivation is the only constructive step; it stays visible. Everything else is in the menu.
  const menu: ActionMenuItem[] = [
    ...statusActions
      .filter((action) => action !== 'reactivate')
      .map((action) => ({
        key: action,
        label: accountActionLabels[action],
        tone: 'warning' as const,
        disabled: !resource.writable,
        onSelect: () => setPending(action),
      })),
    ...(canHandover
      ? [
          {
            key: 'handover',
            label: 'Bàn giao cho người khác',
            disabled: !resource.writable,
            onSelect: () => setPending('handover'),
          },
        ]
      : []),
    ...(canResetMfa
      ? [
          {
            key: 'mfa',
            label: 'Đặt lại xác thực hai lớp',
            tone: 'warning' as const,
            disabled: !resource.writable,
            onSelect: () => setPending('mfa'),
          },
        ]
      : []),
    ...(canRevoke
      ? [
          {
            key: 'revoke',
            label: 'Thu hồi mọi phiên đăng nhập',
            disabled: !resource.writable,
            onSelect: () => setPending('revoke'),
          },
        ]
      : []),
  ];
  const close = (open: boolean) => {
    if (!open) setPending(null);
  };

  return (
    <ManagementWorkspace
      className="sa-account-detail"
      category="Hồ sơ tài khoản"
      icon="user"
      header={
        <section
          aria-labelledby="account-detail-title"
          className="flex min-w-0 flex-wrap items-center gap-3"
        >
          <Link
            to="/admin/accounts"
            aria-label="Quay lại danh sách tài khoản"
            title="Danh sách tài khoản"
            className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-fg-secondary transition-colors hover:bg-subtle hover:text-fg"
          >
            <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
          </Link>
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-sm font-bold text-primary"
          >
            {(a?.displayName || a?.email || '?').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1
                id="account-detail-title"
                className="truncate text-lg leading-6 font-semibold text-fg"
              >
                {a?.displayName || 'Chi tiết tài khoản'}
              </h1>
              {a ? <AccountStatusBadge value={a.status} /> : null}
            </div>
            {a ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-secondary">
                <span className="truncate">{a.email}</span>
                <span className={a.emailVerified ? 'text-success' : 'text-warning'}>
                  {a.emailVerified ? '✓ đã xác minh' : 'chưa xác minh'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{SOURCE_LABELS[a.creationSource] ?? a.creationSource}</span>
                {detail?.effectiveSystemRoles.length ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs">
                      {detail.effectiveSystemRoles.join(', ')}
                    </span>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>
          {a ? (
            <div className="flex flex-wrap items-center gap-2">
              <ActionMenu items={menu} />
              {statusActions.includes('reactivate') ? (
                <ConfirmOperation
                  title={accountActionLabels.reactivate}
                  variant="primary"
                  reason
                  busy={resource.busy}
                  disabled={!resource.writable}
                  description={`Mở khóa tài khoản ${a.email}. ${a.emailVerified ? 'Người dùng cần đăng nhập lại.' : 'Người dùng vẫn phải xác minh email trước khi đăng nhập.'} Lý do được lưu cùng người thực hiện và thời điểm.`}
                  onConfirm={async (reason) =>
                    (
                      await resource.mutate((context) =>
                        adminAccountsApi.changeStatus(id, 'reactivate', reason, a.version, context),
                      )
                    ).status === 'success'
                  }
                />
              ) : null}
            </div>
          ) : null}
        </section>
      }
      feedback={
        <>
          {notice ? <Alert tone="info">{notice}</Alert> : null}
          <ResourceStatus
            {...resource}
            showReload={Boolean(resource.error)}
            errorMessage={governanceError}
          />
          {soleAdmin ? (
            <Alert tone="warning">
              Quản trị viên duy nhất của{' '}
              {soleAdmin.map((tenant, index) => (
                <span key={tenant} className="font-semibold">
                  {index > 0 ? ', ' : ''}
                  <EntityName kind="tenant" id={tenant} />
                </span>
              ))}
              . Khóa tài khoản sẽ để hiệp hội không còn người quản trị; nếu người cũ không tiếp tục
              được, hãy dùng “Bàn giao cho người khác”.
            </Alert>
          ) : null}
        </>
      }
    >
      {a && detail ? (
        <FillPageArea className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)]">
          <ScrollPanel title="Thông tin tài khoản">
            <div className="flex flex-col gap-5">
              {/* Name, email and status are in the heading; only the rest is listed here. */}
              <InfoGroup
                title="Hồ sơ"
                items={[
                  ['Điện thoại', a.phone],
                  [
                    'Mã tài khoản',
                    <span key="id" className="font-mono text-xs">
                      {a.accountId}
                    </span>,
                  ],
                  ['Tạo lúc', formatDateTime(a.createdAt)],
                  ['Cập nhật', formatDateTime(a.updatedAt)],
                ]}
              />
              <InfoGroup
                title="Bảo mật & đăng nhập"
                items={[
                  ['Xác thực hai lớp', a.mfaEnabled ? 'Đang bật' : 'Chưa bật'],
                  ['Phiên đang hoạt động', String(a.activeSessionCount)],
                  ['Đăng nhập gần nhất', formatDateTime(a.lastSuccessfulLoginAt)],
                  ['Khóa tạm thời tới', formatDateTime(detail.lockedUntil)],
                  ['Số lần đăng nhập lỗi', String(detail.failedLoginCount)],
                  ['Lỗi đăng nhập gần nhất', formatDateTime(detail.lastFailedLoginAt)],
                  ['Lỗi MFA gần nhất', formatDateTime(detail.lastMfaFailureAt)],
                ]}
              />
              <p className="text-xs text-fg-muted">
                Mỗi lần khóa, mở khóa hay bàn giao đều thu hồi phiên đăng nhập hiện tại; lý do của
                từng lần xem ở Lịch sử tài khoản.
              </p>
            </div>
          </ScrollPanel>
          <AccountHistory
            accountId={a.accountId}
            canReadAudit={authority.permissions.includes('INSIGHTS_AUDIT_READ')}
            refreshKey={`${a.version}:${a.status}:${a.activeSessionCount}:${a.updatedAt}`}
          />
        </FillPageArea>
      ) : null}

      {a
        ? statusActions
            .filter((action) => action !== 'reactivate')
            .map((action) => (
              <ConfirmOperation
                key={action}
                open={pending === action}
                onOpenChange={close}
                title={accountActionLabels[action]}
                variant="warning"
                reason
                busy={resource.busy}
                disabled={!resource.writable}
                description={`Thao tác áp dụng cho ${a.email}. Lý do được lưu cùng người thực hiện và thời điểm.${
                  soleAdmin ? ' Cảnh báo: đây là quản trị viên duy nhất của hiệp hội.' : ''
                }`}
                onConfirm={async (reason) =>
                  (
                    await resource.mutate((context) =>
                      adminAccountsApi.changeStatus(id, action, reason, a.version, context),
                    )
                  ).status === 'success'
                }
              />
            ))
        : null}
      {a && canHandover ? (
        <AccountHandover
          open={pending === 'handover'}
          onOpenChange={close}
          email={a.email}
          pendingVerification={a.status === 'PENDING_VERIFICATION'}
          busy={resource.busy}
          disabled={!resource.writable}
          onConfirm={async (input) => {
            const result = await resource.mutate(
              (context) => adminAccountsApi.handover(id, input, a.version, context),
              '',
            );
            if (result.status !== 'success') return false;
            const accepted =
              (result.value as { emailAccepted?: boolean } | undefined)?.emailAccepted === true;
            setNotice(
              accepted
                ? 'Đã bàn giao tài khoản. Người nhận cần xác minh email mới và đổi mật khẩu tạm trước khi sử dụng.'
                : 'Đã cập nhật người nhận, nhưng chưa gửi được mật khẩu tạm. Kiểm tra cấu hình email rồi thực hiện bàn giao lại. Tài khoản chưa được xác minh email.',
            );
            return true;
          }}
        />
      ) : null}
      {a && canResetMfa ? (
        <ConfirmOperation
          open={pending === 'mfa'}
          onOpenChange={close}
          title="Đặt lại xác thực hai lớp"
          variant="warning"
          reason
          busy={resource.busy}
          disabled={!resource.writable}
          description={`Chỉ dùng khi chủ tài khoản đã mất cả ứng dụng xác thực và mã khôi phục. Hãy gọi điện xác nhận đúng người trước. Mật khẩu cũ ngừng dùng được, mọi thiết bị bị đăng xuất, mật khẩu tạm được gửi tới ${a.email}.`}
          onConfirm={async (reason) => {
            const result = await resource.mutate(
              (context) => adminAccountsApi.resetMfa(id, reason, a.version, context),
              '',
            );
            if (result.status !== 'success') return false;
            const accepted =
              (result.value as { emailAccepted?: boolean } | undefined)?.emailAccepted === true;
            setNotice(
              accepted
                ? `Đã đặt lại xác thực hai lớp và gửi mật khẩu tạm tới ${a.email}.`
                : `Đã đặt lại xác thực hai lớp nhưng chưa gửi được email. Chủ tài khoản hãy bấm “Quên mật khẩu” ở trang đăng nhập với email ${a.email} để đặt mật khẩu mới.`,
            );
            return true;
          }}
        />
      ) : null}
      {a && canRevoke ? (
        <ConfirmOperation
          open={pending === 'revoke'}
          onOpenChange={close}
          title={`Thu hồi phiên của ${a.email}`}
          reason
          busy={resource.busy}
          disabled={!resource.writable}
          description="Tất cả phiên của tài khoản này sẽ kết thúc."
          onConfirm={async (reason) => {
            const result = await resource.mutate(
              (context) => adminAccountsApi.revokeSessions(id, reason, a.version, context),
              'Đã thu hồi phiên đăng nhập.',
            );
            if (result.status === 'success' && actor?.id === id) session.endAfterSecurityChange();
            return result.status === 'success';
          }}
        />
      ) : null}
    </ManagementWorkspace>
  );
}
