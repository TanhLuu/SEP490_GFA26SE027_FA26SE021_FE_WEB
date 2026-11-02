import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { ArticleImage } from '@/features/community/components/ArticleContent';
import type { PublicArticle } from '../api/portalApi';
import { publicNewsDate, publicNewsPaths } from '../model/publicNews';

export function PublicNewsCard({
  article,
  tenantId,
}: {
  article: PublicArticle;
  tenantId: string;
}) {
  return (
    <Link
      to={publicNewsPaths.detail(article.articleId)}
      className="portal-news-card group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all hover:-translate-y-1 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {article.coverObjectKey ? (
        <ArticleImage
          path={`/community-event/api/public/tenants/${encodeURIComponent(tenantId)}/articles/${encodeURIComponent(article.articleId)}/files/${encodeURIComponent(article.coverObjectKey)}`}
          alt={`Ảnh bìa: ${article.title}`}
          authenticated={false}
          className="aspect-video w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex aspect-video items-center justify-center bg-primary-subtle text-primary"
        >
          <Icon name="document" className="h-9 w-9" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-6">
        <time dateTime={article.publishedAt} className="text-caption text-fg-muted">
          {publicNewsDate(article.publishedAt)}
        </time>
        <h2 className="line-clamp-3 break-words font-serif text-xl font-semibold leading-snug text-fg transition-colors group-hover:text-primary">
          {article.title}
        </h2>
        {article.summary ? (
          <p className="line-clamp-3 text-body leading-relaxed text-fg-secondary">
            {article.summary}
          </p>
        ) : null}
        <span className="portal-text-link mt-auto inline-flex items-center gap-2 pt-3 text-body font-semibold">
          Đọc bài viết <Icon name="arrowRight" className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
