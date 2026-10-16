import type {
  ArticleResponse,
  ArticleSummary,
  ArticleUpdateRequest,
  ArticleWriteRequest,
  CategoryResponse,
  CategoryWriteRequest,
  CommunityPage,
  ContentQuery,
  PageQuery,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

/** Association management (COMMUNITY_CONTENT_READ / _MANAGE) and the eligible-reader feed. */
export const contentApi = {
  categories: (tenantId: string, query: PageQuery, signal?: AbortSignal) =>
    read<CommunityPage<CategoryResponse>>(tenantId, '/content/categories', signal, query),
  createCategory: (tenantId: string, body: CategoryWriteRequest, signal?: AbortSignal) =>
    write<CategoryResponse>(tenantId, '/content/categories', 'POST', body, signal),
  updateCategory: (
    tenantId: string,
    categoryId: string,
    body: CategoryWriteRequest,
    signal?: AbortSignal,
  ) =>
    write<CategoryResponse>(tenantId, `/content/categories/${id(categoryId)}`, 'PUT', body, signal),
  deactivateCategory: (tenantId: string, categoryId: string, signal?: AbortSignal) =>
    write<CategoryResponse>(
      tenantId,
      `/content/categories/${id(categoryId)}/deactivate`,
      'POST',
      undefined,
      signal,
    ),

  articles: (tenantId: string, query: ContentQuery, signal?: AbortSignal) =>
    read<CommunityPage<ArticleSummary>>(tenantId, '/articles', signal, query),
  article: (tenantId: string, articleId: string, signal?: AbortSignal) =>
    read<ArticleResponse>(tenantId, `/articles/${id(articleId)}`, signal),
  createArticle: (tenantId: string, body: ArticleWriteRequest, signal?: AbortSignal) =>
    write<ArticleResponse>(tenantId, '/articles', 'POST', body, signal),
  updateArticle: (
    tenantId: string,
    articleId: string,
    body: ArticleUpdateRequest,
    signal?: AbortSignal,
  ) => write<ArticleResponse>(tenantId, `/articles/${id(articleId)}`, 'PUT', body, signal),
  publishArticle: (tenantId: string, articleId: string, version: number, signal?: AbortSignal) =>
    write<ArticleResponse>(
      tenantId,
      `/articles/${id(articleId)}/publish`,
      'POST',
      { version },
      signal,
    ),
  restoreArticle: (tenantId: string, articleId: string, version: number, signal?: AbortSignal) =>
    write<ArticleResponse>(
      tenantId,
      `/articles/${id(articleId)}/restore`,
      'POST',
      { version },
      signal,
    ),
  archiveArticle: (tenantId: string, articleId: string, version: number, signal?: AbortSignal) =>
    write<ArticleResponse>(
      tenantId,
      `/articles/${id(articleId)}/archive`,
      'POST',
      { version },
      signal,
    ),

  /** Reader surface: Backend returns only PUBLISHED articles this account may read. */
  feed: (tenantId: string, query: ContentQuery, signal?: AbortSignal) =>
    read<CommunityPage<ArticleSummary>>(tenantId, '/content/feed', signal, query),
  feedArticle: (tenantId: string, articleId: string, signal?: AbortSignal) =>
    read<ArticleResponse>(tenantId, `/content/feed/${id(articleId)}`, signal),
};
