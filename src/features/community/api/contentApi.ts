import type {
  ArticleResponse,
  ArticleSummary,
  ArticleUpdateRequest,
  ArticleWriteRequest,
  CommunityPage,
  ContentQuery,
} from '../model/contracts';
import { communityRead as read, communityWrite as write, segment as id } from './communityHttp';

/** Association management (COMMUNITY_CONTENT_READ / _MANAGE) and the eligible-reader feed. */
export const contentApi = {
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
  /** `notifyMembers` false publishes quietly (no in-app notice to members). */
  publishArticle: (
    tenantId: string,
    articleId: string,
    version: number,
    signal?: AbortSignal,
    notifyMembers = true,
  ) =>
    write<ArticleResponse>(
      tenantId,
      `/articles/${id(articleId)}/publish`,
      'POST',
      { version, notifyMembers },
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
  /** A new DRAFT with the article's content and files, to publish edited content as a new article. */
  duplicateArticle: (tenantId: string, articleId: string, signal?: AbortSignal) =>
    write<ArticleResponse>(
      tenantId,
      `/articles/${id(articleId)}/duplicate`,
      'POST',
      undefined,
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
