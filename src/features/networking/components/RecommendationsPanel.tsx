import { RelatedPost } from './RelatedPost';
import { TradeConditions } from './TradeConditions';
import { SupplyPlan } from './SupplyPlan';
import { recommendationCardId } from '../model/supplyPlan';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { HUBS, useHubEvent } from '@/core/realtime';
import { RecommendationExplanation } from './RecommendationExplanation';
import { RecommendationScore } from './RecommendationScore';
import {
  BASIC_RANKING,
  basicRankingNotice,
  matchingAssessment,
} from '../model/recommendationAssessment';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, Panel, StatusBadge } from '@/shared/ui';
import type {
  StoredCompanyRecommendationView,
  StoredRecommendationsView,
} from '../model/contracts';
import { b2bCodeMessage, b2bErrorMessage } from '../model/b2bModel';

/** While the first list is prepared or a newer one is computed, re-read every 15 s (bounded). */
const POLL_MS = 15_000;
const MAX_POLLS = 20;

interface RecommendationsPanelProps {
  explanation?: { tenantId: string; path: (companyId: string) => `/api/${string}` };
  title: string;
  description: string;
  /** Why suggestions are unavailable right now (e.g. the need is not ACTIVE); null when allowed. */
  unavailableReason: string | null;
  /** Stored list (no AI call). Must be referentially stable (useCallback). */
  load: (signal: AbortSignal) => Promise<StoredRecommendationsView>;
  /** Recompute now through the AI Service; the stored list is re-read afterwards. */
  refresh: (signal: AbortSignal) => Promise<unknown>;
  /** Optional link to a recommended company's profile. */
  companyHref?: (companyId: string) => string;
  /** Need lists only: hide / bring back a suggested partner. */
  onDismiss?: (companyId: string) => Promise<unknown>;
  onRestore?: (companyId: string) => Promise<unknown>;
  /** Need lists only: the owner has seen the new suggestions. */
  onSeen?: (companyIds: string[]) => Promise<unknown>;
  /** Extra controls shown above the results (e.g. the association to search in). */
  children?: ReactNode;
  /** Business Owner company: the list re-reads as soon as the hub announces new suggestions. */
  realtimeCompanyId?: string;
}

/**
 * Stored partner rankings from the AI Service, kept current by the Backend and rechecked for
 * eligibility. Visible cards load their explanation automatically without blocking the list.
 */
export function RecommendationsPanel(props: RecommendationsPanelProps) {
  const { title, description, unavailableReason, children } = props;
  if (unavailableReason !== null)
    return (
      <Panel title={title} description={description}>
        <div className="flex flex-col gap-4">
          {children}
          <Alert tone="info">{unavailableReason}</Alert>
        </div>
      </Panel>
    );
  return <StoredRecommendations {...props} />;
}

