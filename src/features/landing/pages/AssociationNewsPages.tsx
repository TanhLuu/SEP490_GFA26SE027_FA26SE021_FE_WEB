import { useCallback } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router';
import type { TenantSite } from '@/core/tenantSite';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, EmptyBlock, Icon } from '@/shared/ui';
import { ResourceView, PublicArticleReader } from '@/features/community';
import { portalApi } from '../api/portalApi';
import { PublicNewsCard } from '../components/PublicNewsCard';
import { publicNewsPaths } from '@/core/tenantSite';
import { publicNewsDate } from '../model/publicNews';
import { PageSeo } from '@/core/seo/PageSeo';

const PAGE_SIZE = 9;
const ERRORS = {
  notFound: 'Bài viết không còn công khai hoặc đã được gỡ.',
  unavailable: 'Chưa tải được tin tức. Vui lòng thử lại.',
};

export function AssociationNewsListPage() {
  const site = useOutletContext<TenantSite>();
  const [params, setParams] = useSearchParams();
  const parsed = Number(params.get('page') ?? 1);
  const page = Number.isSafeInteger(parsed) && parsed > 0 && parsed <= 1000000 ? parsed : 1;
  const load = useCallback(
    (signal: AbortSignal) => portalApi.articles(site.tenantId, page, PAGE_SIZE, signal),
    [site.tenantId, page],
  );
  const news = useAsyncResource(load);
  return (
    <>
      <PageSeo
        title={`Tin tức | ${site.displayName}`}
        description={`Tin tức và hoạt động mới nhất của ${site.displayName}.`}
        path={publicNewsPaths.list}
        image={site.logoUrl || undefined}
      />
      <nav aria-label="Đường dẫn" className="mb-7 text-caption text-fg-muted">
        <Link to="/" className="hover:text-primary">
          Trang chủ
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <span aria-current="page">Tin tức</span>
      </nav>
      <div className="mb-9 border-b border-border pb-7">
        <p className="portal-section-kicker mb-3 text-caption font-semibold uppercase tracking-widest">
          Bản tin hiệp hội
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Tin tức & hoạt động</h1>
        <p className="mt-4 max-w-2xl text-body-lg leading-relaxed text-fg-secondary">
          Cập nhật thông tin, hoạt động và những câu chuyện mới nhất từ {site.displayName}.
        </p>
      </div>
      <ResourceView resource={news} errorCopy={ERRORS} loadingLabel="Đang tải danh sách tin tức…">
        {(data) => (
          <>
            {data.items.length ? (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((article) => (
                  <li key={article.articleId}>
                    <PublicNewsCard tenantId={site.tenantId} article={article} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyBlock
                icon="document"
                title={page === 1 ? 'Chưa có tin tức công khai' : 'Trang này chưa có bài viết'}
                description={
                  page === 1
                    ? 'Các bài viết mới của hiệp hội sẽ xuất hiện tại đây.'
                    : 'Vui lòng quay về trang đầu để đọc những tin mới nhất.'
                }
              />
            )}
            {data.totalCount > 0 || page > 1 ? (
              <nav
                aria-label="Phân trang tin tức"
                className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6"
              >
                <p className="text-body text-fg-muted">
                  Trang {page} / {Math.max(1, Math.ceil(data.totalCount / PAGE_SIZE))} ·{' '}
                  {data.totalCount} bài viết
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={page <= 1 || news.status === 'loading'}
                    onClick={() => setParams(page === 2 ? {} : { page: String(page - 1) })}
                  >
                    Trang trước
                  </Button>
                  <Button
                    variant="outline"
                    disabled={page * PAGE_SIZE >= data.totalCount || news.status === 'loading'}
                    onClick={() => setParams({ page: String(page + 1) })}
                  >
                    Trang sau
                  </Button>
                </div>
              </nav>
            ) : null}
          </>
        )}
      </ResourceView>
    </>
  );
}

export function AssociationNewsArticlePage() {
  const site = useOutletContext<TenantSite>();
  const { articleId = '' } = useParams();
  return <NewsArticle key={`${site.tenantId}:${articleId}`} site={site} articleId={articleId} />;
}

function NewsArticle({ site, articleId }: { site: TenantSite; articleId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => portalApi.article(site.tenantId, articleId, signal),
    [site.tenantId, articleId],
  );
  const article = useAsyncResource(load);
  const loadLatest = useCallback(
    (signal: AbortSignal) => portalApi.articles(site.tenantId, 1, 4, signal),
    [site.tenantId],
  );
  const latest = useAsyncResource(loadLatest);
  const others =
    latest.data?.items.filter((item) => item.articleId !== articleId).slice(0, 3) ?? [];
  return (
    <>
      <PageSeo
        title={`${article.data?.title ?? 'Bài viết'} | ${site.displayName}`}
        description={article.data?.summary?.trim() || `Bài viết công khai của ${site.displayName}.`}
        path={publicNewsPaths.detail(articleId)}
        image={site.logoUrl || undefined}
        noIndex={!article.data}
      />
      <nav
        aria-label="Đường dẫn"
        className="mb-7 flex flex-wrap items-center gap-2 text-caption text-fg-muted"
      >
        <Link to="/" className="hover:text-primary">
          Trang chủ
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={publicNewsPaths.list} className="hover:text-primary">
          Tin tức
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Bài viết</span>
      </nav>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="public-news-article min-w-0 rounded-2xl border border-border bg-surface p-5 sm:p-9">
          <ResourceView resource={article} errorCopy={ERRORS} loadingLabel="Đang tải bài viết…">
            {(data) => <PublicArticleReader article={data} />}
          </ResourceView>
          <div className="mt-9 border-t border-border pt-6">
            <Link
              to={publicNewsPaths.list}
              className="inline-flex items-center gap-2 text-body font-semibold text-primary hover:underline"
            >
              <Icon name="arrowLeft" className="h-4 w-4" /> Xem danh sách tin tức
            </Link>
          </div>
        </div>
        <aside
          className="portal-news-sidebar min-w-0 rounded-2xl border border-border bg-surface p-5"
          aria-label="Tin mới nhất"
        >
          <h2 className="border-b border-border pb-4 text-xl font-semibold">Tin mới nhất</h2>
          {others.length ? (
            <ul className="divide-y divide-border">
              {others.map((item) => (
                <li key={item.articleId} className="py-4">
                  <Link
                    to={publicNewsPaths.detail(item.articleId)}
                    className="line-clamp-3 break-words text-body font-semibold leading-relaxed hover:text-primary"
                  >
                    {item.title}
                  </Link>
                  <time
                    dateTime={item.publishedAt}
                    className="mt-2 block text-caption text-fg-muted"
                  >
                    {publicNewsDate(item.publishedAt)}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-body text-fg-muted">
              {latest.status === 'loading'
                ? 'Đang tải tin mới…'
                : 'Khám phá thêm tin tức và hoạt động của hiệp hội.'}
            </p>
          )}
          <Link
            to={publicNewsPaths.list}
            className="mt-3 inline-flex items-center gap-2 text-body font-semibold text-primary hover:underline"
          >
            Tất cả tin tức <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </aside>
      </div>
    </>
  );
}
