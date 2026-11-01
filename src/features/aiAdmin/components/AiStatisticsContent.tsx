import { ReloadButton } from '@/shared/ui/ReloadButton';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { platformApi } from '@/features/platform/api/platformApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DataTable, Pagination, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { aiApi, aiError } from '../model/contracts';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

export function AiStatisticsContent() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(loader);
  const stats = useAsyncResource(aiApi.statistics);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <ReloadButton
          variant="outline"
          onClick={() => {
            tenants.reload();
            stats.reload();
          }}
          refreshing={tenants.status === 'loading' || stats.status === 'loading'}
        >
          Tải lại thống kê
        </ReloadButton>
      </div>

      <ResourceStatus {...stats} errorMessage={aiError} />
      {stats.data ? (
        <Panel title="Sử dụng mô hình">
          <DataTable
            caption="Yêu cầu theo mô hình"
            rows={stats.data.models}
            rowKey={(r) => `${r.providerCode}/${r.modelCode}`}
            columns={[
              { header: 'Mô hình', cell: (r) => `${r.providerCode} / ${r.modelCode}` },
              { header: 'Yêu cầu', cell: (r) => number(r.requests) },
              { header: 'Thành công', cell: (r) => number(r.succeeded) },
              { header: 'Lỗi', cell: (r) => number(r.failed) },
            ]}
          />
        </Panel>
      ) : null}

      <ResourceStatus {...tenants} errorMessage={aiError} />
      {tenants.data ? (
        <Panel title="Hiệp hội">
          <DataTable
            caption="Sử dụng theo hiệp hội"
            rows={tenants.data.items}
            rowKey={(r) => r.tenantId}
            columns={[
              {
                header: 'Hiệp hội',
                cell: (r) => (
                  <Link
                    className="text-primary underline"
                    to={`/admin/ai/statistics/${r.tenantId}`}
                  >
                    {r.legalName}
                  </Link>
                ),
              },
            ]}
          />
          <Pagination
            page={page}
            totalPages={Math.ceil(tenants.data.totalCount / 20)}
            totalCount={tenants.data.totalCount}
            displayedCount={tenants.data.items.length}
            onPageChange={setPage}
          />
        </Panel>
      ) : null}
    </div>
  );
}
