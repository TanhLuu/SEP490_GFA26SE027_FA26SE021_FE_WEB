import { useCallback } from 'react';
import { useParams } from 'react-router';
import { exportStatus, platformApi, platformErrorMessage } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import {
  Alert,
  Button,
  DetailList,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { useTenantId } from '../model/tenantScope';
import { tenantPaths } from '../tenantPaths';

function Detail({ tenantId, exportPackageId }: { tenantId: string; exportPackageId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.exportPackage(tenantId, exportPackageId, signal),
    [tenantId, exportPackageId],
  );
  const resource = useAsyncResource(loader);
  const data = resource.data;
  return (
    <>
      <PageHeader
        title="Chi tiết yêu cầu xuất dữ liệu"
        breadcrumbs={[
          { label: 'Xuất dữ liệu', to: tenantPaths.export },
          { label: 'Chi tiết yêu cầu' },
        ]}
        actions={
          <Button variant="outline" onClick={resource.reload}>
            Tải lại
          </Button>
        }
      />
      <Panel title="Thông tin xử lý">
        {resource.status === 'error' ? (
          <ErrorBlock
            error={resource.error}
            message={platformErrorMessage(resource.error)}
            onRetry={resource.reload}
          />
        ) : !data ? (
          <LoadingBlock />
        ) : (
          <DetailList
            items={[
              { label: 'Mã yêu cầu', value: data.exportPackageId },
              { label: 'Trạng thái', value: <StatusBadge {...exportStatus(data.status)} /> },
              { label: 'Yêu cầu lúc', value: formatDateTime(data.createdAt) },
              { label: 'Tạo xong lúc', value: formatDateTime(data.generatedAt) },
              { label: 'Hết hạn lúc', value: formatDateTime(data.expiresAt) },
              { label: 'Số bản ghi', value: data.recordCount?.toLocaleString('vi-VN') },
              { label: 'Tệp đã sẵn sàng', value: data.objectAvailable ? 'Có' : 'Chưa' },
            ]}
          />
        )}
      </Panel>
      <Alert>Chức năng tải gói dữ liệu chưa được cung cấp.</Alert>
    </>
  );
}
export function ExportDetailPage() {
  const tenantId = useTenantId();
  const { exportPackageId = '' } = useParams();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {tenantId ? (
        <Detail
          key={`${tenantId}:${exportPackageId}`}
          tenantId={tenantId}
          exportPackageId={exportPackageId}
        />
      ) : (
        <Alert>Chưa xác định hiệp hội.</Alert>
      )}
    </div>
  );
}
