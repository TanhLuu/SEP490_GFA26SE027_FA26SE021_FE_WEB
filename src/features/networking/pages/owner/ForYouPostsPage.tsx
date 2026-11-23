import { RelatedPost } from '../../components/RelatedPost';
import { TradeConditions } from '../../components/TradeConditions';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { ResourceView } from '@/features/community';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, PageHeader, Pagination, Panel, StatusBadge } from '@/shared/ui';
import { b2bOwnerApi, recommendationExplanationPath } from '../../api/b2bApi';
import type { NeedRecommendationsSummary } from '../../model/contracts';
import { NEED_TYPE_LABELS } from '../../model/b2bModel';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { networkingPaths } from '../../networkingPaths';
import { PostNavigation } from '../../components/PostNavigation';
import { RecommendationExplanation } from '../../components/RecommendationExplanation';
import { RecommendationScore } from '../../components/RecommendationScore';
import { BASIC_RANKING, matchingAssessment } from '../../model/recommendationAssessment';
import { BusinessWorkspaceHero } from '@/shared/ui/BusinessWorkspaceHero';

const PAGE_SIZE = 10;
const PER_NEED = 3;

/** Suggestions belong to the post workspace, scoped to the selected association. */
export function ForYouPostsPage() {
  const { companyId, tenantId, tenantName } = useOwnerScope();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.recommendationOverview(
        companyId,
        tenantId,
        { page, pageSize: PAGE_SIZE, perNeed: PER_NEED },
        signal,
      ),
    [companyId, tenantId, page],
  );
  const overview = useAsyncResource(loader);
  return (
    <div className="biz-trade-page biz-trade-posts flex flex-col gap-6">
      <BusinessWorkspaceHero icon="sparkles" label="Gợi ý giao thương">
        <PageHeader
          title="Bài đăng B2B"
          description={`Khám phá bài mua, bán và tìm đối tác trong ${tenantName}.`}
          actions={
            <Link className={buttonClassName('primary')} to={networkingPaths.newNeed}>
              Đăng bài
            </Link>
          }
        />
      </BusinessWorkspaceHero>
      <PostNavigation />
      <RecommendedPosts />
      <section aria-labelledby="own-matching-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="own-matching-heading" className="text-title text-fg">
            Đối tác cho bài của tôi
          </h2>
          <p className="mt-1 text-body text-fg-secondary">
            Kết quả AI matching theo từng bài đang công bố. Mở bài để xem lý do phù hợp và chọn đối
            tác.
          </p>
        </div>
        <ResourceView resource={overview} describe={describeB2B} loadingLabel="Đang tải gợi ý…">
          {(data) =>
            data.items.length === 0 ? (
              <Panel>
                <div className="flex flex-col items-start gap-3">
                  <p className="text-body text-fg-secondary">
                    Chưa có bài đang công bố trong {tenantName}. Đăng bài hoặc công bố bản nháp để
                    nhận gợi ý đối tác.
                  </p>
                  <Link className={buttonClassName('outline')} to={networkingPaths.myNeeds}>
                    Xem bài của tôi
                  </Link>
                  <Link className={buttonClassName('primary')} to={networkingPaths.newNeed}>
                    Đăng bài
                  </Link>
                </div>
              </Panel>
            ) : (
              <>
                <ul
                  className={`grid gap-4 ${data.items.length > 1 ? 'md:grid-cols-2' : ''}`}
                  aria-label="Bài đăng và đối tác được gợi ý"
                >
                  {data.items.map((summary) => (
                    <li key={summary.businessNeedId}>
                      <NeedSummary summary={summary} />
                    </li>
                  ))}
                </ul>
                {data.totalCount > data.pageSize ? (
                  <Pagination
                    page={data.page}
                    totalPages={Math.max(1, Math.ceil(data.totalCount / data.pageSize))}
                    totalCount={data.totalCount}
                    disabled={overview.status === 'loading'}
                    onPageChange={setPage}
                  />
                ) : null}
              </>
            )
          }
        </ResourceView>
      </section>
    </div>
  );
}

