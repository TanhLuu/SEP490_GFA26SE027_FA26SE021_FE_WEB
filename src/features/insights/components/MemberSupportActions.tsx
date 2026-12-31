import { useEffect, useRef } from 'react';
import { useAuth } from '@/core/auth';
import { Alert, Button, Icon } from '@/shared/ui';
import type { EngagementDashboardRow } from '../model/contracts';
import { useEngagementNarrative } from '../model/useEngagementNarrative';

export function MemberSupportActions({
  tenantId,
  item,
  onUpdated,
}: {
  tenantId: string;
  item: EngagementDashboardRow;
  onUpdated: () => void;
}) {
  const { account } = useAuth();
  return account ? (
    <AssessmentAction
      key={`${account.id}:${tenantId}:${item.companyId}:${item.membershipId}:${item.analysisVersion ?? 'member-support-v2'}`}
      accountId={account.id}
      tenantId={tenantId}
      item={item}
      onUpdated={onUpdated}
    />
  ) : null;
}
function AssessmentAction({
  accountId,
  tenantId,
  item,
  onUpdated,
}: {
  accountId: string;
  tenantId: string;
  item: EngagementDashboardRow;
  onUpdated: () => void;
}) {
  const analysis = useEngagementNarrative(
    accountId,
    tenantId,
    item.companyId,
    `member-support-v2:${item.membershipId}:${item.analysisVersion ?? 'new'}`,
  );
  const announced = useRef<string | null>(null);
  useEffect(() => {
    const result = analysis.result;
    if (
      result &&
      result.analysisId !== item.recommendation?.analysisId &&
      announced.current !== result.analysisId
    ) {
      announced.current = result.analysisId;
      onUpdated();
    }
  }, [analysis.result, item.recommendation?.analysisId, onUpdated]);
  const result = analysis.result ?? item.recommendation;
  return (
    <div className="min-w-56 space-y-2 text-fg-secondary">
      {result?.source === 'AI' ? (
        <ul className="list-disc space-y-1.5 pl-4 text-sm text-fg">
          {(result.assessment?.suggestedActions ?? result.rationaleText.split('\n')).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      ) : (
        <p className="text-caption text-fg-muted">Chưa có gợi ý hỗ trợ.</p>
      )}
      <Button
        variant="primary-outline"
        className="mt-1"
        loading={analysis.pending && !analysis.checking}
        disabled={!item.canExplain || (analysis.pending && !analysis.checking)}
        // The server refreshes this member's figures before queuing the AI, so show them right away.
        onClick={() => void analysis.explain().then(onUpdated)}
      >
        {analysis.pending && !analysis.checking ? null : (
          <Icon name="sparkles" className="h-4 w-4" />
        )}
        AI phân tích
      </Button>
      {analysis.pending && !analysis.error ? (
        <p role="status" className="text-caption text-fg-muted">
          Đang phân tích…
        </p>
      ) : null}
      {analysis.error ? <Alert tone="danger">{analysis.error}</Alert> : null}
      <p className="text-caption text-fg-muted">Tạo bản phân tích AI mới dùng hạn mức của gói.</p>
    </div>
  );
}
