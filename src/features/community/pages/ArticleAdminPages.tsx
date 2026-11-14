import { ManagementWorkspace } from '@/shared/ui/ManagementWorkspace';
import {
  ClearFiltersButton,
  FilterSelect,
  FilterTabs,
  ListPanel,
  ListToolbar,
  RowIconButton,
  SearchInput,
} from '@/shared/ui/ListToolbar';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { useAsyncResource } from '@/shared/hooks/useAsyncResource';

import {
  Alert,
  buttonClassName,
  DataTable,
  Icon,
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
} from '@/shared/ui';

import { contentApi } from '../api/contentApi';
import { communityAdminPaths } from '../communityPaths';
import { ArticleBody } from '../components/ArticleBody';
import { EditorPage } from '../components/EditorLayout';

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

/** Published within the last N days; '' = any time. */
const PUBLISHED_WITHIN = [
  ['', 'Mọi lúc'],
  ['7', '7 ngày qua'],
  ['30', '30 ngày qua'],
  ['90', '90 ngày qua'],
  ['365', '12 tháng qua'],
] as const;

/** `/association/community/content`: server-filtered article list. */
export function ArticleListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [status, setStatus] = useState<ArticleStatus | ''>('');
  const [visibility, setVisibility] = useState<ArticleVisibility | ''>('');
  const [search, setSearch] = useState('');
  const [within, setWithin] = useState('');
  const term = search.trim();
  const loader = useCallback(
    (signal: AbortSignal) =>
      contentApi.articles(
        tenantId,
        {
          page,
          pageSize,
          search: term || undefined,
          publishedFrom: within
            ? new Date(Date.now() - Number(within) * 86_400_000).toISOString()
            : undefined,
          status: status || undefined,
          visibility: visibility || undefined,
        },
        signal,
      ),
    [tenantId, page, pageSize, status, visibility, term, within],
  );
  const articles = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.contentManage);
  const filtered = !!(status || visibility || term || within);
  const reset =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };
  return (
    <ManagementWorkspace
      category="Cộng đồng"
      icon="document"
      header={
        <PageHeader title="Tin tức" description="Bài viết gửi tới hội viên và trang công khai." />
      }
    >
      <ListPanel label="Bài viết">
        <FilterTabs
          label="Trạng thái bài viết"
          value={status}
          options={[
            ['', 'Tất cả'],
            ...ARTICLE_STATUSES.map((value) => [value, articleStatus(value).label] as const),
          ]}
          onChange={(value) => reset(setStatus)(value as ArticleStatus | '')}
        />
        <ListToolbar>
          <SearchInput
            label="Tìm tiêu đề"
            placeholder="Tiêu đề bài viết"
            maxLength={200}
            value={search}
            onChange={reset(setSearch)}
          />
          <FilterSelect
            label="Hiển thị"
            value={visibility}
            options={[
              ['', 'Tất cả'],
              ...ARTICLE_VISIBILITIES.map((value) => [value, VISIBILITY_LABELS[value]] as const),
            ]}
            onChange={(value) => reset(setVisibility)(value as ArticleVisibility | '')}
          />
          <FilterSelect
            label="Đăng"
            value={within}
            options={PUBLISHED_WITHIN}
            onChange={reset(setWithin)}
          />
          {filtered ? (
            <ClearFiltersButton
              onClick={() => {
                setStatus('');
                setVisibility('');
                setSearch('');
                setWithin('');
                setPage(1);
              }}
            />
          ) : null}
          {canManage ? (
            <div className="ml-auto">
              <Link className={buttonClassName('primary')} to={communityAdminPaths.newArticle}>
                <Icon name="plus" className="h-4 w-4" />
                Soạn bài
              </Link>
            </div>
          ) : null}
        </ListToolbar>
        <ResourceView resource={articles} errorCopy={ARTICLE_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={articles.status === 'loading'}
              onPage={setPage}
              pageSize={pageSize}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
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
                  onRowClick={(row) => navigate(communityAdminPaths.article(row.articleId))}
                  columns={[
                    {
                      header: 'Tiêu đề',
                      cell: (row) => (
                        <div className="min-w-0">
                          <Link
                            to={communityAdminPaths.article(row.articleId)}
                            className="line-clamp-1 font-semibold text-fg hover:text-primary"
                          >
                            {row.title}
                          </Link>
                          {row.summary ? (
                            <p className="line-clamp-1 text-xs text-fg-secondary">{row.summary}</p>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...articleStatus(row.status)} />,
                    },
                    {
                      header: 'Hiển thị',
                      hideOnMobile: true,
                      cell: (row) => visibilityLabel(row.visibility),
                    },
                    {
                      header: 'Ngày công bố',
                      hideOnMobile: true,
                      cell: (row) => <When value={row.publishedAt} />,
                    },
                    {
                      header: 'Thao tác',
                      align: 'right',
                      cell: (row) => (
                        <div className="flex items-center justify-end gap-1">
                          {canManage && row.status !== 'ARCHIVED' ? (
                            <RowIconButton
                              icon="edit"
                              label={`Chỉnh sửa ${row.title}`}
                              onClick={() =>
                                navigate(communityAdminPaths.editArticle(row.articleId))
                              }
                            />
                          ) : null}
                          <RowIconButton
                            icon="chevronRight"
                            label={`Xem bài ${row.title}`}
                            onClick={() => navigate(communityAdminPaths.article(row.articleId))}
                          />
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </PagedList>
          )}
        </ResourceView>
      </ListPanel>
    </ManagementWorkspace>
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
  const navigate = useNavigate();

  return (
    <div className="flex w-full flex-col gap-6">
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
          if (canManage)
            actions.push({
              key: 'duplicate',
              label: 'Tạo bản sao',
              run: (signal) => contentApi.duplicateArticle(tenantId, data.articleId, signal),
            });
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
                onDone={(key, result) => {
                  const next = result as ArticleResponse;
                  // A copy is a new draft: continue in its editor.
                  if (key === 'duplicate')
                    void navigate(communityAdminPaths.editArticle(next.articleId));
                  else article.setData(() => next);
                }}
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
    <EditorPage
      title={articleId ? 'Chỉnh sửa bài viết' : 'Viết bài mới'}
      description="Bài mới được lưu nháp trước khi xuất bản. Sửa bài đã đăng sẽ lưu lịch sử và không gửi lại thông báo."
      backTo={articleId ? communityAdminPaths.article(articleId) : communityAdminPaths.content}
      backLabel={articleId ? 'bài viết' : 'danh sách tin tức'}
    >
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
    </EditorPage>
  );
}
