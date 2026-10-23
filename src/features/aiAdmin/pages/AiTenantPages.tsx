import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { platformApi } from '@/features/platform/api/platformApi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, DataTable, LoadingBlock, PageHeader, Pagination, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { aiApi, aiError } from '../model/contracts';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

export function AiStatisticsPage() {
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.adminTenants({ page, pageSize: 20 }, signal),
    [page],
  );
  const tenants = useAsyncResource(loader);
  const stats = useAsyncResource(aiApi.statistics);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Thống kê sử dụng AI"
        description="Theo dõi yêu cầu thành công, lỗi và lượt sử dụng theo hiệp hội."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              tenants.reload();
              stats.reload();
            }}
          >
            Tải lại
          </Button>
        }
      />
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
            onPageChange={setPage}
          />
        </Panel>
      ) : null}
    </div>
  );
}

export function AiTenantStatisticsPage() {
  const { tenantId = '' } = useParams();
  const loader = useCallback((signal: AbortSignal) => aiApi.usage(tenantId, signal), [tenantId]);
  const usage = useAsyncResource(loader);
  const data = usage.data;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Lượt sử dụng AI của hiệp hội"
        description="Tháng dương lịch theo giờ Việt Nam. Lỗi và kết quả phân tích dùng lại không trừ lượt phân tích."
        actions={
          <Button variant="outline" onClick={usage.reload}>
            Tải lại
          </Button>
        }
      />
      <Link className="text-primary underline" to="/admin/ai/statistics">
        Về thống kê AI
      </Link>
      <ResourceStatus {...usage} errorMessage={aiError} />
      {!data && usage.status === 'loading' ? <LoadingBlock /> : null}
      {data ? (
        <Panel
          title="Sử dụng trong tháng"
          description={`${formatDateTime(data.periodStart)} đến ${formatDateTime(data.periodEnd)}`}
        >
          <dl className="grid grid-cols-2 gap-5">
            <div>
              <dt>Lượt hỏi của hội viên đã dùng</dt>
              <dd className="text-title font-semibold">{number(data.chatQuestionsUsed)}</dd>
            </div>
            <div>
              <dt>Lượt phân tích đã dùng / tổng lượt</dt>
              <dd className="text-title font-semibold">
                {number(data.analysesUsed)} / {number(data.analysesLimit)}
              </dd>
            </div>
            <div>
              <dt>Lượt phân tích còn lại</dt>
              <dd>{number(data.analysesRemaining)}</dd>
            </div>
            <div>
              <dt>Yêu cầu thành công / lỗi</dt>
              <dd>
                {number(data.succeeded)} / {number(data.failed)}
              </dd>
            </div>
          </dl>
        </Panel>
      ) : null}
    </div>
  );
}