function StoredRecommendations({
  title,
  description,
  explanation,
  load,
  refresh,
  companyHref,
  onDismiss,
  onRestore,
  onSeen,
  children,
  realtimeCompanyId,
}: RecommendationsPanelProps) {
  const list = useAsyncResource(load);
  const { reload } = list;
  useHubEvent(
    HUBS.b2bMessages,
    'RecommendationsUpdated',
    () => reload(),
    realtimeCompanyId
      ? {
          join: { method: 'SubscribeRecommendations', args: [realtimeCompanyId] },
          leave: { method: 'UnsubscribeRecommendations', args: [realtimeCompanyId] },
        }
      : {},
    realtimeCompanyId ?? 'none',
  );
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState<StoredCompanyRecommendationView | null>(null);
  const recompute = useSubmitAction((signal: AbortSignal) => refresh(signal));
  const feedback = useSubmitAction(
    (_signal: AbortSignal, action: 'dismiss' | 'restore', companyId: string) =>
      (action === 'dismiss' ? onDismiss : onRestore)?.(companyId) ?? Promise.resolve(),
  );
  const polls = useRef(0);
  const seenReported = useRef(new Set<string>());
  const data = list.data;
  const waiting = !!data && (data.status === 'PENDING' || data.refreshing);

  useEffect(() => {
    if (!waiting || polls.current >= MAX_POLLS) return;
    const timer = setTimeout(() => {
      polls.current += 1;
      reload();
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [waiting, data, reload]);

  // Badges stay on this screen; the Backend only stops counting them as new.
  useEffect(() => {
    if (!onSeen || !data) return;
    const ids = data.items
      .filter((item) => item.isNew && !seenReported.current.has(item.companyId))
      .map((item) => item.companyId);
    if (!ids.length) return;
    ids.forEach((id) => seenReported.current.add(id));
    void onSeen(ids).catch(() => {
      ids.forEach((id) => seenReported.current.delete(id));
    });
  }, [data, onSeen]);

  async function recomputeNow() {
    setError(null);
    const outcome = await recompute.run();
    if (outcome.status === 'error') setError(b2bErrorMessage(outcome.error));
    if (outcome.status === 'success') {
      polls.current = 0;
      reload();
    }
  }

  async function dismiss(item: StoredCompanyRecommendationView) {
    setError(null);
    const outcome = await feedback.run('dismiss', item.companyId);
    if (outcome.status === 'error') return setError(b2bErrorMessage(outcome.error));
    if (outcome.status !== 'success') return;
    setHidden(item);
    if (data)
      list.setData(() => ({
        ...data,
        refreshing: true,
        items: data.items.filter((x) => x.companyId !== item.companyId),
      }));
    polls.current = 0;
    // The plan is recomputed without the hidden partner on the next read.
    reload();
  }

  async function restore() {
    if (!hidden) return;
    const outcome = await feedback.run('restore', hidden.companyId);
    if (outcome.status === 'error') return setError(b2bErrorMessage(outcome.error));
    if (outcome.status !== 'success') return;
    setHidden(null);
    polls.current = 0;
    reload();
  }

  const items = data?.items ?? [];
  return (
    <Panel
      title={title}
      description={description}
      actions={
        <Button
          variant="secondary"
          disabled={recompute.pending || !data}
          onClick={() => void recomputeNow()}
        >
          {recompute.pending ? 'Đang tìm…' : 'Làm mới gợi ý'}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        {list.status === 'error' ? (
          <Alert tone="danger">{b2bErrorMessage(list.error)}</Alert>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {!data && list.status === 'loading' ? (
          <p className="text-body text-fg-secondary">Đang tải gợi ý…</p>
        ) : null}
        {data?.status === 'PENDING' ? (
          <Alert tone="info">
            Hệ thống đang chuẩn bị gợi ý đối tác cho nội dung này và sẽ tự cập nhật. Bạn cũng có thể
            bấm “Làm mới gợi ý”.
          </Alert>
        ) : null}
        {data?.lastErrorCode ? (
          <Alert tone="warning">
            {b2bCodeMessage(data.lastErrorCode)}
            {items.length > 0 ? ' Đang hiển thị gợi ý gần nhất còn hợp lệ.' : ''}
          </Alert>
        ) : null}
        {data?.rankingMethod === BASIC_RANKING && items.length > 0 ? (
          <Alert tone="info">{basicRankingNotice}</Alert>
        ) : null}
        {data?.status === 'READY' && data.refreshing && !data.lastErrorCode ? (
          <p className="text-caption text-fg-secondary" role="status">
            Đang cập nhật gợi ý mới…
          </p>
        ) : null}
        {hidden ? (
          <Alert
            tone="info"
            action={
              <Button variant="ghost" disabled={feedback.pending} onClick={() => void restore()}>
                Hoàn tác
              </Button>
            }
          >
            Đã ẩn {hidden.displayName} khỏi gợi ý của bài đăng này.
          </Alert>
        ) : null}
        {data?.status === 'READY' &&
        !data.refreshing &&
        !data.lastErrorCode &&
        items.length === 0 ? (
          <p className="text-body text-fg-secondary">
            Chưa tìm thấy bài đăng mua/bán đối ứng phù hợp trong hiệp hội. Bạn có thể bổ sung thông
            tin sản phẩm hoặc quay lại khi có bài đăng mới.
          </p>
        ) : null}
        {data?.status === 'READY' ? <SupplyPlan plan={data.supplyPlan} /> : null}
        {items.length > 0 ? (
          <ol className="flex flex-col gap-3" aria-label="Doanh nghiệp được gợi ý">
            {items.map((item) => (
              <li
                key={item.companyId}
                id={recommendationCardId(item.companyId)}
                className="flex flex-col gap-1 rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="flex flex-wrap items-center gap-2 text-body-lg font-semibold text-fg">
                    <span>
                      {item.rank}.{' '}
                      {companyHref ? (
                        <Link
                          className="text-primary hover:underline"
                          to={companyHref(item.companyId)}
                        >
                          {item.displayName}
                        </Link>
                      ) : (
                        item.displayName
                      )}
                    </span>
                    {item.isNew ? <StatusBadge label="Mới" tone="info" /> : null}
                  </p>
                  <span className="flex items-center gap-3">
                    <span className="text-caption text-fg-secondary">Thứ hạng: {item.rank}</span>
                    {onDismiss ? (
                      <Button
                        variant="ghost"
                        disabled={feedback.pending}
                        aria-label={`Ẩn ${item.displayName}`}
                        onClick={() => void dismiss(item)}
                      >
                        Ẩn
                      </Button>
                    ) : null}
                  </span>
                </div>
                <RelatedPost item={item} />
                <TradeConditions conditions={item.conditions} />
                <RecommendationScore item={item} />
                {explanation ? (
                  <RecommendationExplanation
                    key={`${explanation.tenantId}:${explanation.path(item.companyId)}:${data?.generatedAt}`}
                    tenantId={explanation.tenantId}
                    path={explanation.path(item.companyId)}
                    snapshot={JSON.stringify([
                      data?.generatedAt,
                      item.scoreKind,
                      item.lexicalScore,
                      item.description,
                      item.rank,
                      item.relatedPost,
                    ])}
                    fallback={matchingAssessment(item)}
                    enabled={!data?.refreshing}
                  />
                ) : null}
                {item.description ? (
                  <p className="line-clamp-2 text-body text-fg-secondary">{item.description}</p>
                ) : null}
                {item.industries.length > 0 ? (
                  <p className="text-caption text-fg-muted">
                    {[...item.industries.map((x) => x.industryName)].join(' · ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        ) : null}
        {data?.status === 'READY' ? (
          <p className="text-caption text-fg-muted">
            Gợi ý dựa trên nội dung bài đăng và hồ sơ doanh nghiệp trong hiệp hội; tự cập nhật khi
            thông tin thay đổi
            {data.generatedAt
              ? ` (lần cập nhật: ${new Date(data.generatedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })})`
              : ''}
            . Đây là gợi ý tham khảo, hãy xem hồ sơ trước khi liên hệ.
          </p>
        ) : null}
      </div>
    </Panel>
  );
}
