import { useCallback } from 'react';
import { useParams } from 'react-router';
import { EntityName } from '@/features/directory';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DetailHeader, LoadingBlock, Panel } from '@/shared/ui';
import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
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
    <ManagementWorkspace
      category="Quản trị AI"
      icon="ai"
      header={
        <DetailHeader
          back={{ to: '/admin/ai/statistics', label: 'Quay lại thống kê sử dụng' }}
          title="Lượt sử dụng AI của hiệp hội"
          meta={
            tenantId ? (
              <span className="flex flex-wrap items-center gap-x-2">
                <span className="font-medium text-fg">
                  <EntityName kind="tenant" id={tenantId} />
                </span>
                <span aria-hidden="true">·</span>
                <span>Tháng dương lịch theo giờ Việt Nam. Lỗi và kết quả phân tích dùng lại không trừ lượt phân tích.</span>
              </span>
            ) : (
              'Tháng dương lịch theo giờ Việt Nam. Lỗi và kết quả phân tích dùng lại không trừ lượt phân tích.'
            )
          }
        />
      }
      feedback={<ResourceStatus {...usage} errorMessage={aiError} />}
    >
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
    </ManagementWorkspace>
  );
}
