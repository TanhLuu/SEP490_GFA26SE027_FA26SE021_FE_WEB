import { NewsCard } from '../components/ParticipationCards';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { PageHeader, Panel } from '@/shared/ui';
import { contentApi } from '../api/contentApi';
import { communityRead } from '../api/communityHttp';
import type { CategoryResponse, ContentQuery } from '../model/contracts';
import { ArticleFilters } from '../components/ArticleFilters';
import { ArticleReadReceipt } from '../components/ArticleReadReceipt';
import { communityMemberPaths } from '../communityPaths';
import { PagedList, ResourceView, When } from '../components/CommunityUi';
import type { CommunityErrorCopy } from '../model/communityErrors';
import { useBusinessCommunity } from '../model/scopeContext';
import { ArticleBody } from '../components/ArticleBody';
import { CommunityPageHero } from '../components/CommunityPageHero';

const READER_ERRORS: CommunityErrorCopy = {
  notFound: 'Bài viết không tồn tại hoặc không hiển thị với doanh nghiệp của bạn.',
  forbidden: 'Doanh nghiệp chưa có quyền đọc tin tức của hiệp hội này.',
};

/** `/business/community/news`: only what the Backend feed returns for this reader. */
export function NewsFeedPage() {
  const { current } = useBusinessCommunity();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Omit<ContentQuery, 'page' | 'pageSize'>>({});
  const categoryLoader = useCallback(
    (signal: AbortSignal) =>
      communityRead<CategoryResponse[]>(current.tenantId, '/content/feed/categories', signal),
    [current.tenantId],
  );
  const categories = useAsyncResource(categoryLoader);
  const loader = useCallback(
    (signal: AbortSignal) =>
      contentApi.feed(current.tenantId, { ...filters, page, pageSize: 10 }, signal),
    [current.tenantId, page, filters],
  );
  const feed = useAsyncResource(loader);
  return (
    <div className="biz-community-page biz-community-news flex flex-col gap-6">
      <CommunityPageHero icon="layout" label="Tin tức hiệp hội">
        <PageHeader
          title="Tin tức"
          description="Bài viết hiệp hội đã xuất bản và cho phép doanh nghiệp của bạn đọc."
          breadcrumbs={[
            { label: 'Cộng đồng', to: communityMemberPaths.home },
            { label: 'Tin tức' },
          ]}
        />
      </CommunityPageHero>
      <Panel title="Tìm tin tức">
        <ArticleFilters
          categories={categories.data ?? []}
          onApply={(query) => {
            setFilters(query);
            setPage(1);
          }}
        />
      </Panel>
      <Panel flush>
        <ResourceView resource={feed} errorCopy={READER_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={feed.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'layout',
                title: 'Chưa có tin tức',
                description:
                  'Khi hiệp hội xuất bản bài viết dành cho doanh nghiệp của bạn, bài viết sẽ xuất hiện tại đây.',
              }}
            >
              {(items) => (
                <div className="grid gap-4 p-5 md:grid-cols-2">
                  {items.map((article) => (
                    <NewsCard key={article.articleId} article={article} />
                  ))}
                </div>
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

/** `/business/community/news/:articleId`. */
export function NewsArticlePage() {
  const { articleId = '' } = useParams();
  const [params] = useSearchParams();
  const { current, associations, select } = useBusinessCommunity();
  const requestedTenant = params.get('tenantId');
  const tenantId = requestedTenant || current.tenantId;
  useEffect(() => {
    if (
      requestedTenant &&
      requestedTenant !== current.tenantId &&
      associations.some((a) => a.tenantId === requestedTenant)
    )
      select(requestedTenant);
  }, [requestedTenant, current.tenantId, associations, select]);
  const loader = useCallback(
    (signal: AbortSignal) => contentApi.feedArticle(tenantId, articleId, signal),
    [tenantId, articleId],
  );
  const article = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <ResourceView resource={article} errorCopy={READER_ERRORS}>
        {(data) => (
          <>
            <PageHeader
              title={data.title}
              description={
                <>
                  <When value={data.publishedAt} />
                  {data.category ? ` · ${data.category.name}` : ''}
                </>
              }
              breadcrumbs={[
                { label: 'Cộng đồng', to: communityMemberPaths.home },
                { label: 'Tin tức', to: communityMemberPaths.news },
                { label: data.title },
              ]}
            />
            <ArticleReadReceipt tenantId={data.tenantId} articleId={data.articleId} />
            <ArticleBody article={data} />
          </>
        )}
      </ResourceView>
      <Link className="text-primary underline" to={communityMemberPaths.news}>
        Về danh sách tin tức
      </Link>
    </div>
  );
}
