import { StatusTabs } from '@/shared/ui/SectionTabs';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

import {
  Alert,
  buttonClassName,
  DataTable,
  Icon,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
} from '@/shared/ui';

import { contentApi } from '../api/contentApi';
import { communityAdminPaths } from '../communityPaths';
import { ArticleBody } from '../components/ArticleBody';

import { ArticleFilters } from '../components/ArticleFilters';

import { ArticleManagement } from '../components/ArticleManagement';
import {
  LifecycleActions,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';

import {
  ARTICLE_STATUSES,
  ARTICLE_VISIBILITIES,
  type ArticleResponse,
  type ContentQuery,
  type ArticleStatus,
  type ArticleSummary,
  type ArticleVisibility,
} from '../model/contracts';
import { articleStatus, VISIBILITY_LABELS, visibilityLabel } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';

import { ArticleForm } from '../components/ArticleForm';
import { ARTICLE_ERRORS } from '../model/articleLabels';

const PAGE_SIZE = 20;

/** `/association/community/content`: server-filtered article list. */
export function ArticleListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ArticleStatus | ''>('');
  const [visibility, setVisibility] = useState<ArticleVisibility | ''>('');
  const [filters, setFilters] = useState<Omit<ContentQuery, 'page' | 'pageSize'>>({});
  const loader = useCallback(
    (signal: AbortSignal) =>
      contentApi.articles(
        tenantId,
        {
          page,
          pageSize: PAGE_SIZE,
          ...filters,
          status: status || undefined,
          visibility: visibility || undefined,
        },
        signal,
      ),
    [tenantId, page, status, visibility, filters],
  );
  const articles = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.contentManage);
  const filtered = !!(status || visibility || Object.values(filters).some(Boolean));
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageHeader title="Tin tức & Thông báo" />
      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <StatusTabs<ArticleStatus | ''>
            label="Trạng thái bài viết"
            value={status}
            options={[
              { value: '', label: 'Tất cả' },
              ...ARTICLE_STATUSES.map((value) => ({ value, label: articleStatus(value).label })),
            ]}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <div className="flex items-center gap-2">
            {canManage ? (
              <Link className={buttonClassName('primary')} to={communityAdminPaths.newArticle}>
                <span aria-hidden>+</span> Soạn bài
              </Link>
            ) : null}
          </div>
        </div>
        <details className="border-b border-border px-4 py-3">
          <summary className="cursor-pointer text-body text-fg-secondary">
            Tìm kiếm & bộ lọc{filtered ? ' · đang áp dụng' : ''}
          </summary>
          <div className="mt-4 space-y-3">
            <ArticleFilters
              onApply={(query) => {
                setFilters(query);
                setPage(1);
              }}
            />
            <div className="max-w-xs">
              <SelectField
                label="Hiển thị"
                placeholder="Tất cả"
                value={visibility}
                options={ARTICLE_VISIBILITIES.map((value) => ({
                  value,
                  label: VISIBILITY_LABELS[value],
                }))}
                onChange={(event) => {
                  setPage(1);
                  setVisibility(event.target.value as ArticleVisibility | '');
                }}
              />
            </div>
          </div>
        </details>
        <ResourceView resource={articles} errorCopy={ARTICLE_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={articles.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'document',
                title: filtered ? 'Không có bài viết khớp bộ lọc' : 'Chưa có bài viết nào',
                description: filtered
                  ? 'Thử bỏ bớt điều kiện lọc.'
                  : 'Soạn bài đầu tiên để chia sẻ thông tin với hội viên.',
              }}
            >
              {(items) => (
                <DataTable<ArticleSummary>
                  caption="Bài viết"
                  rows={items}
                  rowKey={(row) => row.articleId}
                  columns={[
                    {
                      header: 'Tiêu đề',
                      cell: (row) => (
                        <div className="flex items-start gap-3">
                          <span className="rounded-lg bg-primary-subtle p-2 text-primary">
                            <Icon name="document" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={communityAdminPaths.article(row.articleId)}
                              className="line-clamp-1 font-medium hover:text-primary hover:underline"
                            >
                              {row.title}
                            </Link>
                            {row.summary ? (
                              <p className="line-clamp-1 text-caption text-fg-muted">
                                {row.summary}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...articleStatus(row.status)} />,
                    },
                    { header: 'Ngày công bố', cell: (row) => <When value={row.publishedAt} /> },
                    { header: 'Hiển thị', cell: (row) => visibilityLabel(row.visibility) },
                    {
                      header: 'Thao tác',
                      align: 'right',
                      cell: (row) => (
                        <div className="flex justify-end gap-3">
                          <Link
                            to={communityAdminPaths.article(row.articleId)}
                            className="text-primary hover:underline"
                            aria-label={`Xem bài ${row.title}`}
                          >
                            Xem
                          </Link>
                          {canManage && row.status !== 'ARCHIVED' ? (
                            <Link
                              to={communityAdminPaths.editArticle(row.articleId)}
                              className="text-fg-secondary hover:text-primary hover:underline"
                              aria-label={`Chỉnh sửa ${row.title}`}
                            >
                              Sửa
                            </Link>
                          ) : null}
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </Panel>
    </div>
  );
}

export function ArticleDetailPage() {
  const { articleId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => contentApi.article(tenantId, articleId, signal),
    [tenantId, articleId],
  );
  const article = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.contentManage);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <ResourceView resource={article} errorCopy={ARTICLE_ERRORS}>
        {(data) => {
          const actions: LifecycleAction[] = [];
          if (canManage && data.status === 'DRAFT') {
            actions.push({
              key: 'publish',
              label: 'Xuất bản và thông báo',
              variant: 'primary',
              confirm: {
                title: `Xuất bản “${data.title}”?`,
                description: `Bài viết sẽ hiển thị cho: ${visibilityLabel(data.visibility)}. Hội viên nhận thông báo kèm tiêu đề bài. Có thể chỉnh sửa sau khi xuất bản; hệ thống lưu lịch sử thay đổi.`,
                confirmLabel: 'Xuất bản và thông báo',
              },
              run: (signal) =>
                contentApi.publishArticle(tenantId, data.articleId, data.version, signal),
            });
            actions.push({
              key: 'publish-quiet',
              label: 'Xuất bản không thông báo',
              confirm: {
                title: `Xuất bản “${data.title}” mà không thông báo?`,
                description: `Bài viết hiển thị cho: ${visibilityLabel(data.visibility)} nhưng hội viên không nhận thông báo. Phù hợp với tin nhỏ; thông báo không thể gửi lại sau.`,
                confirmLabel: 'Xuất bản',
              },
              run: (signal) =>
                contentApi.publishArticle(tenantId, data.articleId, data.version, signal, false),
            });
          }
          if (canManage && data.status === 'PUBLISHED') {
            actions.push({
              key: 'archive',
              label: 'Lưu trữ',
              variant: 'danger',
              confirm: {
                title: `Lưu trữ “${data.title}”?`,
                description:
                  'Bài viết sẽ không còn hiển thị với hội viên. Có thể khôi phục bài viết khi cần.',
                confirmLabel: 'Lưu trữ',
                danger: true,
              },
              run: (signal) =>
                contentApi.archiveArticle(tenantId, data.articleId, data.version, signal),
            });
          }
          return (
            <>
              <PageHeader
                title={data.title}
                meta={<StatusBadge {...articleStatus(data.status)} />}
                breadcrumbs={[
                  { label: 'Cộng đồng' },
                  { label: 'Tin tức', to: communityAdminPaths.content },
                  { label: data.title },
                ]}
                actions={
                  canManage && data.status !== 'ARCHIVED' ? (
                    <Link
                      className={buttonClassName('outline')}
                      to={communityAdminPaths.editArticle(data.articleId)}
                    >
                      Chỉnh sửa
                    </Link>
                  ) : undefined
                }
              />
              <LifecycleActions
                actions={actions}
                errorCopy={ARTICLE_ERRORS}
                onDone={(_, result) => article.setData(() => result as ArticleResponse)}
              />
              <Panel title="Thông tin xuất bản">
                <DetailList
                  items={[
                    { label: 'Hiển thị', value: visibilityLabel(data.visibility) },
                    { label: 'Xuất bản lúc', value: <When value={data.publishedAt} /> },
                    { label: 'Cập nhật lúc', value: <When value={data.updatedAt} /> },
                  ]}
                />
              </Panel>
              <ArticleManagement article={data} canManage={canManage} onChanged={article.reload} />
              <ArticleBody article={data} mode="management" />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

/** New drafts and edits to DRAFT/PUBLISHED articles. Archived articles must be restored first. */
export function ArticleEditorPage() {
  const { articleId } = useParams();
  const { tenantId } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) =>
      articleId ? contentApi.article(tenantId, articleId, signal) : Promise.resolve(null),
    [tenantId, articleId],
  );
  const article = useAsyncResource(loader);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title={articleId ? 'Chỉnh sửa bài viết' : 'Viết bài mới'}
        description="Bài mới được lưu nháp trước khi xuất bản. Sửa bài đã đăng sẽ lưu lịch sử và không gửi lại thông báo."
        breadcrumbs={[
          { label: 'Cộng đồng' },
          { label: 'Tin tức', to: communityAdminPaths.content },
          { label: articleId ? 'Chỉnh sửa' : 'Bài mới' },
        ]}
      />
      {articleId ? (
        <ResourceView resource={article} errorCopy={ARTICLE_ERRORS}>
          {(data) =>
            data && data.status === 'ARCHIVED' ? (
              <Alert tone="warning" title="Bài viết không còn là bản nháp">
                Khôi phục bài viết đã lưu trữ trước khi chỉnh sửa.{' '}
                <Link
                  className="text-primary underline"
                  to={communityAdminPaths.article(data.articleId)}
                >
                  Xem bài viết
                </Link>
              </Alert>
            ) : (
              <ArticleForm key={data?.version ?? 'new'} tenantId={tenantId} article={data} />
            )
          }
        </ResourceView>
      ) : (
        <ArticleForm tenantId={tenantId} article={null} />
      )}
    </div>
  );
}
