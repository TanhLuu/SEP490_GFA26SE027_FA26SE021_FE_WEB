import { useAuth } from '@/core/auth';
import { EntityName } from '@/features/directory/components/DisplayNames';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { PagedList, ResourceView, When } from '@/features/community/components/CommunityUi';
import { useCommunityAuthority } from '@/features/community/model/scopeContext';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, PageHeader, Panel, SelectField, StatusBadge } from '@/shared/ui';
import { insightsApi } from '../api/insightsApi';
import { PeriodControls } from '../components/InsightsUi';
import { EngagementPolicyPanel } from '../components/EngagementPolicyPanel';
import {
  RISK_LEVELS,
  type EngagementPolicy,
  type EngagementRiskProjection,
  type RiskLevel,
  type SignalContribution,
  type SignalDefinition,
} from '../model/contracts';
import { insightsErrorMessage, riskLabel } from '../model/insightsModel';
import { insightsPaths } from '../insightsPaths';
import { usePeriod } from '../model/usePeriod';
import { useEngagementNarrative } from '../model/useEngagementNarrative';
import { ReportBlock } from './ReportPages';

const ANALYZE_RESULT: Record<string, string> = {
  APPLIED: 'Đã cập nhật kết quả tính mới.',
  REPLAY: 'Kết quả không đổi so với lần tính trước.',
  STALE: 'Đã có kết quả mới hơn; danh sách hiển thị kết quả mới nhất.',
};

const describe = (error: unknown) => insightsErrorMessage(error);

/**
 * `/association/insights/engagement`: latest engagement-risk projection per member company. Score,
 * level and thresholds come from the Backend policy (the association's own or the platform default);
 * nothing is recalculated here. Analysis is decision support only.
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
  const configLoader = useCallback(
    async (signal: AbortSignal) => {
      const scope = { type: 'tenant' as const, tenantId };
      const [policy, signals] = await Promise.all([
        insightsApi.policy(scope, signal),
        insightsApi.signals(scope, signal),
      ]);
      return { policy, signals };
    },
    [tenantId],
  );
  const config = useAsyncResource(configLoader);
  const [saved, setSaved] = useState<EngagementPolicy | null>(null);
  const policy = saved ?? config.data?.policy ?? null;
  const names = new Map((config.data?.signals ?? []).map((s) => [s.code, s]));
  const { range, period, apply } = usePeriod();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Điểm hoạt động hội viên"
        description={
          policy
            ? `Hoạt động trong 30 ngày gần nhất: cao từ ${policy.lowThreshold}, trung bình từ ${policy.mediumThreshold} đến dưới ${policy.lowThreshold}. Điểm chỉ để tham khảo, không phải dự đoán rời hiệp hội.`
            : 'Điểm hoạt động trong 30 ngày gần nhất. Tình trạng gia hạn gói được theo dõi riêng, không trừ điểm.'
        }
        breadcrumbs={[
          { label: 'Báo cáo', to: insightsPaths.dashboard },
          { label: 'Điểm hoạt động' },
        ]}
      />
      <Panel flush>
        <div className="max-w-xs p-5 pb-0">
          <SelectField
            label="Mức hoạt động"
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
                description: 'Kết quả xuất hiện sau khi hệ thống tính điểm hoạt động cho hội viên.',
              }}
            >
              {(items) => (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <RiskRow
                      key={item.engagementRiskProjectionId}
                      item={item}
                      signals={names}
                      onAnalyzed={risks.reload}
                    />
                  ))}
                </ul>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
      <ResourceView resource={config} describe={describe}>
        {(data) => (
          <EngagementPolicyPanel
            key={`${data.policy.version}:${data.policy.inherited}`}
            scope={{ type: 'tenant', tenantId }}
            policy={saved ?? data.policy}
            signals={data.signals}
            onSaved={setSaved}
          />
        )}
      </ResourceView>
      <Panel
        title="Điểm hoạt động theo kỳ"
        description="Kết quả tính gần nhất của từng doanh nghiệp có thời điểm tính trong kỳ; không cộng dồn, không có kỳ trước."
      >
        <div className="flex flex-col gap-4">
          <PeriodControls from={range.from} to={range.to} onApply={apply} />
          <ReportBlock tenantId={tenantId} code="ENGAGEMENT" period={period} />
        </div>
      </Panel>
    </div>
  );
}

/** Discard malformed contribution data without substituting invented measurements. */
function contributionsOf(item: EngagementRiskProjection): SignalContribution[] {
  if (!item.contributionsJson) return [];
  try {
    const parsed: unknown = JSON.parse(item.contributionsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is SignalContribution => {
      if (!entry || typeof entry !== 'object') return false;
      const value = entry as Record<string, unknown>;
      return (
        typeof value.code === 'string' &&
        typeof value.value === 'number' &&
        Number.isFinite(value.value) &&
        typeof value.points === 'number' &&
        Number.isFinite(value.points) &&
        typeof value.available === 'boolean'
      );
    });
  } catch {
    return [];
  }
}

