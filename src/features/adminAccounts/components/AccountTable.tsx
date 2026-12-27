import { TableRow } from '@/shared/ui/TableRow';
import { Link } from 'react-router';

import { EmptyBlock, Icon, Pagination } from '@/shared/ui';
import { useManagedResource } from '@/shared/hooks/useManagedResource';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { LIST_TD, LIST_TH, LIST_SCROLL } from '@/shared/ui/ListToolbar';
import { governanceError } from '@/features/accessControl';

import { adminAccountsApi } from '../api/adminAccountsApi';

import { AccountStatusBadge } from './AccountStatusBadge';

const SOURCE_LABELS: Record<string, string> = {
  SELF_REGISTRATION: 'Tự đăng ký',
  INVITATION: 'Được mời',
  BOOTSTRAP: 'Hệ thống khởi tạo',
};

/** Rows, empty state and pagination of the account list; the caller owns the card and filters. */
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
      {resource.status === 'loading' || resource.error ? (
        <div className="px-4 py-3">
          <ResourceStatus
            {...resource}
            showReload={Boolean(resource.error)}
            errorMessage={governanceError}
          />
        </div>
      ) : null}
      {resource.data ? (
        <>
          {!resource.data.items.length ? (
            <div className="p-8">
              <EmptyBlock
                icon="user"
                title="Không tìm thấy tài khoản"
                description="Không có tài khoản nào khớp với tìm kiếm hoặc bộ lọc đã chọn."
              />
            </div>
          ) : (
            <div className={LIST_SCROLL}>
              <table className="stack-table w-full min-w-[820px] border-collapse text-left">
                <caption className="sr-only">Danh sách tài khoản người dùng</caption>
                <thead>
                  <tr>
                    <th scope="col" className={LIST_TH}>
                      Tài khoản
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Email
                    </th>
                    <th scope="col" className={LIST_TH}>
                      Trạng thái
                    </th>
                    <th scope="col" className={LIST_TH}>
                      MFA
                    </th>
                    <th scope="col" className={`${LIST_TH} text-right`}>
                      Phiên hoạt động
                    </th>
                    <th scope="col" className={`${LIST_TH} w-14`}>
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((a) => (
                    <TableRow key={a.accountId} href={`/admin/accounts/${a.accountId}`}>
                      <td data-label="Tài khoản" className={LIST_TD}>
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-primary-subtle text-[13px] font-bold text-primary"
                          >
                            {(a.displayName || a.email).charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <Link
                              className="line-clamp-1 font-semibold text-fg hover:text-primary"
                              to={`/admin/accounts/${a.accountId}`}
                            >
                              {a.displayName}
                            </Link>
                            <span className="text-[12.5px] text-fg-secondary">
                              {SOURCE_LABELS[a.creationSource] ?? a.creationSource}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Email" className={`${LIST_TD} text-fg-secondary`}>
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="block max-w-72 min-w-0 truncate" title={a.email}>
                            {a.email}
                          </span>
                          {a.emailVerified ? (
                            <span className="shrink-0 text-success" title="Đã xác minh email">
                              <Icon name="check" className="h-3.5 w-3.5" />
                              <span className="sr-only">Đã xác minh</span>
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Trạng thái" className={LIST_TD}>
                        <AccountStatusBadge value={a.status} />
                      </td>
                      <td
                        data-label="MFA"
                        className={`${LIST_TD} whitespace-nowrap text-fg-secondary`}
                      >
                        {a.mfaEnabled ? (
                          <span className="inline-flex items-center gap-1 text-fg">
                            <Icon name="lock" className="h-3.5 w-3.5 text-primary" />
                            Bật
                          </span>
                        ) : (
                          'Tắt'
                        )}
                      </td>
                      <td
                        data-label="Phiên hoạt động"
                        className={`${LIST_TD} text-right tabular-nums`}
                      >
                        {a.activeSessionCount}
                      </td>
                      <td className={`${LIST_TD} py-1.5 text-right`}>
                        <Link
                          aria-label={`Xem chi tiết ${a.displayName || a.email}`}
                          title="Xem chi tiết"
                          className="inline-grid size-8 place-items-center rounded-lg text-fg-secondary hover:bg-subtle hover:text-fg"
                          to={`/admin/accounts/${a.accountId}`}
                        >
                          <Icon name="chevronRight" className="h-[18px] w-[18px]" />
                        </Link>
                      </td>
                    </TableRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={page}
            totalPages={Math.ceil(resource.data.total / size)}
            totalCount={resource.data.total}
            onPageChange={onPage}
            pageSize={size}
            onPageSizeChange={onSize}
          />
        </>
      ) : null}
    </>
  );
}
