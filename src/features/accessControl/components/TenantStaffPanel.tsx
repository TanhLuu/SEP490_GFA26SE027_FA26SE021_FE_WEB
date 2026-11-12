import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ErrorBlock, LoadingBlock, StatusBadge, type StatusTone } from '@/shared/ui';
import { FilterTabs, LIST_SCROLL, LIST_TD, LIST_TH, PageStepButton } from '@/shared/ui/ListToolbar';
import { ScrollPanel } from '@/shared/ui/ScrollPanel';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { staffApi } from '../api/governanceApi';
import { governanceError } from '../model/governanceErrors';

const PAGE_SIZE = 50;

const STATUS: Record<string, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Đang giữ vai trò', tone: 'success' },
  REVOKED: { label: 'Đã thu hồi', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
};

/**
 * Super Admin, association detail: everyone who holds or held a role in the association (its
 * administrators and custom-role staff), read only. A row opens the person's account page, where the
 * platform locks accounts or ends sessions; roles are managed by the association itself.
 */
export function TenantStaffPanel({ tenantId }: { tenantId: string }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'ACTIVE' | ''>('ACTIVE');
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      staffApi.list(
        { type: 'TENANT', id: tenantId },
        { ...(status ? { status } : {}), page, pageSize: PAGE_SIZE },
        signal,
      ),
    [tenantId, status, page],
  );
  const staff = useAsyncResource(loader);
  const items = staff.data?.items ?? [];
  const total = staff.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <ScrollPanel
      title="Nhân sự của hiệp hội"
      description={
        staff.data
          ? `${total.toLocaleString('vi-VN')} người · quản trị hiệp hội và nhân sự theo vai trò tùy chỉnh`
          : undefined
      }
      className="lg:h-full"
      bodyClassName="p-0"
      actions={
        <FilterTabs
          label="Trạng thái vai trò"
          value={status}
          options={[
            ['ACTIVE', 'Đang giữ vai trò'],
            ['', 'Tất cả'],
          ]}
          onChange={(value) => {
            setStatus(value as 'ACTIVE' | '');
            setPage(1);
          }}
        />
      }
    >
      {staff.status === 'error' && !staff.data ? (
        <ErrorBlock
          error={staff.error}
          message={governanceError(staff.error)}
          onRetry={staff.reload}
        />
      ) : !staff.data ? (
        <LoadingBlock rows={4} />
      ) : items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-fg-secondary">
          {status ? 'Chưa có ai đang giữ vai trò trong hiệp hội.' : 'Hiệp hội chưa có nhân sự nào.'}
        </p>
      ) : (
        <div className="flex h-full flex-col">
          <div className={LIST_SCROLL}>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={LIST_TH}>Người</th>
                  <th className={LIST_TH}>Vai trò</th>
                  <th className={LIST_TH}>Trạng thái</th>
                  <th className={LIST_TH}>Cấp từ</th>
                  <th className={LIST_TH}>Thu hồi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((assignment) => {
                  const state = STATUS[assignment.status] ?? {
                    label: assignment.status,
                    tone: 'neutral' as const,
                  };
                  const open = () => navigate(`/admin/accounts/${assignment.accountId}`);
                  return (
                    <tr
                      key={assignment.assignmentId}
                      tabIndex={0}
                      onClick={open}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') open();
                      }}
                      className="cursor-pointer hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-none"
                      aria-label={`Mở tài khoản ${assignment.accountName ?? ''}`}
                    >
                      <td className={`${LIST_TD} font-medium`}>
                        {assignment.accountName || 'Chưa có tên'}
                      </td>
                      <td className={LIST_TD}>{assignment.roleName ?? 'Vai trò'}</td>
                      <td className={LIST_TD}>
                        <StatusBadge label={state.label} tone={state.tone} />
                      </td>
                      <td className={`${LIST_TD} tabular-nums`}>
                        {formatDateTime(assignment.effectiveFrom)}
                      </td>
                      <td className={`${LIST_TD} text-fg-secondary`}>
                        {assignment.revokedAt ? (
                          <span title={assignment.revokeReason ?? undefined}>
                            {formatDateTime(assignment.revokedAt)}
                            {assignment.revokedByAccountName
                              ? ` · ${assignment.revokedByAccountName}`
                              : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 ? (
            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-2 text-sm text-fg-secondary">
              <span className="tabular-nums">
                Trang {page}/{pages}
              </span>
              <PageStepButton
                direction="previous"
                disabled={page <= 1 || staff.status === 'loading'}
                onClick={() => setPage((current) => current - 1)}
              />
              <PageStepButton
                direction="next"
                disabled={page >= pages || staff.status === 'loading'}
                onClick={() => setPage((current) => current + 1)}
              />
            </div>
          ) : null}
        </div>
      )}
    </ScrollPanel>
  );
}
