import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { ResourceView } from '@/features/community/components/CommunityUi';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, PageHeader, Pagination, Panel, StatusBadge } from '@/shared/ui';
import { b2bOwnerApi } from '../../api/b2bApi';
import type { NeedRecommendationsSummary } from '../../model/contracts';
import { NEED_TYPE_LABELS } from '../../model/b2bModel';
import { describeB2B, useOwnerScope } from '../../model/ownerScope';
import { networkingPaths } from '../../networkingPaths';

const PAGE_SIZE = 10;
const PER_NEED = 3;

/** `/business/networking/recommendations`: AI partner suggestions for every active need. */
export function RecommendationsOverviewPage() {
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
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Gợi ý B2B"
        description={`Bài đăng và đối tác phù hợp trong ${tenantName}. Hai doanh nghiệp tự quyết định kết nối.`}
      />
      <RecommendedPosts />
      <h2 className="text-heading-3">Đối tác cho bài đăng của tôi</h2>
      <ResourceView resource={overview} describe={describeB2B} loadingLabel="Đang tải gợi ý…">
        {(data) =>
          data.items.length === 0 ? (
            <Panel>
              <div className="flex flex-col items-start gap-3">
                <p className="text-body text-fg-secondary">
                  Chưa có bài đăng đang công bố trong {tenantName}. Công bố bài đăng để nhận gợi ý
                  đối tác.
                </p>
                <Link className={buttonClassName('primary')} to={networkingPaths.newNeed}>
                  Đăng bài
                </Link>
              </div>
            </Panel>
          ) : (
            <>
              <ul className="flex flex-col gap-4" aria-label="Bài đăng và đối tác được gợi ý">
                {data.items.map((summary) => (
                  <li key={summary.businessNeedId}>
                    <NeedSummary summary={summary} />
                  </li>
                ))}
              </ul>
              <Pagination
                page={data.page}
                totalPages={Math.max(1, Math.ceil(data.totalCount / data.pageSize))}
                totalCount={data.totalCount}
                disabled={overview.status === 'loading'}
                onPageChange={setPage}
              />
            </>
          )
        }
      </ResourceView>
    </div>
  );
}

function NeedSummary({ summary }: { summary: NeedRecommendationsSummary }) {
  const list = summary.recommendations;
  const best = list.items[0]?.lexicalScore ?? 0;
  return (
    <Panel
      title={summary.title}
      description={
        NEED_TYPE_LABELS[summary.needType as keyof typeof NEED_TYPE_LABELS] ?? summary.needType
      }
      actions={
        <Link
          className={buttonClassName('secondary')}
          to={networkingPaths.myNeed(summary.businessNeedId)}
        >
          Xem tất cả gợi ý
        </Link>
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
              <li
                key={item.companyId}
                className="flex flex-wrap items-center justify-between gap-2"
              >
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
                <span className="text-caption text-fg-secondary">
                  Điểm gợi ý:{' '}
                  {item.scoreKind === 'EMBEDDING_COSINE'
                    ? Math.round(item.lexicalScore * 100)
                    : best > 0
                      ? Math.round((item.lexicalScore / best) * 100)
                      : 0}
                  %
                </span>
              </li>
            ))}
          </ol>
        )}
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
      title="Bài đăng phù hợp"
      description="Từ kết quả matching gần nhất. Mở bài đăng để xem và tự gửi yêu cầu kết nối."
    >
      <ResourceView resource={posts} describe={describeB2B}>
        {(data) => (
          <>
            {data.items.length === 0 ? (
              <p>Chưa có bài đăng được gợi ý. Bạn vẫn có thể tìm bài trong mục Bài đăng B2B.</p>
            ) : (
              <ul className="divide-y divide-border" aria-label="Bài đăng phù hợp">
                {data.items.map((post) => (
                  <li key={post.businessNeedId} className="py-3">
                    <Link
                      className="text-primary hover:underline"
                      to={networkingPaths.need(post.businessNeedId)}
                    >
                      {post.title}
                    </Link>
                    <p className="text-caption text-fg-secondary">
                      {post.companyName} · {NEED_TYPE_LABELS[post.needType]}
                    </p>
                    <p className="text-body line-clamp-2">{post.description}</p>
                  </li>
                ))}
              </ul>
            )}
            <Pagination
              page={data.page}
              totalPages={Math.max(1, Math.ceil(data.totalCount / data.pageSize))}
              totalCount={data.totalCount}
              disabled={posts.status === 'loading'}
              onPageChange={setPage}
            />
          </>
        )}
      </ResourceView>
    </Panel>
  );
}
