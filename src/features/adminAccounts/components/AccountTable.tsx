import { Link } from 'react-router';

import { EmptyBlock, Icon } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { Pagination, ResourceStatus } from '@/shared/ui/ManagementControls';
import { governanceError } from '@/features/accessControl';

import { adminAccountsApi } from '../api/adminAccountsApi';

import { AccountStatusBadge } from './AccountStatusBadge';

export function AccountTable({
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
  const resource = useManagedResource((signal) => adminAccountsApi.list(query, signal));

  return (
    <>
      <ResourceStatus {...resource} errorMessage={governanceError} />
      {resource.data ? (
        <div className="rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h2 className="text-title font-semibold text-fg">Danh sách tài khoản</h2>
            <span className="text-xs text-fg-muted font-medium">
              Tổng số: {resource.data.total}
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
            <div className="sa-account-table-region">
              <p className="sa-table-scroll-hint">Cuộn ngang để xem đầy đủ các cột và thao tác.</p>
              <div
                className="overflow-x-auto"
                role="region"
                aria-label="Bảng tài khoản, cuộn ngang để xem đầy đủ"
                tabIndex={0}
              >
                <table className="w-full table-fixed text-left text-sm">
                  <caption className="sr-only">Danh sách tài khoản người dùng</caption>
                  <colgroup>
                    <col className="w-[22%]" />
                    <col className="w-[29%]" />
                    <col className="w-[16%]" />
                    <col className="w-[8%]" />
                    <col className="w-[9%]" />
                    <col className="w-[16%]" />
                  </colgroup>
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
                      <th scope="col" className="whitespace-nowrap px-2 py-3.5 text-center">
                        MFA
                      </th>
                      <th scope="col" className="px-2 py-3.5 text-center">
                        <span className="inline-block leading-tight">
                          Phiên
                          <br />
                          hoạt động
                        </span>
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
                                {a.creationSource === 'SELF_REGISTRATION'
                                  ? 'Tự đăng ký'
                                  : a.creationSource === 'INVITATION'
                                    ? 'Được mời'
                                    : a.creationSource}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-fg-secondary">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="block min-w-0 truncate" title={a.email}>
                              {a.email}
                            </span>
                            {a.emailVerified ? (
                              <span className="shrink-0 text-emerald-600" title="Đã xác minh email">
                                <Icon name="check" className="h-3.5 w-3.5" />
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <AccountStatusBadge value={a.status} />
                        </td>
                        <td className="whitespace-nowrap px-2 py-4 text-center">
                          <span
                            className={`sa-account-mfa-badge inline-flex min-w-max flex-nowrap items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              a.mfaEnabled
                                ? 'sa-account-mfa-badge--enabled'
                                : 'sa-account-badge--neutral'
                            }`}
                          >
                            {a.mfaEnabled ? (
                              <>
                                <Icon name="lock" className="h-3 w-3" />
                                <span className="shrink-0 whitespace-nowrap">Bật</span>
                              </>
                            ) : (
                              'Tắt'
                            )}
                          </span>
                        </td>
                        <td className="px-2 py-4 text-center">
                          <span
                            className={`sa-account-session-badge inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              a.activeSessionCount > 0
                                ? 'sa-account-session-badge--active'
                                : 'sa-account-badge--neutral'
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
                            <span>Chi tiết</span>
                            <Icon name="arrowRight" className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
