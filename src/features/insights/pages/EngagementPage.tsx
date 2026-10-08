import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { PagedList, ResourceView, When } from '@/features/community/components/CommunityUi';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageHeader, Panel, SelectField, StatusBadge } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import { PeriodControls } from '../components/InsightsUi';
import { RISK_LEVELS, type EngagementRiskProjection, type RiskLevel } from '../model/contracts';
import { insightsErrorMessage, riskLabel } from '../model/insightsModel';
import { insightsPaths } from '../insightsPaths';
import { usePeriod } from '../model/usePeriod';
import { ReportBlock } from './ReportPages';

const ANALYZE_RESULT: Record<string, string> = {
  APPLIED: 'Đã cập nhật kết quả tính mới.',
  REPLAY: 'Kết quả không đổi so với lần tính trước.',
  STALE: 'Đã có kết quả mới hơn; danh sách hiển thị kết quả mới nhất.',
};

const describe = (error: unknown) => insightsErrorMessage(error);

/**
 * `/association/insights/engagement`: latest engagement-risk projection per member company. The
 * score and level come from the Backend (0–100; LOW ≥70, MEDIUM 40–<70, HIGH <40); nothing is
 * recalculated here. Analysis is decision support only.
 */
export function EngagementPage() {
  const { tenantId } = useCommunityAuthority();
  const [query, setQuery] = useState<{ riskLevel: RiskLevel | null; page: number }>({
    riskLevel: null,
    page: 1,
  });
  const loader = useCallback(
    async (signal: AbortSignal) => {
      const result = await insightsApi.engagement(
        tenantId,
        { page: query.page, size: 20, riskLevel: query.riskLevel },
        signal,
      );
      // Map to the shared pager shape without changing any value.
      return {
        items: result.items,
        page: result.page,
        pageSize: result.size,
        totalCount: result.total,
      };
    },
    [tenantId, query],
  );
  const risks = useAsyncResource(loader);
  const { range, period, apply } = usePeriod();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Mức độ gắn kết hội viên"
        description="Điểm 0–100 do hệ thống tính cho từng doanh nghiệp: Thấp ≥ 70, Trung bình 40–dưới 70, Cao dưới 40. Kết quả chỉ để tham khảo, không tự động thay đổi tư cách hội viên."
        breadcrumbs={[
          { label: 'Báo cáo', to: insightsPaths.dashboard },
          { label: 'Mức độ gắn kết' },
        ]}
      />
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Mức rủi ro"
            value={query.riskLevel ?? ''}
            placeholder="Tất cả"
            options={RISK_LEVELS.map((value) => ({ value, label: riskLabel(value).label }))}
            onChange={(event) =>
              setQuery({ riskLevel: (event.target.value || null) as RiskLevel | null, page: 1 })
            }
          />
        </div>
        <ResourceView resource={risks} describe={describe}>
          {(data) => (
            <PagedList
              page={data}
              loading={risks.status === 'loading'}
              onPage={(page) => setQuery((current) => ({ ...current, page }))}
              empty={{
                icon: 'members',
                title: 'Chưa có kết quả đánh giá',
                description:
                  'Kết quả xuất hiện sau khi hệ thống tính mức độ gắn kết cho doanh nghiệp hội viên.',
              }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <RiskRow
                      key={item.engagementRiskProjectionId}
                      item={item}
                      onAnalyzed={risks.reload}
                    />
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <Panel
        title="Báo cáo điểm gắn kết theo kỳ"
        description="Kết quả tính gần nhất của từng doanh nghiệp có thời điểm tính trong kỳ; không cộng dồn, không có kỳ trước."
      >
        <div className="flex flex-col gap-4">
          <PeriodControls from={range.from} to={range.to} onApply={apply} />
          <ReportBlock tenantId={tenantId} code="ENGAGEMENT" period={period} />
          <Alert tone="warning">
            Xuất tệp báo cáo mức độ gắn kết hiện chưa được hệ thống hỗ trợ (yêu cầu xuất sẽ chuyển
            sang trạng thái không tạo được) — BACKEND GAP.
          </Alert>
        </div>
      </Panel>
    </div>
  );
}

function RiskRow({ item, onAnalyzed }: { item: EngagementRiskProjection; onAnalyzed: () => void }) {
  const { tenantId } = useCommunityAuthority();
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const analyze = useSubmitAction((signal) =>
    insightsApi.analyze(tenantId, item.companyId, signal),
  );
  async function run() {
    setNotice(null);
    const outcome = await analyze.run();
    if (outcome.status === 'success') {
      setNotice({
        tone: 'success',
        text: ANALYZE_RESULT[outcome.value.status] ?? outcome.value.status,
      });
      onAnalyzed();
    } else if (outcome.status === 'error') {
      setNotice({ tone: 'danger', text: insightsErrorMessage(outcome.error) });
    }
  }
  return (
    <li className="flex flex-col gap-2 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-body-lg font-semibold text-fg">
            Điểm {item.score.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}/100
          </p>
          <p className="text-caption text-fg-secondary">
            Tính lúc <When value={item.sourceCalculatedAt} />
            {item.membershipId ? (
              <>
                {' '}
                ·{' '}
                <Link
                  className="text-primary underline"
                  to={`/association/memberships/${encodeURIComponent(item.membershipId)}`}
                >
                  Xem hội viên
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <StatusBadge {...riskLabel(item.riskLevel)} />
        <Button variant="outline" loading={analyze.pending} onClick={() => void run()}>
          Tính lại
        </Button>
      </div>
      {item.explanationSummary ? (
        <p className="whitespace-pre-line text-body text-fg-secondary">{item.explanationSummary}</p>
      ) : null}
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
    </li>
  );
}
