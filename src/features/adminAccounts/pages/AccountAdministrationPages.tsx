import { StatusBadge as AccountBadge } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { Alert, Button, EmptyBlock, Icon, PageHeader, TextField } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  Facts,
  Panel,
  Pagination,
  ResourceStatus,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import type { ServerPage } from '@/shared/types/serverRecords';
import { iam, readIam } from '@/features/accessControl/api/governanceApi';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { governanceError } from '@/features/accessControl/model/governanceErrors';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { AccountHandover } from '../components/AccountHandover';
import {
  accountActions,
  accountActionLabels,
  type AdminAccount,
  type AdminAccountDetail,
} from '../model/accountAdministration';
import '../styles/adminAccountDetail.css';

const accountStatuses: Record<
  string,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  PENDING_VERIFICATION: { label: 'Chờ xác minh email', tone: 'warning' },
  SUSPENDED: { label: 'Tạm ngưng', tone: 'warning' },
  DEACTIVATED: { label: 'Đã vô hiệu hóa', tone: 'danger' },
};
const accountSources: Record<string, string> = {
  SELF_REGISTRATION: 'Tự đăng ký',
  INVITATION: 'Được mời',
  BOOTSTRAP: 'Hệ thống khởi tạo',
};
function AccountStatus({ value }: { value: string }) {
  return <AccountBadge {...(accountStatuses[value] ?? { label: value, tone: 'neutral' })} />;
}

