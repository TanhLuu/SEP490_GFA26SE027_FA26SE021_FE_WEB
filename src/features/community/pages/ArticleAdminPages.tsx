import { StatusTabs } from '@/shared/ui/SectionTabs';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { normalizeError } from '@/core/errors';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  DataTable,
  Icon,
  DetailList,
  PageHeader,
  Panel,
  SelectField,
  StatusBadge,
  TextAreaField,
  TextField,
} from '@/shared/ui';
import { contentApi } from '../api/contentApi';
import { loadAllPages } from '../api/lookupApi';
import { communityAdminPaths } from '../communityPaths';
import { ArticleBody } from '../components/ArticleBody';
import { ArticleUnsavedGuard } from '../components/ArticleUnsavedGuard';
import { ArticleFilters } from '../components/ArticleFilters';
import { ArticleRichEditor } from '../components/ArticleRichEditor';
import type { UploadedArticleFile } from '../components/ArticleUploads';
import { ArticleAttachments } from '../components/ArticleAttachments';
import { removeArticleImage, type ArticleMediaDraft } from '../model/articleMedia';
import { ArticleManagement } from '../components/ArticleManagement';
import {
  LifecycleActions,
  MutationError,
  PagedList,
  ResourceView,
  When,
  type LifecycleAction,
} from '../components/CommunityUi';
import { communityErrorMessage, type CommunityErrorCopy } from '../model/communityErrors';
import {
  ARTICLE_STATUSES,
  ARTICLE_VISIBILITIES,
  type ArticleResponse,
  type ContentQuery,
  type ArticleStatus,
  type ArticleSummary,
  type ArticleVisibility,
  type ArticleWriteRequest,
  type CategoryResponse,
} from '../model/contracts';
import { articleStatus, VISIBILITY_LABELS, visibilityLabel } from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';

const PAGE_SIZE = 20;

const ARTICLE_ERRORS: CommunityErrorCopy = {
  conflict:
    'Bài viết đã được người khác cập nhật hoặc không còn ở trạng thái cho phép thao tác này. Hãy tải lại để xem phiên bản mới nhất.',
  validation: 'Bài viết chưa hợp lệ: kiểm tra tiêu đề, nội dung, danh mục đang hoạt động.',
  forbidden: 'Bạn không có quyền quản lý tin tức của hiệp hội.',
};

function useCategories(tenantId: string) {
  const loader = useCallback(
    (signal: AbortSignal) =>
      loadAllPages(async (page) => {
        const result = await contentApi.categories(tenantId, { page, pageSize: 100 }, signal);
        return { ...result, total: result.totalCount };
      }),
    [tenantId],
  );
  return useAsyncResource<CategoryResponse[]>(loader);
}

