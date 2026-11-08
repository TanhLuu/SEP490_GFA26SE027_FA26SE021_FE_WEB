import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, LoadingBlock, PageHeader, Panel } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { aiApi } from '../api/aiAdminApi';
import { aiError } from '../model/contracts';
import { AiProviderWorkspace } from './AiMetadataPages';

const number = (n: number | null) => (n === null ? 'Chưa có số liệu' : n.toLocaleString('vi-VN'));

export function AiStatisticsPage() {
  return <AiProviderWorkspace initialTab="statistics" />;
}

export function AiEngagementModelsPage() {
  return <AiProviderWorkspace initialTab="engagement" />;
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
      />
      <Link className={buttonClassName('outline')} to="/admin/ai/statistics">
        Về trang thống kê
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
