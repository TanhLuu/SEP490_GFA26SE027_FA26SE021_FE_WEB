import { useCallback } from 'react';
import { Link } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Alert, ErrorBlock, LoadingBlock, Panel } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { supportRoutingApi } from '../api/supportRoutingApi';
import { supportActionHref } from '../model/supportRouting';

export function SupportRelatedContext({
  requestId,
  inboxTenantId,
}: {
  requestId: string;
  inboxTenantId?: string;
}) {
  const load = useCallback(
    (signal: AbortSignal) => supportRoutingApi.context(requestId, inboxTenantId, signal),
    [requestId, inboxTenantId],
  );
  const resource = useAsyncResource(load);
  const data = resource.data;
  return (
    <Panel title="Vấn đề và dữ liệu liên quan">
      {resource.status === 'error' ? (
        <ErrorBlock error={resource.error} onRetry={resource.reload} />
      ) : !data ? (
        <LoadingBlock rows={2} />
      ) : (
        <div className="space-y-3">
          <p className="font-medium">{data.categoryLabel}</p>
          <p className="text-caption text-fg-secondary">
            {data.channel === 'BUSINESS_TO_AA'
              ? 'Doanh nghiệp → Hiệp hội'
              : data.channel === 'AA_TO_SA'
                ? 'Hiệp hội → BizConnect'
                : 'Doanh nghiệp → BizConnect'}
          </p>
          {data.sourceScreen ? <p>Màn hình phát sinh: {data.sourceScreen}</p> : null}
          {data.occurredAt ? <p>Thời điểm gặp vấn đề: {formatDateTime(data.occurredAt)}</p> : null}
          {data.actions.map((action) => {
            const href = supportActionHref(action, data.channel, inboxTenantId ? 'AA' : 'SA');
            return href ? (
              <p key={action.code}>
                <Link
                  className="text-primary underline"
                  to={href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {action.label}
                </Link>
              </p>
            ) : null;
          })}
          {data.actions.length === 0 ? (
            <Alert>
              Yêu cầu chưa gắn bản ghi cụ thể. Xem mô tả hoặc yêu cầu người gửi bổ sung thông tin.
            </Alert>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
