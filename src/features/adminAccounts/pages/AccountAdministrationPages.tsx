import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth, useAuthSession } from '@/core/auth';
import { Alert, TextField } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import {
  Facts,
  Panel,
  Pagination,
  ResourceStatus,
  StatusBadge,
  ConfirmOperation,
} from '@/shared/ui/ManagementControls';
import type { ServerPage } from '@/shared/types/serverRecords';
import { iam, readIam } from '@/features/accessControl/api/governanceApi';
import { usePlatformAuthority } from '@/features/accessControl/hooks/authorityContext';
import { governanceError } from '@/features/accessControl/model/governanceErrors';
import {
  accountActions,
  accountActionLabels,
  type AdminAccount,
  type AdminAccountDetail,
} from '../model/accountAdministration';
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
  return (
    <div className="space-y-5">
      <h1 className="text-h1 font-bold">Quản lý tài khoản</h1>
      <div className="grid gap-4 md:grid-cols-4">
        <TextField
          label="Tìm email / tên"
          value={search}
          maxLength={320}
          onChange={(e) => setSearch(e.target.value)}
        />
        {[
          [
            'Trạng thái',
            status,
            setStatus,
            ['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED'],
          ],
          ['Nguồn tạo', source, setSource, ['SELF_REGISTRATION', 'INVITATION', 'BOOTSTRAP']],
          ['Xác minh email', verified, setVerified, ['true', 'false']],
        ].map(([label, value, setter, options]) => (
          <label key={label as string} className="flex flex-col gap-2 text-body">
            {label as string}
            <select
              className="min-h-11 rounded-sm border border-border bg-surface p-2"
              value={value as string}
              onChange={(e) => {
                (setter as (v: string) => void)(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              {(options as string[]).map((s) => (
                <option key={s} value={s}>
                  {s === 'true' ? 'Đã xác minh' : s === 'false' ? 'Chưa xác minh' : s}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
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
    </div>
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
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full text-left text-body">
              <thead className="bg-subtle">
                <tr>
                  {['Tài khoản', 'Email', 'Trạng thái', 'MFA', 'Phiên hoạt động', 'Version'].map(
                    (h) => (
                      <th key={h} className="p-3 font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {resource.data.items.map((a) => (
                  <tr key={a.accountId} className="border-t border-border hover:bg-subtle">
                    <td className="p-3">
                      <Link
                        className="text-primary underline"
                        to={`/admin/accounts/${a.accountId}`}
                      >
                        {a.displayName}
                      </Link>
                    </td>
                    <td className="p-3">{a.email}</td>
                    <td className="p-3">
                      <StatusBadge value={a.status} />
                    </td>
                    <td className="p-3">{a.mfaEnabled ? 'Có' : 'Không'}</td>
                    <td className="p-3">{a.activeSessionCount}</td>
                    <td className="p-3">{a.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!resource.data.items.length ? (
              <p className="p-5 text-fg-muted">
                Không có tài khoản khớp bộ lọc. Điều chỉnh tìm kiếm hoặc trạng thái.
              </p>
            ) : null}
          </div>
          <Pagination
            page={page}
            size={size}
            total={resource.data.total}
            onPage={onPage}
            onSize={onSize}
          />
        </>
      ) : null}
    </>
  );
}
export function AccountDetailPage() {
  const { accountId = '' } = useParams();
  return <AccountDetail key={accountId} id={accountId} />;
}
function AccountDetail({ id }: { id: string }) {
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
    <div className="space-y-5">
      <Link className="text-primary underline" to="/admin/accounts">
        Tài khoản
      </Link>
      <h1 className="text-h1 font-bold">Chi tiết tài khoản</h1>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {a ? (
        <>
          <Panel title={a.displayName}>
            <Facts
              values={{
                'Mã tài khoản': a.accountId,
                Email: a.email,
                'Điện thoại': a.phone,
                'Trạng thái': a.status,
                'Đã xác minh email': a.emailVerified,
                Nguồn: a.creationSource,
                Version: a.version,
                MFA: a.mfaEnabled,
                'Phiên hoạt động': a.activeSessionCount,
                'Tạo lúc': a.createdAt,
                'Cập nhật': a.updatedAt,
                'Đăng nhập thành công': a.lastSuccessfulLoginAt,
                'Vai trò SYSTEM hiệu lực': resource.data?.effectiveSystemRoles,
                'Đăng nhập lỗi': resource.data?.failedLoginCount,
                'Khóa tới': resource.data?.lockedUntil,
                'Lần lỗi đăng nhập': resource.data?.lastFailedLoginAt,
                'Lần lỗi MFA': resource.data?.lastMfaFailureAt,
              }}
            />
          </Panel>
          <Alert>
            Backend bảo vệ quản trị viên cuối cùng. Mọi thay đổi trạng thái kết thúc các phiên của
            tài khoản đích.
          </Alert>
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
                    busy={resource.busy}
                    disabled={!resource.writable}
                    description={`Thao tác áp dụng cho ${a.email}. Kiểm tra trạng thái và tài khoản trước khi tiếp tục.`}
                    onConfirm={async () =>
                      (
                        await resource.mutate(iam(`admin/accounts/${id}/${action}`), {
                          method: 'POST',
                          body: { version: a.version },
                        })
                      ).status === 'success'
                    }
                  />
                ))
              : null}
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
        </>
      ) : null}
    </div>
  );
}