export function AccountListPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [verified, setVerified] = useState('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const authority = usePlatformAuthority();
  const query = {
    search: debounced || null,
    status: status || null,
    creationSource: source || null,
    emailVerified: verified || null,
    page,
    pageSize: size,
  };

  if (!authority?.permissions.includes('iam.accounts.read'))
    return <Alert tone="danger">Không có quyền đọc tài khoản.</Alert>;

  const hasFilter = Boolean(search || status || source || verified);

  return (
    <ManagementWorkspace
      category="Tài khoản & bảo mật"
      icon="shield"
      header={
        <>
          <PageHeader
            title="Quản lý tài khoản"
            description="Quản trị tài khoản người dùng trên toàn hệ thống BizConnect, kiểm soát bảo mật, phiên làm việc và bàn giao quyền hạn."
          />
        </>
      }
      toolbar={
        <>
          <div className="sa-list-toolbar rounded-xl border border-border bg-surface p-4 shadow-xs">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextField
                label="Tìm email / họ tên"
                placeholder="Tìm tài khoản trên toàn hệ thống…"
                value={search}
                maxLength={320}
                onChange={(e) => setSearch(e.target.value)}
              />

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Trạng thái
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="PENDING_VERIFICATION">Chờ xác minh email</option>
                  <option value="SUSPENDED">Đang bị khóa</option>
                  <option value="DEACTIVATED">Đã vô hiệu hóa</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Nguồn tạo
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả nguồn</option>
                  <option value="SELF_REGISTRATION">Tự đăng ký</option>
                  <option value="INVITATION">Thư mời</option>
                  <option value="BOOTSTRAP">Hệ thống khởi tạo</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
                Xác minh email
                <select
                  className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-normal hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition"
                  value={verified}
                  onChange={(e) => {
                    setVerified(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="true">Đã xác minh</option>
                  <option value="false">Chưa xác minh</option>
                </select>
              </label>
            </div>

            {hasFilter && (
              <div
                className="sa-list-active-filters mt-3 pt-3 border-t border-border"
                aria-label="Bộ lọc đang áp dụng"
              >
                {debounced && <span className="sa-list-filter-chip">Từ khóa: “{debounced}”</span>}
                {status && (
                  <span className="sa-list-filter-chip">
                    Trạng thái: {accountStatuses[status]?.label ?? status}
                  </span>
                )}
                {source && (
                  <span className="sa-list-filter-chip">
                    Nguồn: {accountSources[source] ?? source}
                  </span>
                )}
                {verified && (
                  <span className="sa-list-filter-chip">
                    Email: {verified === 'true' ? 'Đã xác minh' : 'Chưa xác minh'}
                  </span>
                )}
                <Button
                  variant="ghost"
                  className="text-xs"
                  onClick={() => {
                    setSearch('');
                    setDebounced('');
                    setStatus('');
                    setSource('');
                    setVerified('');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </Button>
              </div>
            )}
          </div>
        </>
      }
    >
      <AccountTable
        key={JSON.stringify(query)}
        query={query}
        page={page}
        size={size}
        onPage={setPage}
        onSize={(n) => {
          setSize(n);
          setPage(1);
        }}
      />
    </ManagementWorkspace>
  );
}

function AccountTable({
  query,
  page,
  size,
  onPage,
  onSize,
}: {
  query: Record<string, string | number | null>;
  page: number;
  size: number;
  onPage: (p: number) => void;
  onSize: (n: number) => void;
}) {
  const resource = useManagedResource((signal) =>
    readIam<ServerPage<AdminAccount>>('admin/accounts', signal, query),
  );

  return (
    <>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {resource.data ? (
        <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Danh sách tài khoản</h2>
            <span className="sa-list-count" aria-live="polite">
              Trang {page}: {resource.data.items.length} tài khoản · Tổng theo bộ lọc:{' '}
              {resource.data.total}
            </span>
          </div>

          {!resource.data.items.length ? (
            <div className="p-8">
              <EmptyBlock
                icon="user"
                title="Không tìm thấy tài khoản"
                description="Không có tài khoản nào khớp với tiêu chí tìm kiếm hoặc bộ lọc đã chọn."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Danh sách tài khoản người dùng</caption>
                <thead className="bg-subtle text-fg-muted font-semibold text-xs uppercase tracking-wider border-b border-border">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">
                      Tài khoản
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Email
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-center">
                      MFA
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-center">
                      Phiên hoạt động
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {resource.data.items.map((a) => (
                    <tr key={a.accountId} className="hover:bg-subtle/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                            {(a.displayName || a.email).charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <Link
                              className="font-semibold text-fg hover:text-primary transition-colors line-clamp-1"
                              to={`/admin/accounts/${a.accountId}`}
                            >
                              {a.displayName}
                            </Link>
                            <span className="text-xs text-fg-muted">
                              {accountSources[a.creationSource] ?? a.creationSource}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-fg-secondary">
                        <div className="flex items-center gap-1.5">
                          <span>{a.email}</span>
                          {a.emailVerified ? (
                            <span className="text-emerald-600" title="Đã xác minh email">
                              <Icon name="check" className="h-3.5 w-3.5" />
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <AccountStatus value={a.status} />
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            a.mfaEnabled
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900'
                              : 'bg-subtle text-fg-muted'
                          }`}
                        >
                          {a.mfaEnabled ? (
                            <>
                              <Icon name="lock" className="h-3 w-3" />
                              <span>Bật</span>
                            </>
                          ) : (
                            'Tắt'
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            a.activeSessionCount > 0
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900'
                              : 'bg-subtle text-fg-muted'
                          }`}
                        >
                          {a.activeSessionCount}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                          to={`/admin/accounts/${a.accountId}`}
                        >
                          <span>
                            Chi tiết
                            <span className="sr-only"> tài khoản {a.displayName || a.email}</span>
                          </span>
                          <Icon name="arrowRight" className="h-3.5 w-3.5" />
                        </Link>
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
export function AccountDetailPage() {
  const { accountId = '' } = useParams();
  return <AccountDetail key={accountId} id={accountId} />;
}

function AccountDetail({ id }: { id: string }) {
  const [handoverNotice, setHandoverNotice] = useState('');
  const { account: actor } = useAuth();
  const session = useAuthSession();
  const authority = usePlatformAuthority();
  const resource = useManagedResource((signal) =>
    readIam<AdminAccountDetail>(`admin/accounts/${id}`, signal),
  );

  if (!authority?.permissions.includes('iam.accounts.read'))
    return <Alert tone="danger">Không có quyền đọc tài khoản.</Alert>;

  const a = resource.data?.account;

  return (
    <div className="sa-account-detail">
      <ManagementWorkspace
        category=""
        icon="user"
        back={
          <>
            <div className="flex items-center gap-2 text-sm text-fg-muted">
              <Link
                className="inline-flex items-center gap-1.5 font-medium text-fg-secondary hover:text-primary transition-colors"
                to="/admin/accounts"
              >
                <Icon name="arrowLeft" className="h-4 w-4" />
                <span>Danh sách tài khoản</span>
              </Link>
            </div>
          </>
        }
        header={
          <>
            <PageHeader
              title={a?.displayName || 'Chi tiết tài khoản'}
              description={
                a
                  ? `Email: ${a.email} · Nguồn: ${accountSources[a.creationSource] ?? a.creationSource}`
                  : 'Đang tải thông tin tài khoản...'
              }
              meta={a ? <AccountStatus value={a.status} /> : undefined}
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
            <div className="sa-account-summary grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-xs font-medium text-fg-muted uppercase tracking-wider">Email</p>
                <p className="mt-1 text-sm font-semibold text-fg break-all" title={a.email}>
                  {a.email}
                </p>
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
            <div className="management-detail-columns">
              <Panel title="Thông tin chi tiết tài khoản">
                <section
                  className="sa-account-fact-section"
                  aria-labelledby="sa-account-identity-heading"
                >
                  <h3 id="sa-account-identity-heading">Danh tính & trạng thái</h3>
                  <Facts
                    values={{
                      'Mã tài khoản': a.accountId,
                      Email: a.email,
                      'Điện thoại': a.phone || 'Chưa cung cấp',
                      'Trạng thái': <AccountStatus value={a.status} />,
                      'Đã xác minh email': a.emailVerified ? 'Đã xác minh' : 'Chưa xác minh',
                    }}
                  />
                </section>
                <section
                  className="sa-account-fact-section"
                  aria-labelledby="sa-account-security-heading"
                >
                  <h3 id="sa-account-security-heading">Bảo mật & phiên đăng nhập</h3>
                  <Facts
                    values={{
                      'Bảo mật MFA': a.mfaEnabled ? 'Đã bật' : 'Chưa bật',
                      'Phiên hoạt động': a.activeSessionCount,
                      'Đăng nhập thành công gần nhất': formatDateTime(a.lastSuccessfulLoginAt),
                      'Vai trò SYSTEM hiệu lực': resource.data?.effectiveSystemRoles,
                      'Số lần đăng nhập lỗi': resource.data?.failedLoginCount,
                      'Khóa tạm thời tới': formatDateTime(resource.data?.lockedUntil),
                      'Lần lỗi đăng nhập gần nhất': formatDateTime(
                        resource.data?.lastFailedLoginAt,
                      ),
                      'Lần lỗi MFA gần nhất': formatDateTime(resource.data?.lastMfaFailureAt),
                    }}
                  />
                </section>
                <section
                  className="sa-account-fact-section"
                  aria-labelledby="sa-account-history-heading"
                >
                  <h3 id="sa-account-history-heading">Lịch sử cập nhật</h3>
                  <Facts
                    values={{
                      'Lý do trạng thái': a.statusReason || 'Không có',
                      'Người đổi trạng thái': a.statusChangedByName || 'Hệ thống',
                      'Đổi trạng thái lúc': a.statusReason
                        ? formatDateTime(a.statusChangedAt)
                        : null,
                      'Nguồn tạo': accountSources[a.creationSource] ?? a.creationSource,
                      Version: a.version,
                      'Tạo lúc': formatDateTime(a.createdAt),
                      'Cập nhật': formatDateTime(a.updatedAt),
                    }}
                  />
                </section>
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
                    . Nếu khóa hoặc vô hiệu hóa, hiệp hội sẽ không còn ai quản trị. Khi người quản
                    trị cũ không thể tiếp tục, hãy sử dụng tính năng “Bàn giao cho người khác”.
                  </Alert>
                ) : null}
                <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
                  <h3 className="text-base font-semibold text-fg mb-3">Thao tác tài khoản</h3>
                  <p className="text-sm text-fg-secondary mb-4">
                    Mọi thay đổi trạng thái sẽ thu hồi phiên làm việc hiện tại của tài khoản đích để
                    đảm bảo bảo mật.
                  </p>

                  <div className="sa-account-actions flex flex-wrap gap-3">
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
                            description={`Thao tác áp dụng cho ${a.displayName} (${a.email}). Các phiên làm việc hiện tại của tài khoản sẽ bị thu hồi khi đổi trạng thái. Lý do được lưu cùng người thực hiện và thời điểm.${
                              action !== 'reactivate' &&
                              resource.data?.soleAdministratorOfTenants?.length
                                ? ' Cảnh báo: đây là quản trị viên duy nhất của hiệp hội.'
                                : ''
                            }`}
                            onConfirm={async (reason) =>
                              (
                                await resource.mutate(iam(`admin/accounts/${id}/${action}`), {
                                  method: 'POST',
                                  body: { reason, version: a.version },
                                })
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
                            iam(`admin/accounts/${id}/handover`),
                            { method: 'POST', body: { ...input, version: a.version } },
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
                        description={`Tất cả phiên của ${a.displayName} (${a.email}) sẽ kết thúc. Người dùng cần đăng nhập lại để tiếp tục sử dụng.`}
                        onConfirm={async (reason) => {
                          const result = await resource.mutate(
                            iam(`admin/accounts/${id}/sessions/revoke`),
                            { method: 'POST', body: { reason, version: a.version } },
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
    </div>
  );
}
