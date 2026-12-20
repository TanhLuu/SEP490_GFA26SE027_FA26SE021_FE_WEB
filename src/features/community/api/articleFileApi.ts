import { apiDownload, apiRequest, type RequestContext } from '@/core/api';
import type { ArticleFileLocation } from '../model/articleMedia';

const API = '/community-event/api';
const id = encodeURIComponent;
const tenant = (tenantId: string) => `${API}/tenants/${id(tenantId)}`;
const article = (tenantId: string, articleId: string) =>
  `${tenant(tenantId)}/articles/${id(articleId)}`;

/** Where a published file is read from: the member feed, the editor workspace or the public page. */
export type ArticleFileView = 'reader' | 'management' | 'public';

/** Article files, uploads and read statistics of the community service. */
export const articleFileApi = {
  /** A file attached to a saved article. */
  published: (
    tenantId: string,
    articleId: string,
    fileKey: string,
    view: ArticleFileView,
  ): ArticleFileLocation =>
    view === 'public'
      ? {
          path: `${API}/public/tenants/${id(tenantId)}/articles/${id(articleId)}/files/${id(fileKey)}`,
          authenticated: false,
        }
      : {
          path: `${tenant(tenantId)}/${view === 'reader' ? 'content/feed' : 'articles'}/${id(articleId)}/files/${id(fileKey)}`,
          authenticated: true,
        },
  /** A file uploaded to a draft but not yet saved with the article. */
  pending: (tenantId: string, fileKey: string): ArticleFileLocation => ({
    path: `${tenant(tenantId)}/articles/uploads/${id(fileKey)}`,
    authenticated: true,
  }),
  download: (file: ArticleFileLocation, signal?: AbortSignal) =>
    apiDownload(file.path, { authenticated: file.authenticated, signal }),
  upload: <T>(tenantId: string, form: FormData, context: RequestContext = {}) =>
    apiRequest<T>(`${tenant(tenantId)}/articles/uploads`, {
      method: 'POST',
      body: form,
      authenticated: true,
      ...context,
    }),
  statistics: <T>(tenantId: string, articleId: string, signal?: AbortSignal) =>
    apiRequest<T>(`${article(tenantId, articleId)}/statistics`, { authenticated: true, signal }),
  revisions: <T>(tenantId: string, articleId: string, page: number, signal?: AbortSignal) =>
    apiRequest<T>(`${article(tenantId, articleId)}/revisions`, {
      authenticated: true,
      signal,
      query: { page },
    }),
  /** A file listed by a saved version, even if a later edit removed it from the article. */
  revisionFile: (
    tenantId: string,
    articleId: string,
    revisionId: string,
    fileKey: string,
  ): ArticleFileLocation => ({
    path: `${article(tenantId, articleId)}/revisions/${id(revisionId)}/files/${id(fileKey)}`,
    authenticated: true,
  }),
  revision: <T>(tenantId: string, articleId: string, revisionId: string, signal?: AbortSignal) =>
    apiRequest<T>(`${article(tenantId, articleId)}/revisions/${id(revisionId)}`, {
      authenticated: true,
      signal,
    }),
  /** Deletes the article in any status (hard delete); its uploaded files stay for copies that share them. */
  deleteArticle: (tenantId: string, articleId: string, version: number, signal?: AbortSignal) =>
    apiRequest<unknown>(article(tenantId, articleId), {
      method: 'DELETE',
      authenticated: true,
      query: { version },
      signal,
    }),
};