function NeedSummary({ summary }: { summary: NeedRecommendationsSummary }) {
  const list = summary.recommendations;
  const { companyId, tenantId } = useOwnerScope();
  return (
    <Panel
      title={summary.title}
      description={
        NEED_TYPE_LABELS[summary.needType as keyof typeof NEED_TYPE_LABELS] ?? summary.needType
      }
    >
      <div className="flex flex-col gap-3">
        {summary.newCount > 0 ? (
          <StatusBadge label={`${summary.newCount} đối tác mới`} tone="info" />
        ) : null}
        {list.status === 'PENDING' ? (
          <p className="text-body text-fg-secondary">
            Hệ thống đang chuẩn bị gợi ý cho bài đăng này.
          </p>
        ) : list.items.length === 0 ? (
          <p className="text-body text-fg-secondary">
            Chưa tìm thấy doanh nghiệp phù hợp. Thử bổ sung từ khóa về sản phẩm, dịch vụ hoặc ngành
            nghề trong mô tả.
          </p>
        ) : (
          <ol className="flex flex-col gap-2" aria-label={`Gợi ý cho ${summary.title}`}>
            {list.items.map((item) => (
              <li key={item.companyId} className="flex flex-col gap-2">
                <span className="flex items-center gap-2">
                  <span>{item.rank}.</span>
                  <Link
                    className="text-primary hover:underline"
                    to={networkingPaths.company(item.companyId)}
                  >
                    {item.displayName}
                  </Link>
                  {item.isNew ? <StatusBadge label="Mới" tone="info" /> : null}
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <RecommendationScore item={item} />
                  <span className="text-caption text-fg-secondary">Thứ hạng: {item.rank}</span>
                </div>
                <RelatedPost item={item} />
                <TradeConditions conditions={item.conditions} />
                <RecommendationExplanation
                  tenantId={tenantId}
                  path={recommendationExplanationPath(
                    companyId,
                    summary.businessNeedId,
                    item.companyId,
                  )}
                  snapshot={JSON.stringify([
                    list.generatedAt,
                    item.scoreKind,
                    item.lexicalScore,
                    item.description,
                    item.rank,
                    item.relatedPost,
                  ])}
                  fallback={matchingAssessment(item)}
                  enabled={!list.refreshing}
                />
              </li>
            ))}
          </ol>
        )}
        <Link
          className={buttonClassName('outline')}
          to={`${networkingPaths.myNeed(summary.businessNeedId)}#partners`}
        >
          Xem đối tác phù hợp
        </Link>
        {list.lastErrorCode ? (
          <p className="text-caption text-fg-secondary">
            Chưa cập nhật được gợi ý. Mở bài để thử lại.
          </p>
        ) : null}
        {list.rankingMethod === BASIC_RANKING && list.items.length > 0 ? (
          <p className="text-caption text-fg-secondary">Gợi ý cơ bản khi trợ lý AI tạm ngưng.</p>
        ) : null}
        {list.refreshing && list.status === 'READY' ? (
          <p className="text-caption text-fg-secondary">Đang cập nhật gợi ý mới…</p>
        ) : null}
      </div>
    </Panel>
  );
}

function RecommendedPosts() {
  const { companyId, tenantId } = useOwnerScope();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) =>
      b2bOwnerApi.recommendedPosts(companyId, tenantId, { page, pageSize: PAGE_SIZE }, signal),
    [companyId, tenantId, page],
  );
  const posts = useAsyncResource(loader);
  return (
    <Panel
      title="Bài đăng dành cho bạn"
      description="Các bài đăng mà doanh nghiệp bạn được gợi ý làm đối tác. Bạn có thể xem bài và chủ động kết nối."
    >
      <ResourceView resource={posts} describe={describeB2B}>
        {(data) => (
          <>
            {data.items.length === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-body text-fg-secondary">
                  Chưa có bài đăng dành cho bạn trong hiệp hội này.
                </p>
                <Link className={buttonClassName('outline')} to={networkingPaths.needs}>
                  Khám phá bài đăng
                </Link>
              </div>
            ) : (
              <ul
                className={`grid gap-4 ${data.items.length > 1 ? 'md:grid-cols-2' : ''}`}
                aria-label="Bài đăng dành cho bạn"
              >
                {data.items.map((post) => (
                  <li
                    key={post.businessNeedId}
                    className="flex flex-col items-start gap-3 rounded-xl border border-border p-4"
                  >
                    <StatusBadge label={NEED_TYPE_LABELS[post.needType]} tone="info" />
                    <Link
                      className="text-body-lg font-semibold text-fg hover:text-primary hover:underline"
                      to={networkingPaths.need(post.businessNeedId)}
                    >
                      {post.title}
                    </Link>
                    <p className="text-caption text-fg-secondary">
                      {post.companyName} · {NEED_TYPE_LABELS[post.needType]}
                    </p>
                    <p className="line-clamp-2 text-body text-fg-secondary">{post.description}</p>
                    <Link
                      className={buttonClassName('outline')}
                      to={networkingPaths.need(post.businessNeedId)}
                    >
                      Xem bài đăng
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {data.totalCount > data.pageSize ? (
              <Pagination
                page={data.page}
                totalPages={Math.max(1, Math.ceil(data.totalCount / data.pageSize))}
                totalCount={data.totalCount}
                disabled={posts.status === 'loading'}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </ResourceView>
    </Panel>
  );
}