const RENEWAL = {
  ACTIVE: { label: 'Còn hiệu lực', tone: 'success' },
  EXPIRING: { label: 'Sắp hết hạn', tone: 'warning' },
  EXPIRED: { label: 'Đã hết hạn', tone: 'danger' },
  NONE: { label: 'Chưa có gói', tone: 'neutral' },
} as const;

function RiskRow({
  item,
  signals,
  onAnalyzed,
}: {
  item: EngagementRiskProjection;
  signals: Map<string, SignalDefinition>;
  onAnalyzed: () => void;
}) {
  const contributions = contributionsOf(item);
  const scorable =
    item.score !== null && Number.isFinite(item.score) && item.riskLevel !== 'UNKNOWN';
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
            <EntityName kind="membership" id={item.membershipId} />
          </p>
          <p className="text-body font-semibold text-fg" aria-label="Điểm hoạt động 30 ngày">
            Điểm hoạt động 30 ngày:{' '}
            {scorable && item.score !== null
              ? `${item.score.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}/100`
              : '—'}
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
      {contributions.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Chi tiết tiêu chí hoạt động">
          {contributions.map((c) => (
            <li
              key={c.code}
              className="rounded-pill bg-subtle px-3 py-1 text-caption text-fg-secondary"
            >
              {signals.get(c.code)?.name ?? 'Tiêu chí hoạt động'}:{' '}
              {c.available
                ? `${c.value.toLocaleString('vi-VN')} (+${c.points.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} điểm)`
                : 'Không áp dụng trong kỳ'}
            </li>
          ))}
        </ul>
      ) : item.explanationSummary ? (
        <p className="whitespace-pre-line text-body text-fg-secondary">{item.explanationSummary}</p>
      ) : null}
      <p className="text-caption text-fg-secondary">
        {scorable
          ? `Điểm được quy đổi theo ${item.availablePoints.toLocaleString('vi-VN')} điểm tối đa của các tiêu chí áp dụng.`
          : 'Chưa đủ dữ liệu hoạt động để đánh giá. Đăng nhập đơn thuần chưa đủ để xếp mức hoạt động.'}
        {item.highRiskNotifiedAt ? ' · Đã thông báo cho quản trị hiệp hội' : ''}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-body" aria-label="Tình trạng gói">
        <span>Tình trạng gói:</span>
        <StatusBadge {...RENEWAL[item.renewalStatus]} />
        {item.membershipEndsAt ? (
          <span className="text-caption text-fg-secondary">
            Hết hạn <When value={item.membershipEndsAt} />
          </span>
        ) : null}
        {item.renewed ? (
          <span className="text-caption text-fg-secondary">Đã mua kỳ tiếp theo</span>
        ) : null}
        <span className="text-caption text-fg-secondary">Không ảnh hưởng điểm hoạt động.</span>
      </div>
      <EngagementNarrative
        key={`${tenantId}:${item.companyId}`}
        tenantId={tenantId}
        companyId={item.companyId}
        scorable={scorable}
        sourceVersion={`${item.sourceCalculatedAt}:${item.policyVersion ?? ''}`}
      />
      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}
    </li>
  );
}

function EngagementNarrative({
  tenantId,
  companyId,
  scorable,
  sourceVersion,
}: {
  tenantId: string;
  companyId: string;
  scorable: boolean;
  sourceVersion: string;
}) {
  const { account } = useAuth();
  return account ? (
    <NarrativeRequest
      key={`${account.id}:${tenantId}:${companyId}:${sourceVersion}`}
      accountId={account.id}
      tenantId={tenantId}
      companyId={companyId}
      sourceVersion={sourceVersion}
      scorable={scorable}
    />
  ) : null;
}

function NarrativeRequest({
  accountId,
  tenantId,
  companyId,
  scorable,
  sourceVersion,
}: {
  accountId: string;
  tenantId: string;
  companyId: string;
  scorable: boolean;
  sourceVersion: string;
}) {
  const analysis = useEngagementNarrative(accountId, tenantId, companyId, sourceVersion);
  return (
    <div className="flex flex-col gap-2">
      {!analysis.result ? (
        <Button
          variant="outline"
          loading={analysis.submitting}
          disabled={!scorable || (analysis.pending && !analysis.checking)}
          onClick={() => void analysis.explain()}
        >
          {analysis.checking
            ? 'Kiểm tra kết quả'
            : analysis.failed
              ? 'Thử phân tích lại'
              : 'AI giải thích kết quả'}
        </Button>
      ) : null}
      {analysis.pending && !analysis.error ? (
        <p role="status" className="text-body text-fg-secondary">
          Đang phân tích. Bạn có thể tiếp tục sử dụng trang.
        </p>
      ) : null}
      {analysis.result ? (
        <p className="whitespace-pre-wrap text-body">{analysis.result.rationaleText}</p>
      ) : null}
      {analysis.error ? <Alert tone="danger">{analysis.error}</Alert> : null}
    </div>
  );
}
