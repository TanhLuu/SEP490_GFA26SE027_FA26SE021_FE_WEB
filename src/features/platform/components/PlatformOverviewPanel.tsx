import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { aiApi, aiError } from '@/features/aiAdmin/model/contracts';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, ErrorBlock, LoadingBlock, Pagination, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { platformApi } from '../api/platformApi';
import { tenantStatus } from '../model/labels';
import { platformErrorMessage } from '../model/platformErrors';
import { TenantStoragePanel } from './TenantStoragePanel';

const loadOverview = (signal: AbortSignal) => platformApi.overview(signal);
const number = (value: number) => value.toLocaleString('vi-VN');

function TenantQuota({ tenantId }: { tenantId: string }) {
  const load = useCallback((signal: AbortSignal) => aiApi.usage(tenantId, signal), [tenantId]);
  const usage = useAsyncResource(load);
  return (
    <Panel
      title="Hạn mức AI của hiệp hội"
      description="Token đã dùng và đang giữ chỗ trong chu kỳ hiện tại."
    >
      {usage.error ? (
        <ErrorBlock error={usage.error} message={aiError(usage.error)} onRetry={usage.reload} />
      ) : !usage.data ? (
        <LoadingBlock rows={2} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ['Trong ngày', usage.data.daily],
                ['Trong tháng', usage.data.monthly],
              ] as const
            ).map(([label, period]) => (
              <div key={label} className="rounded-xl border border-border bg-subtle p-4">
                <h3 className="font-semibold text-fg">{label}</h3>
                <p className="mt-2 text-body text-fg-secondary">
                  Đã dùng: <strong className="text-fg">{number(period.usedTokens)}</strong>
                </p>
                <p className="text-body text-fg-secondary">
                  Đang giữ chỗ: {number(period.reservedTokens)}
                </p>
                <p className="text-body text-fg-secondary">
                  Hạn mức:{' '}
                  {period.unlimited
                    ? 'Không giới hạn'
                    : period.budget === null
                      ? 'Chưa cấu hình'
                      : number(period.budget)}
                </p>
                <p className="mt-2 text-caption text-fg-muted">
                  Kết thúc chu kỳ: {formatDateTime(period.periodEnd)}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              className="text-body font-semibold text-primary hover:underline"
              to={`/admin/ai/statistics/${encodeURIComponent(tenantId)}`}
            >
              Xem chi tiết sử dụng AI
            </Link>
            <Button variant="outline" disabled={usage.status === 'loading'} onClick={usage.reload}>
              Cập nhật hạn mức
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

export function PlatformOverviewPanel() {
  const overview = useAsyncResource(loadOverview);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState('');
  const loadTenants = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(loadTenants);
  const selected = tenants.data?.items.some((x) => x.tenantId === selection)
    ? selection
    : tenants.data?.items[0]?.tenantId;
  const data = overview.data;
  return (
    <section aria-label="Số liệu vận hành nền tảng" className="space-y-5">
      <Panel
        title="Tình hình hiệp hội"
        description="Kỳ đã thanh toán nối tiếp được tính vào thời hạn còn hiệu lực."
      >
        {overview.error ? (
          <ErrorBlock
            error={overview.error}
            message={platformErrorMessage(overview.error)}
            onRetry={overview.reload}
          />
        ) : !data ? (
          <LoadingBlock rows={3} />
        ) : (
          <div className="space-y-5">
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(
                [
                  ['Tổng hiệp hội', data.totalTenants],
                  ['Đang hoạt động', data.activeTenants],
                  ['Hết hạn trong 30 ngày', data.expiringWithin30Days],
                  ['Đang khởi tạo', data.provisioningTenants],
                ] as const
              ).map(([label, count]) => (
                <div key={label} className="rounded-xl border border-border bg-subtle p-4">
                  <dt className="text-body text-fg-secondary">{label}</dt>
                  <dd className="mt-2 text-h2 font-semibold tabular-nums text-primary">
                    {number(count)}
                  </dd>
                </div>
              ))}
            </dl>
            <figure aria-label="Biểu đồ số hiệp hội theo trạng thái" className="space-y-3">
              <figcaption className="font-semibold text-fg">Hiệp hội theo trạng thái</figcaption>
              {data.statusCounts.map((row) => (
                <div
                  key={row.status}
                  className="grid grid-cols-[10rem_1fr_3rem] items-center gap-3 text-body"
                >
                  <span className="text-fg-secondary">{tenantStatus(row.status).label}</span>
                  <div className="h-3 overflow-hidden rounded-pill bg-subtle">
                    <div
                      className="h-full rounded-pill bg-primary"
                      style={{
                        width: `${data.totalTenants ? (row.count / data.totalTenants) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <span className="text-right font-semibold tabular-nums text-fg">
                    {number(row.count)}
                  </span>
                </div>
              ))}
              {data.totalTenants === 0 && (
                <p className="text-body text-fg-muted">Chưa có hiệp hội trong hệ thống.</p>
              )}
            </figure>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-caption text-fg-muted">
                Dữ liệu lúc {formatDateTime(data.generatedAt)}
              </p>
              <Button
                variant="outline"
                onClick={overview.reload}
                disabled={overview.status === 'loading'}
              >
                Cập nhật số liệu
              </Button>
            </div>
          </div>
        )}
      </Panel>
      <Panel
        title="Kiểm tra từng hiệp hội"
        description="Chọn hiệp hội để xem lưu trữ và hạn mức AI từ dịch vụ quản lý tương ứng."
      >
        {tenants.error ? (
          <ErrorBlock
            error={tenants.error}
            message={platformErrorMessage(tenants.error)}
            onRetry={tenants.reload}
          />
        ) : !tenants.data ? (
          <LoadingBlock rows={1} />
        ) : tenants.data.items.length === 0 ? (
          <p className="text-fg-secondary">Chưa có hiệp hội để kiểm tra.</p>
        ) : (
          <div className="space-y-3">
            <label className="flex flex-col gap-2 text-body font-semibold text-fg">
              Hiệp hội cần kiểm tra
              <select
                className="w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/20"
                value={selected ?? ''}
                disabled={tenants.status === 'loading'}
                onChange={(event) => setSelection(event.target.value)}
              >
                {tenants.data.items.map((tenant) => (
                  <option key={tenant.tenantId} value={tenant.tenantId}>
                    {tenant.legalName} ({tenant.tenantCode})
                  </option>
                ))}
              </select>
            </label>
            <Pagination
              page={page}
              totalPages={tenants.data.totalPages}
              totalCount={tenants.data.totalCount}
              disabled={tenants.status === 'loading'}
              onPageChange={setPage}
            />
          </div>
        )}
      </Panel>
      {selected && (
        <div key={selected} className="space-y-5">
          <TenantStoragePanel tenantId={selected} />
          <TenantQuota tenantId={selected} />
        </div>
      )}
    </section>
  );
}
