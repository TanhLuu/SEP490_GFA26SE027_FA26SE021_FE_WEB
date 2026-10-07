import { useCallback, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import {
  Alert,
  Button,
  buttonClassName,
  DataTable,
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
import { AudiencePicker, type AudienceChoice } from '../components/AudiencePicker';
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
  type ArticleStatus,
  type ArticleSummary,
  type ArticleVisibility,
  type ArticleWriteRequest,
  type CategoryResponse,
  type MediaMetadata,
} from '../model/contracts';
import {
  articleStatus,
  AUDIENCE_LABELS,
  VISIBILITY_LABELS,
  visibilityLabel,
} from '../model/labels';
import { COMMUNITY_PERMISSIONS } from '../model/permissions';
import { useCommunityAuthority } from '../model/scopeContext';
import { referenceLabel, useTenantCatalog } from '../model/useTenantCatalog';

const PAGE_SIZE = 20;

const ARTICLE_ERRORS: CommunityErrorCopy = {
  conflict:
    'Bài viết đã được người khác cập nhật hoặc không còn ở trạng thái cho phép thao tác này. Hãy tải lại để xem phiên bản mới nhất.',
  validation:
    'Bài viết chưa hợp lệ: kiểm tra tiêu đề, nội dung, danh mục đang hoạt động và đối tượng nhận (bắt buộc khi chọn “Nhóm mục tiêu”).',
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
  const [categoryId, setCategoryId] = useState('');
  const categories = useCategories(tenantId);
  const loader = useCallback(
    (signal: AbortSignal) =>
      contentApi.articles(
        tenantId,
        {
          page,
          pageSize: PAGE_SIZE,
          status: status || undefined,
          visibility: visibility || undefined,
          categoryId: categoryId || undefined,
        },
        signal,
      ),
    [tenantId, page, status, visibility, categoryId],
  );
  const articles = useAsyncResource(loader);
  const canManage = allows(COMMUNITY_PERMISSIONS.contentManage);
  const filtered = !!(status || visibility || categoryId);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Tin tức & bài viết"
        description="Bài viết nháp chỉ hiển thị trong khu vực quản trị. Sau khi xuất bản, hội viên đọc được theo phạm vi hiển thị."
        breadcrumbs={[{ label: 'Cộng đồng', to: communityAdminPaths.home }, { label: 'Tin tức' }]}
        actions={
          <>
            <Link className={buttonClassName('outline')} to={communityAdminPaths.categories}>
              Danh mục
            </Link>
            {canManage ? (
              <Link className={buttonClassName('primary')} to={communityAdminPaths.newArticle}>
                Viết bài mới
              </Link>
            ) : null}
          </>
        }
      />
      <Panel
        title="Danh sách bài viết"
        flush
        actions={
          <div className="flex flex-wrap gap-3">
            <div className="w-44">
              <SelectField
                label="Trạng thái"
                placeholder="Tất cả"
                value={status}
                options={ARTICLE_STATUSES.map((value) => ({
                  value,
                  label: articleStatus(value).label,
                }))}
                onChange={(event) => {
                  setPage(1);
                  setStatus(event.target.value as ArticleStatus | '');
                }}
              />
            </div>
            <div className="w-44">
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
            <div className="w-52">
              <SelectField
                label="Danh mục"
                placeholder="Tất cả"
                value={categoryId}
                options={(categories.data ?? []).map((category) => ({
                  value: category.categoryId,
                  label: category.status === 'ACTIVE' ? category.name : `${category.name} (ngừng)`,
                }))}
                onChange={(event) => {
                  setPage(1);
                  setCategoryId(event.target.value);
                }}
              />
            </div>
          </div>
        }
      >
        <ResourceView resource={articles} errorCopy={ARTICLE_ERRORS}>
          {(data) => (
            <PagedList
              page={data}
              loading={articles.status === 'loading'}
              onPage={setPage}
              empty={{
                icon: 'layout',
                title: filtered ? 'Không có bài viết khớp bộ lọc' : 'Chưa có bài viết nào',
                description: filtered
                  ? 'Thử bỏ bớt điều kiện lọc.'
                  : 'Bài viết mới được tạo ở trạng thái nháp và chỉ xuất bản khi bạn xác nhận.',
                action: canManage ? (
                  <Link className={buttonClassName('primary')} to={communityAdminPaths.newArticle}>
                    Viết bài mới
                  </Link>
                ) : undefined,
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
                        <div className="min-w-0">
                          <Link
                            to={communityAdminPaths.article(row.articleId)}
                            className="font-semibold text-primary hover:underline"
                          >
                            {row.title}
                          </Link>
                          {row.summary ? (
                            <p className="line-clamp-2 text-caption text-fg-secondary">
                              {row.summary}
                            </p>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      header: 'Danh mục',
                      hideOnMobile: true,
                      cell: (row) => row.categoryName ?? <span className="text-fg-muted">—</span>,
                    },
                    { header: 'Hiển thị', cell: (row) => visibilityLabel(row.visibility) },
                    {
                      header: 'Trạng thái',
                      cell: (row) => <StatusBadge {...articleStatus(row.status)} />,
                    },
                    {
                      header: 'Xuất bản',
                      hideOnMobile: true,
                      cell: (row) => <When value={row.publishedAt} />,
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

/** `/association/community/content/:articleId`: article with the lifecycle commands its state allows. */
export function ArticleDetailPage() {
  const { articleId = '' } = useParams();
  const { tenantId, allows } = useCommunityAuthority();
  const loader = useCallback(
    (signal: AbortSignal) => contentApi.article(tenantId, articleId, signal),
    [tenantId, articleId],
  );
  const article = useAsyncResource(loader);
  const catalog = useTenantCatalog(tenantId);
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
                description: `Bài viết sẽ hiển thị cho: ${visibilityLabel(data.visibility)}. Sau khi xuất bản không thể chỉnh sửa nội dung.`,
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
                  'Bài viết sẽ không còn hiển thị với hội viên. Thao tác không thể hoàn tác.',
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
                  { label: 'Cộng đồng', to: communityAdminPaths.home },
                  { label: 'Tin tức', to: communityAdminPaths.content },
                  { label: data.title },
                ]}
                actions={
                  canManage && data.status === 'DRAFT' ? (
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
                    ...(data.visibility === 'TARGETED'
                      ? [
                          {
                            label: 'Đối tượng nhận',
                            wide: true,
                            value: (
                              <ul className="flex flex-wrap gap-2">
                                {data.audiences.map((audience) => (
                                  <li
                                    key={audience.articleAudienceId}
                                    className="rounded-pill border border-border px-3 py-0.5"
                                  >
                                    {AUDIENCE_LABELS[audience.audienceType]}:{' '}
                                    {referenceLabel(
                                      audience.audienceType,
                                      audience.audienceId,
                                      catalog.data,
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </Panel>
              <ArticleBody article={data} />
            </>
          );
        }}
      </ResourceView>
    </div>
  );
}

interface MediaDraft {
  key: string;
  mediaType: MediaMetadata['mediaType'];
  fileName: string;
  externalUrl: string;
  objectKey: string | null;
}

interface ArticleDraft {
  title: string;
  summary: string;
  body: string;
  categoryId: string;
  visibility: ArticleVisibility;
  audiences: AudienceChoice[];
  media: MediaDraft[];
}

type DraftErrors = Partial<Record<'title' | 'body' | 'summary' | 'audiences' | 'media', string>>;

function draftFrom(article: ArticleResponse | null): ArticleDraft {
  return {
    title: article?.title ?? '',
    summary: article?.summary ?? '',
    body: article?.body ?? '',
    categoryId: article?.category?.categoryId ?? '',
    visibility: article?.visibility ?? 'MEMBERS_ONLY',
    audiences: (article?.audiences ?? []).map((audience) => ({
      audienceType: audience.audienceType,
      audienceId: audience.audienceId,
      label: '',
    })),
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
  if (draft.summary.length > 10_000) errors.summary = 'Tóm tắt tối đa 10.000 ký tự.';
  if (draft.visibility === 'TARGETED' && draft.audiences.length === 0)
    errors.audiences = 'Chọn ít nhất một đối tượng nhận cho bài viết nhóm mục tiêu.';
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
    title: draft.title.trim(),
    body: draft.body,
    summary: draft.summary.trim() || null,
    categoryId: draft.categoryId || null,
    visibility: draft.visibility,
    audiences:
      draft.visibility === 'TARGETED'
        ? draft.audiences.flatMap((audience) =>
            audience.audienceId && audience.audienceType !== 'ALL_MEMBERS'
              ? [{ audienceType: audience.audienceType, audienceId: audience.audienceId }]
              : [],
          )
        : [],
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

/** `/association/community/content/new` and `/:articleId/edit` (DRAFT only). */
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
        description="Bài viết được lưu ở trạng thái nháp. Xuất bản là một bước riêng, cần xác nhận."
        breadcrumbs={[
          { label: 'Cộng đồng', to: communityAdminPaths.home },
          { label: 'Tin tức', to: communityAdminPaths.content },
          { label: articleId ? 'Chỉnh sửa' : 'Bài mới' },
        ]}
      />
      {articleId ? (
        <ResourceView resource={article} errorCopy={ARTICLE_ERRORS}>
          {(data) =>
            data && data.status !== 'DRAFT' ? (
              <Alert tone="warning" title="Bài viết không còn là bản nháp">
                Chỉ bài viết nháp mới được chỉnh sửa.{' '}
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
  const [draft, setDraft] = useState<ArticleDraft>(() => draftFrom(article));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const categories = useCategories(tenantId);
  const catalog = useTenantCatalog(tenantId);
  const save = useSubmitAction((signal, request: ArticleWriteRequest) =>
    article
      ? contentApi.updateArticle(
          tenantId,
          article.articleId,
          { version: article.version, content: request },
          signal,
        )
      : contentApi.createArticle(tenantId, request, signal),
  );
  const set = <K extends keyof ArticleDraft>(key: K, value: ArticleDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateDraft(draft);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const outcome = await save.run(requestFrom(draft));
    if (outcome.status === 'success') {
      void navigate(communityAdminPaths.article(outcome.value.articleId));
    } else if (outcome.status === 'error') {
      setFailure(communityErrorMessage(outcome.error, ARTICLE_ERRORS));
    }
  }

  const categoryOptions = (categories.data ?? [])
    .filter((category) => category.status === 'ACTIVE' || category.categoryId === draft.categoryId)
    .map((category) => ({ value: category.categoryId, label: category.name }));

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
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
        <TextAreaField
          label="Nội dung"
          required
          rows={12}
          value={draft.body}
          error={errors.body}
          onChange={(event) => set('body', event.target.value)}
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
                    ? 'Mọi tài khoản đã đăng nhập trên nền tảng.'
                    : value === 'MEMBERS_ONLY'
                      ? 'Doanh nghiệp có tư cách hội viên đang hoạt động.'
                      : 'Chỉ hạng hội viên, đơn vị hoặc doanh nghiệp được chọn.'}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {draft.visibility === 'TARGETED' ? (
          <AudiencePicker
            tenantId={tenantId}
            legend="Đối tượng nhận"
            types={['MEMBERSHIP_TIER', 'ORGANIZATION_UNIT', 'COMPANY']}
            value={draft.audiences}
            catalog={catalog.data}
            error={errors.audiences}
            resolveLabel={(choice) =>
              referenceLabel(choice.audienceType, choice.audienceId, catalog.data)
            }
            onChange={(next) => set('audiences', next)}
          />
        ) : null}
      </Panel>

      <MediaEditor
        media={draft.media}
        error={errors.media}
        onChange={(next) => set('media', next)}
      />

      <MutationError message={failure} />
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
        <Button type="submit" loading={save.pending}>
          Lưu bản nháp
        </Button>
      </div>
    </form>
  );
}

let mediaSequence = 0;

/**
 * HTTPS video links can be attached here. Image/file attachments reference object-storage keys and
 * there is no upload contract for Community media yet, so existing ones are kept but not created.
 */
function MediaEditor({
  media,
  error,
  onChange,
}: {
  media: MediaDraft[];
  error?: string;
  onChange: (next: MediaDraft[]) => void;
}) {
  const update = (key: string, patch: Partial<MediaDraft>) =>
    onChange(media.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  return (
    <Panel
      title="Liên kết video"
      description="Chỉ chấp nhận địa chỉ HTTPS. Tệp và hình ảnh đã đính kèm trước đó được giữ nguyên."
      actions={
        <Button
          variant="outline"
          disabled={media.length >= 50}
          onClick={() =>
            onChange([
              ...media,
              {
                key: `new-${(mediaSequence += 1)}`,
                mediaType: 'VIDEO_LINK',
                fileName: '',
                externalUrl: '',
                objectKey: null,
              },
            ])
          }
        >
          Thêm liên kết video
        </Button>
      }
    >
      {media.length === 0 ? (
        <p className="text-body text-fg-muted">Chưa có tệp hoặc liên kết đính kèm.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {media.map((item, index) => (
            <li key={item.key} className="flex flex-col gap-3 rounded-md border border-border p-4">
              {item.mediaType === 'VIDEO_LINK' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label={`Tiêu đề video ${index + 1}`}
                    maxLength={255}
                    value={item.fileName}
                    onChange={(event) => update(item.key, { fileName: event.target.value })}
                  />
                  <TextField
                    label={`Địa chỉ video ${index + 1}`}
                    type="url"
                    required
                    maxLength={1000}
                    value={item.externalUrl}
                    placeholder="https://"
                    onChange={(event) => update(item.key, { externalUrl: event.target.value })}
                  />
                </div>
              ) : (
                <p className="text-body text-fg">
                  {item.mediaType === 'IMAGE' ? 'Hình ảnh' : 'Tệp'}: {item.fileName || 'không tên'}
                </p>
              )}
              <div>
                <Button
                  variant="ghost"
                  onClick={() => onChange(media.filter((other) => other.key !== item.key))}
                >
                  Gỡ đính kèm
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="text-caption text-danger">{error}</p> : null}
    </Panel>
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
          { label: 'Cộng đồng', to: communityAdminPaths.home },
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
