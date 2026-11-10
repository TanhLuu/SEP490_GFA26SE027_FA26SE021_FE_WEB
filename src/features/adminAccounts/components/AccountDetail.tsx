import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useState } from 'react';

import { useAuth, useAuthSession } from '@/core/auth';
import { Alert, PageHeader } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Facts, Panel, ResourceStatus, ConfirmOperation } from '@/shared/ui/ManagementControls';
import { usePlatformAuthority, governanceError } from '@/features/accessControl';
import { EntityName } from '@/features/directory';
import { adminAccountsApi } from '../api/adminAccountsApi';
import { AccountHandover } from './AccountHandover';
import { accountActions, accountActionLabels } from '../model/accountAdministration';

import { AccountStatusBadge } from './AccountStatusBadge';
import { useBodyClass } from '@/shared/hooks/useBodyClass';

export function AccountDetail({ id }: { id: string }) {
  useBodyClass('sa-account-detail-open');
  const [handoverNotice, setHandoverNotice] = useState('');
  const { account: actor } = useAuth();
  const session = useAuthSession();
  const authority = usePlatformAuthority();
  const resource = useManagedResource((signal) => adminAccountsApi.get(id, signal));

  if (!authority?.permissions.includes('iam.accounts.read'))
    return <Alert tone="danger">Không có quyền đọc tài khoản.</Alert>;

  const a = resource.data?.account;

  return (
    <ManagementWorkspace
      className="sa-account-detail"
      category="Hồ sơ tài khoản"
      icon="user"
      header={
        <>
          <PageHeader
            title={a?.displayName || 'Chi tiết tài khoản'}
            meta={a ? <AccountStatusBadge value={a.status} /> : undefined}
          />
        </>
      }
      feedback={
        <>
          {handoverNotice ? <Alert tone="info">{handoverNotice}</Alert> : null}
          <ResourceStatus {...resource} errorMessage={governanceError} />
        </>
      }
    >
      {a ? (
        <div className="management-content">
          <div className="sa-summary-cards grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">Email</p>
              <p className="mt-1 text-sm font-semibold text-fg truncate">{a.email}</p>
              <span
                className={`text-xs ${a.emailVerified ? 'text-emerald-600' : 'text-amber-600'}`}
              >
                {a.emailVerified ? '✓ Đã xác minh' : 'Chưa xác minh'}
              </span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Bảo mật MFA
              </p>
              <p className="mt-1 text-sm font-semibold text-fg">
                {a.mfaEnabled ? 'Đang bật' : 'Chưa thiết lập'}
              </p>
              <span className="text-xs text-fg-muted">Xác thực hai yếu tố</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Phiên đăng nhập
              </p>
              <p className="mt-1 text-lg font-bold text-fg">{a.activeSessionCount}</p>
              <span className="text-xs text-fg-muted">Phiên đang hoạt động</span>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                Đăng nhập lỗi
              </p>
              <p className="mt-1 text-lg font-bold text-fg">
                {resource.data?.failedLoginCount ?? 0}
              </p>
              <span className="text-xs text-fg-muted">Lần thử không thành công</span>
            </div>
          </div>
          <div className="sa-account-record management-detail-columns">
            <Panel title="Thông tin chi tiết tài khoản">
              <Facts
                values={{
                  'Mã tài khoản': a.accountId,
                  Email: a.email,
                  'Điện thoại': a.phone || 'Chưa cung cấp',
                  'Trạng thái': a.status,
                  'Lý do trạng thái': a.statusReason || 'Không có',
                  'Người đổi trạng thái': a.statusChangedByName || 'Hệ thống',
                  'Đổi trạng thái lúc': a.statusReason ? a.statusChangedAt : null,
                  'Đã xác minh email': a.emailVerified ? 'Đã xác minh' : 'Chưa xác minh',
                  'Nguồn tạo': a.creationSource,
                  Version: a.version,
                  'Bảo mật MFA': a.mfaEnabled ? 'Đã bật' : 'Chưa bật',
                  'Phiên hoạt động': a.activeSessionCount,
                  'Tạo lúc': a.createdAt,
                  'Cập nhật': a.updatedAt,
                  'Đăng nhập thành công gần nhất': a.lastSuccessfulLoginAt,
                  'Vai trò SYSTEM hiệu lực': resource.data?.effectiveSystemRoles,
                  'Số lần đăng nhập lỗi': resource.data?.failedLoginCount,
                  'Khóa tạm thời tới': resource.data?.lockedUntil,
                  'Lần lỗi đăng nhập gần nhất': resource.data?.lastFailedLoginAt,
                  'Lần lỗi MFA gần nhất': resource.data?.lastMfaFailureAt,
                }}
              />
            </Panel>
            <div className="management-content">
              {resource.data?.soleAdministratorOfTenants?.length ? (
                <Alert tone="warning">
                  Đây là quản trị viên duy nhất của{' '}
                  {resource.data.soleAdministratorOfTenants.map((tenant, index) => (
                    <span key={tenant} className="font-semibold">
                      {index > 0 ? ', ' : ''}
                      <EntityName kind="tenant" id={tenant} />
                    </span>
                  ))}
                  . Nếu khóa hoặc vô hiệu hóa, hiệp hội sẽ không còn ai quản trị. Khi người quản trị
                  cũ không thể tiếp tục, hãy sử dụng tính năng “Bàn giao cho người khác”.
                </Alert>
              ) : null}
              <div className="sa-action-card rounded-xl border border-border bg-surface p-5 shadow-xs">
                <h3 className="text-base font-semibold text-fg mb-3">Thao tác tài khoản</h3>
                <p className="text-sm text-fg-secondary mb-4">
                  Mọi thay đổi trạng thái sẽ thu hồi phiên làm việc hiện tại của tài khoản đích để
                  đảm bảo bảo mật.
                </p>

                <div className="flex flex-wrap gap-3">
                  {authority.permissions.includes('iam.accounts.manage')
                    ? accountActions(a, actor?.id ?? '').map((action) => (
                        <ConfirmOperation
                          key={action}
                          title={accountActionLabels[action]}
                          variant={
                            action === 'suspend'
                              ? 'warning'
                              : action === 'deactivate'
                                ? 'danger'
                                : 'primary'
                          }
                          reason
                          busy={resource.busy}
                          disabled={!resource.writable}
                          description={`Thao tác áp dụng cho ${a.email}. Lý do được lưu cùng người thực hiện và thời điểm.${
                            action !== 'reactivate' &&
                            resource.data?.soleAdministratorOfTenants?.length
                              ? ' Cảnh báo: đây là quản trị viên duy nhất của hiệp hội.'
                              : ''
                          }`}
                          onConfirm={async (reason) =>
                            (
                              await resource.mutate((context) =>
                                adminAccountsApi.changeStatus(
                                  id,
                                  action,
                                  reason,
                                  a.version,
                                  context,
                                ),
                              )
                            ).status === 'success'
                          }
                        />
                      ))
                    : null}

                  {authority.permissions.includes('iam.accounts.manage') &&
                  actor?.id !== id &&
                  a.status !== 'DEACTIVATED' &&
                  !resource.data?.effectiveSystemRoles.includes('SUPER_ADMIN') ? (
                    <AccountHandover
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
                          (result.value as { emailAccepted?: boolean } | undefined)
                            ?.emailAccepted === true;
                        setHandoverNotice(
                          accepted
                            ? 'Đã bàn giao tài khoản. Người nhận cần xác minh email mới và đổi mật khẩu tạm trước khi sử dụng.'
                            : 'Đã cập nhật người nhận, nhưng chưa gửi được mật khẩu tạm. Kiểm tra cấu hình email rồi thực hiện bàn giao lại. Tài khoản chưa được xác minh email.',
                        );
                        return true;
                      }}
                    />
                  ) : null}

                  {authority.permissions.includes('iam.sessions.force_revoke') &&
                  a.activeSessionCount > 0 ? (
                    <ConfirmOperation
                      title={`Thu hồi phiên của ${a.email}`}
                      reason
                      busy={resource.busy}
                      disabled={!resource.writable}
                      description="Tất cả phiên của tài khoản này sẽ kết thúc."
                      onConfirm={async (reason) => {
                        const result = await resource.mutate(
                          (context) =>
                            adminAccountsApi.revokeSessions(id, reason, a.version, context),
                          'Backend đã thu hồi phiên đăng nhập.',
                        );
                        if (result.status === 'success' && actor?.id === id)
                          session.endAfterSecurityChange();
                        return result.status === 'success';
                      }}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </ManagementWorkspace>
  );
}
