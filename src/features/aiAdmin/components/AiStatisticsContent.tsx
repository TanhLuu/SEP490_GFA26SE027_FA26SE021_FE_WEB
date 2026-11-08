import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DataTable, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { aiApi } from '../api/aiAdminApi';
import { aiError } from '../model/contracts';
import { AiTenantUsageList } from './AiTenantUsageList';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

export function AiStatisticsContent() {
  const stats = useAsyncResource(aiApi.statistics);

  return (
    <div className="space-y-6">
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

      <AiTenantUsageList />
    </div>
  );
}
