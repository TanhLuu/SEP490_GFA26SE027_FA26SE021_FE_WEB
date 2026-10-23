import { useCallback } from 'react';
import { platformApi } from '@/features/platform';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button } from '@/shared/ui';
import { ResourceStatus } from '@/shared/ui/ManagementControls';

export function AnalysisAllowance({ tenantId }: { tenantId: string }) {
  const loader = useCallback(
    (signal: AbortSignal) => platformApi.usage(tenantId, {}, signal),
    [tenantId],
  );
  const usage = useAsyncResource(loader);
  const row = usage.data?.find((q) => q.quota.code === 'AI_ANALYSES_PER_MONTH');
  return (
    <div className="space-y-2 text-body text-fg-secondary">
      <ResourceStatus {...usage} />
      {row && row.effectiveLimit !== null ? (
        <p>
          Còn {Math.max(0, row.effectiveLimit - row.usageValue).toLocaleString('vi-VN')}/
          {row.effectiveLimit.toLocaleString('vi-VN')} lượt AI phân tích tháng này.
        </p>
      ) : null}
      <Button variant="outline" onClick={usage.reload}>
        Cập nhật lượt phân tích
      </Button>
    </div>
  );
}