/** `/association/community/content`: server-filtered article list. */
export function ArticleListPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ArticleStatus | ''>('');
  const [visibility, setVisibility] = useState<ArticleVisibility | ''>('');
  const [filters, setFilters] = useState<Omit<ContentQuery, 'page' | 'pageSize'>>({});
  const categories = useCategories(tenantId);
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
            <Link className={buttonClassName('ghost')} to={communityAdminPaths.categories}>
              Danh mục
            </Link>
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
              categories={categories.data ?? []}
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
                      header: 'Danh mục',
                      cell: (row) => (
                        <span className="rounded-pill bg-subtle px-2 py-1 text-caption text-fg-secondary">
                          {row.categoryName ?? 'Chưa phân loại'}
                        </span>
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
              label: 'Xuất bản',
              variant: 'primary',
              confirm: {
                title: `Xuất bản “${data.title}”?`,
                description: `Bài viết sẽ hiển thị cho: ${visibilityLabel(data.visibility)}. Có thể chỉnh sửa sau khi xuất bản; hệ thống lưu lịch sử thay đổi.`,
                confirmLabel: 'Xuất bản',
              },
              run: (signal) =>
                contentApi.publishArticle(tenantId, data.articleId, data.version, signal),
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
                    { label: 'Danh mục', value: data.category?.name },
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

interface ArticleDraft {
  bodyFormat: 'TEXT' | 'MARKDOWN';
  coverObjectKey: string | null;
  title: string;
  summary: string;
  body: string;
  categoryId: string;
  visibility: ArticleVisibility;
  media: ArticleMediaDraft[];
}

type DraftErrors = Partial<Record<'title' | 'body' | 'summary' | 'media', string>>;

function draftFrom(article: ArticleResponse | null): ArticleDraft {
  return {
    bodyFormat: article?.bodyFormat ?? (article ? 'TEXT' : 'MARKDOWN'),
    coverObjectKey: article?.coverObjectKey ?? null,
    title: article?.title ?? '',
    summary: article?.summary ?? '',
    body: article?.body ?? '',
    categoryId: article?.category?.categoryId ?? '',
    visibility: article?.visibility ?? 'MEMBERS_ONLY',
    media: (article?.media ?? []).map((media) => ({
      key: media.articleMediaId,
      mediaType: media.mediaType,
      fileName: media.fileName ?? '',
      externalUrl: media.externalUrl ?? '',
      objectKey: media.objectKey,
    })),
  };
}

function validateDraft(draft: ArticleDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = 'Nhập tiêu đề.';
  else if (draft.title.length > 300) errors.title = 'Tiêu đề tối đa 300 ký tự.';
  if (!draft.body.trim()) errors.body = 'Nhập nội dung bài viết.';
  else if (draft.body.length > 1_000_000) errors.body = 'Nội dung tối đa 1.000.000 ký tự.';
  if (draft.media.length > 50) errors.media = 'Mỗi bài tối đa 50 ảnh, tệp và liên kết.';
  if (draft.summary.length > 10_000) errors.summary = 'Tóm tắt tối đa 10.000 ký tự.';
  const badLink = draft.media.find((media) => {
    if (media.mediaType !== 'VIDEO_LINK') return false;
    try {
      return new URL(media.externalUrl).protocol !== 'https:';
    } catch {
      return true;
    }
  });
  if (badLink) errors.media = 'Liên kết video phải là địa chỉ HTTPS hợp lệ.';
  return errors;
}

function requestFrom(draft: ArticleDraft): ArticleWriteRequest {
  return {
    bodyFormat: draft.bodyFormat,
    coverObjectKey: draft.coverObjectKey,
    title: draft.title.trim(),
    body: draft.body,
    summary: draft.summary.trim() || null,
    categoryId: draft.categoryId || null,
    visibility: draft.visibility,
    media: draft.media.map((media, index) =>
      media.mediaType === 'VIDEO_LINK'
        ? {
            mediaType: 'VIDEO_LINK',
            externalUrl: media.externalUrl.trim(),
            fileName: media.fileName.trim() || null,
            sortOrder: index,
          }
        : {
            mediaType: media.mediaType,
            objectKey: media.objectKey,
            fileName: media.fileName || null,
            sortOrder: index,
          },
    ),
  };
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

function ArticleForm({ tenantId, article }: { tenantId: string; article: ArticleResponse | null }) {
  const navigate = useNavigate();
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const saved = useRef(false);
  const [draft, setDraft] = useState<ArticleDraft>(() => draftFrom(article));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [uncertainSave, setUncertainSave] = useState(false);
  const categories = useCategories(tenantId);
  const save = useSubmitAction(async (signal, request: ArticleWriteRequest) => {
    try {
      return article
        ? await contentApi.updateArticle(
            tenantId,
            article.articleId,
            { version: article.version, content: request },
            signal,
          )
        : await contentApi.createArticle(tenantId, request, signal);
    } catch (cause) {
      const error = normalizeError(cause);
      if (article && (error.category === 'network' || error.category === 'server')) {
        try {
          const latest = await contentApi.article(tenantId, article.articleId, signal);
          if (
            latest.version > article.version &&
            JSON.stringify(requestFrom(draftFrom(latest))) === JSON.stringify(request)
          )
            return latest;
        } catch {
          /* Keep the original failure when the verification request also fails. */
        }
      }
      throw cause;
    }
  });
  const set = <K extends keyof ArticleDraft>(key: K, value: ArticleDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const uploaded = (file: UploadedArticleFile) =>
    setDraft((current) => ({
      ...current,
      media: [
        ...current.media,
        {
          key: crypto.randomUUID(),
          mediaType: file.mediaType,
          fileName: file.fileName,
          externalUrl: '',
          objectKey: file.fileId,
        },
      ],
    }));
  const changeMedia = (media: ArticleMediaDraft[]) =>
    setDraft((current) => {
      const remaining = new Set(media.flatMap((item) => (item.objectKey ? [item.objectKey] : [])));
      const removedImages = current.media.filter(
        (item) => item.mediaType === 'IMAGE' && item.objectKey && !remaining.has(item.objectKey),
      );
      return {
        ...current,
        media,
        body:
          current.bodyFormat === 'MARKDOWN'
            ? removedImages.reduce(
                (body, item) => removeArticleImage(body, item.objectKey ?? ''),
                current.body,
              )
            : current.body,
        coverObjectKey: media.some(
          (item) => item.mediaType === 'IMAGE' && item.objectKey === current.coverObjectKey,
        )
          ? current.coverObjectKey
          : null,
      };
    });
  const fileRoot = `/community-event/api/tenants/${encodeURIComponent(tenantId)}/articles`;
  const editorImages = draft.media.flatMap((item) =>
    item.mediaType === 'IMAGE' && item.objectKey
      ? [
          {
            fileId: item.objectKey,
            fileName: item.fileName || 'Ảnh bài viết',
            previewPath: article?.media.some((original) => original.objectKey === item.objectKey)
              ? `${fileRoot}/${encodeURIComponent(article.articleId)}/files/${encodeURIComponent(item.objectKey)}`
              : `${fileRoot}/uploads/${encodeURIComponent(item.objectKey)}`,
          },
        ]
      : [],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading || save.pending || uncertainSave) return;
    const found = validateDraft(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const outcome = await save.run(requestFrom(draft));
    if (outcome.status === 'success') {
      saved.current = true;
      void navigate(communityAdminPaths.article(outcome.value.articleId));
    } else if (outcome.status === 'error') {
      const error = normalizeError(outcome.error);
      if (error.category === 'network' || error.category === 'server') setUncertainSave(true);
      else setFailure(communityErrorMessage(outcome.error, ARTICLE_ERRORS));
    }
  }

  const categoryOptions = (categories.data ?? [])
    .filter((category) => category.status === 'ACTIVE' || category.categoryId === draft.categoryId)
    .map((category) => ({ value: category.categoryId, label: category.name }));

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
      <ArticleUnsavedGuard
        saved={saved}
        dirty={JSON.stringify(draft) !== JSON.stringify(draftFrom(article))}
      />
      <Panel title="Bài viết">
        <TextField
          label="Tiêu đề"
          required
          maxLength={300}
          value={draft.title}
          error={errors.title}
          onChange={(event) => set('title', event.target.value)}
        />
        <TextAreaField
          label="Tóm tắt"
          rows={3}
          value={draft.summary}
          error={errors.summary}
          hint="Hiển thị trong danh sách tin tức."
          onChange={(event) => set('summary', event.target.value)}
        />
        <ArticleRichEditor
          value={draft.body}
          error={errors.body}
          onChange={(body) => set('body', body)}
          onFormat={() => set('bodyFormat', 'MARKDOWN')}
          imageLibrary={{
            tenantId,
            images: editorImages,
            disabled: uploading || save.pending,
            canUpload: draft.media.length < 50,
            onUploaded: uploaded,
            onBusy: setUploading,
          }}
        />
        <SelectField
          label="Danh mục"
          placeholder="Không phân loại"
          value={draft.categoryId}
          options={categoryOptions}
          hint={
            categories.status === 'error'
              ? 'Không tải được danh mục; có thể lưu bài viết không phân loại.'
              : undefined
          }
          onChange={(event) => set('categoryId', event.target.value)}
        />
      </Panel>

      <Panel
        title="Phạm vi hiển thị"
        description="Hệ thống kiểm tra quyền đọc của từng hội viên khi họ mở tin tức."
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Phạm vi hiển thị</legend>
          {ARTICLE_VISIBILITIES.map((value) => (
            <label key={value} className="flex items-start gap-2 text-body text-fg">
              <input
                type="radio"
                name="visibility"
                value={value}
                checked={draft.visibility === value}
                onChange={() => set('visibility', value)}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>
                <span className="font-medium">{VISIBILITY_LABELS[value]}</span>
                <span className="block text-caption text-fg-secondary">
                  {value === 'PUBLIC'
                    ? 'Mọi người, kể cả khách xem trang giới thiệu của hiệp hội. Chỉ bài công khai mới hiện trên trang giới thiệu.'
                    : 'Chỉ hội viên đang hoạt động của hiệp hội; không hiển thị trên trang công khai.'}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      </Panel>

      <ArticleAttachments
        tenantId={tenantId}
        media={draft.media}
        coverObjectKey={draft.coverObjectKey}
        body={draft.bodyFormat === 'MARKDOWN' ? draft.body : ''}
        disabled={uploading || save.pending}
        error={errors.media}
        onBusy={setUploading}
        onUploaded={uploaded}
        onChange={changeMedia}
        onCoverChange={(key) => set('coverObjectKey', key)}
      />
      <Button variant="outline" onClick={() => setPreview(!preview)}>
        {preview ? 'Ẩn xem trước' : 'Xem trước'}
      </Button>
      {preview ? (
        <ArticleBody
          mode="draft"
          originalFileKeys={(article?.media ?? []).flatMap((m) =>
            m.objectKey ? [m.objectKey] : [],
          )}
          article={{
            ...requestFrom(draft),
            articleId: article?.articleId ?? '',
            tenantId,
            category: null,
            status: 'DRAFT',
            media: draft.media.map((m, i) => ({
              articleMediaId: m.key,
              mediaType: m.mediaType,
              fileName: m.fileName,
              objectKey: m.objectKey,
              externalUrl: m.externalUrl,
              sortOrder: i,
            })),
            authorAccountId: '',
            createdAt: '',
            updatedAt: '',
            publishedAt: null,
            version: article?.version ?? 0,
            summary: draft.summary,
          }}
        />
      ) : null}
      <MutationError message={failure} />
      {uncertainSave ? (
        <Alert tone="warning" title="Chưa xác nhận kết quả lưu">
          Hệ thống có thể đã lưu bài nhưng phản hồi bị gián đoạn. Nội dung bạn nhập vẫn được giữ tại
          đây; chưa gửi lại để tránh tạo trùng hoặc ghi đè.{' '}
          <Link
            className="text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
            to={
              article ? communityAdminPaths.article(article.articleId) : communityAdminPaths.content
            }
          >
            Kiểm tra bài đã lưu trong tab mới
          </Link>
          .
        </Alert>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="outline"
          disabled={save.pending}
          onClick={() =>
            void navigate(
              article
                ? communityAdminPaths.article(article.articleId)
                : communityAdminPaths.content,
            )
          }
        >
          Hủy
        </Button>
        <Button type="submit" loading={save.pending} disabled={uploading || uncertainSave}>
          {article?.status === 'PUBLISHED' ? 'Lưu thay đổi' : 'Lưu bản nháp'}
        </Button>
      </div>
    </form>
  );
}

/** `/association/community/content/categories`. */
export function CategoriesPage() {
  const { tenantId, allows } = useCommunityAuthority();
  const [page, setPage] = useState(1);
  const loader = useCallback(
    (signal: AbortSignal) => contentApi.categories(tenantId, { page, pageSize: PAGE_SIZE }, signal),
    [tenantId, page],
  );
  const categories = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.contentManage);
  const [editing, setEditing] = useState<CategoryResponse | 'new' | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Danh mục tin tức"
        breadcrumbs={[
          { label: 'Cộng đồng' },
          { label: 'Tin tức', to: communityAdminPaths.content },
          { label: 'Danh mục' },
        ]}
        actions={
          canManage ? <Button onClick={() => setEditing('new')}>Thêm danh mục</Button> : undefined
        }
      />
      {editing ? (
        <CategoryForm
          tenantId={tenantId}
          category={editing === 'new' ? null : editing}
          onClose={(changed) => {
            setEditing(null);
            if (changed) categories.reload();
          }}
        />
      ) : null}
      <Panel title="Danh mục" flush>
        <ResourceView resource={categories}>
          {(data) => (
            <PagedList
              page={data}
              loading={categories.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'layout',
                title: 'Chưa có danh mục',
                description: 'Danh mục giúp hội viên lọc tin tức theo chủ đề.',
              }}
            >
              {(items) => (
                <DataTable<CategoryResponse>
                  caption="Danh mục"
                  rows={items}
                  rowKey={(row) => row.categoryId}
                  columns={[
                    {
                      header: 'Tên',
                      cell: (row) => (
                        <div>
                          <p className="font-semibold">{row.name}</p>
                          {row.description ? (
                            <p className="text-caption text-fg-secondary">{row.description}</p>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      header: 'Trạng thái',
                      cell: (row) => (
                        <StatusBadge
                          label={row.status === 'ACTIVE' ? 'Đang dùng' : 'Ngừng dùng'}
                          tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}
                        />
                      ),
                    },
                    {
                      header: 'Thao tác',
                      align: 'right',
                      cell: (row) =>
                        canManage ? (
                          <CategoryActions
                            tenantId={tenantId}
                            category={row}
                            onEdit={() => setEditing(row)}
                            onChanged={categories.reload}
                          />
                        ) : null,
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

function CategoryActions({
  tenantId,
  category,
  onEdit,
  onChanged,
}: {
  tenantId: string;
  category: CategoryResponse;
  onEdit: () => void;
  onChanged: () => void;
}) {
  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="ghost" onClick={onEdit}>
        Sửa
      </Button>
      {category.status === 'ACTIVE' ? (
        <LifecycleActions
          actions={[
            {
              key: 'deactivate',
              label: 'Ngừng dùng',
              confirm: {
                title: `Ngừng dùng danh mục “${category.name}”?`,
                description: 'Bài viết mới sẽ không thể chọn danh mục này nữa.',
                confirmLabel: 'Ngừng dùng',
                danger: true,
              },
              run: (signal) => contentApi.deactivateCategory(tenantId, category.categoryId, signal),
            },
          ]}
          onDone={onChanged}
        />
      ) : null}
    </div>
  );
}

function CategoryForm({
  tenantId,
  category,
  onClose,
}: {
  tenantId: string;
  category: CategoryResponse | null;
  onClose: (changed: boolean) => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const save = useSubmitAction((signal) => {
    const body = { name: name.trim(), description: description.trim() || null };
    return category
      ? contentApi.updateCategory(tenantId, category.categoryId, body, signal)
      : contentApi.createCategory(tenantId, body, signal);
  });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = !name.trim()
      ? 'Nhập tên danh mục.'
      : name.length > 150
        ? 'Tên tối đa 150 ký tự.'
        : null;
    setError(invalid);
    setFailure(null);
    if (invalid) return;
    const outcome = await save.run();
    if (outcome.status === 'success') onClose(true);
    else if (outcome.status === 'error')
      setFailure(
        communityErrorMessage(outcome.error, {
          conflict: 'Tên danh mục đã tồn tại trong hiệp hội.',
        }),
      );
  }
  return (
    <Panel title={category ? `Sửa danh mục “${category.name}”` : 'Thêm danh mục'}>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Tên danh mục"
          required
          maxLength={150}
          value={name}
          error={error ?? undefined}
          onChange={(event) => setName(event.target.value)}
        />
        <TextAreaField
          label="Mô tả"
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <MutationError message={failure} />
        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={save.pending} onClick={() => onClose(false)}>
            Hủy
          </Button>
          <Button type="submit" loading={save.pending}>
            Lưu danh mục
          </Button>
        </div>
      </form>
    </Panel>
  );
}
