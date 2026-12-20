import { useRef, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { normalizeError } from '@/core/errors';

import { useSubmitAction } from '@/shared/hooks/useSubmitAction';
import { Alert, Button, FormDialog, Panel, TextAreaField, TextField } from '@/shared/ui';
import { articleFileApi } from '../api/articleFileApi';
import { contentApi } from '../api/contentApi';
import { communityAdminPaths } from '../communityPaths';
import { ArticleBody } from './ArticleBody';
import { ArticleUnsavedGuard } from './ArticleUnsavedGuard';

import { ArticleRichEditor } from './ArticleRichEditor';
import type { UploadedArticleFile } from './ArticleUploads';
import { ArticleAttachments } from './ArticleAttachments';
import { ArticleCover } from './ArticleCover';
import { removeArticleImage, type ArticleMediaDraft } from '../model/articleMedia';

import { MutationError } from './CommunityUi';
import { EditorLayout } from './EditorLayout';
import { communityErrorMessage } from '../model/communityErrors';
import {
  ARTICLE_VISIBILITIES,
  type ArticleResponse,
  type ArticleWriteRequest,
} from '../model/contracts';
import { VISIBILITY_LABELS } from '../model/labels';

import {
  type ArticleDraft,
  type DraftErrors,
  draftFrom,
  imageUsage,
  keptMedia,
  countArticleFiles,
  MAX_ARTICLE_FILES,
  MAX_ARTICLE_MEDIA,
  mediaLimitError,
  validateDraft,
  requestFrom,
} from '../model/articleDraft';
import { ARTICLE_ERRORS } from '../model/articleLabels';

export function ArticleForm({
  tenantId,
  article,
}: {
  tenantId: string;
  article: ArticleResponse | null;
}) {
  const formId = useId();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const saved = useRef(false);
  const [draft, setDraft] = useState<ArticleDraft>(() => draftFrom(article));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [uncertainSave, setUncertainSave] = useState(false);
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
  const kept = keptMedia(draft);
  const fileCount = countArticleFiles(kept);
  const slots = Math.min(MAX_ARTICLE_FILES - fileCount, MAX_ARTICLE_MEDIA - kept.length);
  const canUpload = slots > 0;
  const uploaded = (file: UploadedArticleFile, cover = false) => {
    const item: ArticleMediaDraft = {
      key: crypto.randomUUID(),
      mediaType: file.mediaType,
      fileName: file.fileName,
      externalUrl: '',
      objectKey: file.fileId,
    };
    setDraft((current) => ({
      ...current,
      coverObjectKey: cover ? file.fileId : current.coverObjectKey,
      media: [...current.media, item],
    }));
  };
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
  /** Takes an image used neither in the text nor as cover out of the article. */
  const removeImage = (fileId: string) =>
    setDraft((current) => ({
      ...current,
      media: current.media.filter(
        (item) => item.mediaType !== 'IMAGE' || item.objectKey !== fileId,
      ),
    }));
  const editorImages = draft.media.flatMap((item) =>
    item.mediaType === 'IMAGE' && item.objectKey
      ? [
          {
            fileId: item.objectKey,
            fileName: item.fileName || 'Ảnh bài viết',
            usage: imageUsage(draft, item),
            preview: article?.media.some((original) => original.objectKey === item.objectKey)
              ? articleFileApi.published(tenantId, article.articleId, item.objectKey, 'management')
              : articleFileApi.pending(tenantId, item.objectKey),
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

  return (
    <form
      id={formId}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-5"
    >
      <ArticleUnsavedGuard
        saved={saved}
        dirty={JSON.stringify(draft) !== JSON.stringify(draftFrom(article))}
      />
      <EditorLayout
        actions={
          <>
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
            <Button
              type="submit"
              form={formId}
              loading={save.pending}
              disabled={uploading || uncertainSave}
            >
              {article && article.status !== 'DRAFT' ? 'Lưu thay đổi' : 'Lưu bản nháp'}
            </Button>
          </>
        }
        notes={
          failure || uncertainSave ? (
            <>
              <MutationError message={failure} />
              {uncertainSave ? (
                <Alert tone="warning" title="Chưa xác nhận kết quả lưu">
                  Hệ thống có thể đã lưu bài nhưng phản hồi bị gián đoạn. Nội dung bạn nhập vẫn được
                  giữ tại đây; chưa gửi lại để tránh tạo trùng hoặc ghi đè.{' '}
                  <Link
                    className="text-primary underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    to={
                      article
                        ? communityAdminPaths.article(article.articleId)
                        : communityAdminPaths.content
                    }
                  >
                    Kiểm tra bài đã lưu trong tab mới
                  </Link>
                  .
                </Alert>
              ) : null}
            </>
          ) : null
        }
        main={
          <>
            <Panel title="Bài viết">
              <TextField
                label="Tiêu đề"
                required
                maxLength={300}
                value={draft.title}
                error={errors.title}
                disabled={save.pending}
                onChange={(event) => set('title', event.target.value)}
              />
              <TextAreaField
                label="Tóm tắt"
                rows={3}
                value={draft.summary}
                error={errors.summary}
                disabled={save.pending}
                hint="Hiển thị trong danh sách tin tức."
                onChange={(event) => set('summary', event.target.value)}
              />
              <ArticleRichEditor
                value={draft.body}
                error={errors.body}
                disabled={save.pending}
                onChange={(body) => set('body', body)}
                onFormat={() => set('bodyFormat', 'MARKDOWN')}
                imageLibrary={{
                  tenantId,
                  images: editorImages,
                  disabled: uploading || save.pending,
                  slots,
                  onUploaded: uploaded,
                  onRemove: removeImage,
                  onBusy: setUploading,
                }}
              />
            </Panel>
          </>
        }
        side={
          <>
            <Button variant="outline" onClick={() => setPreview(true)}>
              Xem trước bài viết
            </Button>
            <ArticleCover
              tenantId={tenantId}
              coverObjectKey={draft.coverObjectKey}
              images={editorImages}
              body={draft.body}
              disabled={uploading || save.pending}
              canUpload={canUpload}
              onBusy={setUploading}
              onUploaded={(file) => uploaded(file, true)}
              onChange={(fileId) => set('coverObjectKey', fileId)}
            />
            <ArticleAttachments
              tenantId={tenantId}
              media={draft.media}
              full={!canUpload}
              fileCount={fileCount}
              mediaFull={kept.length >= MAX_ARTICLE_MEDIA}
              disabled={uploading || save.pending}
              error={
                mediaLimitError(fileCount, kept.length) ??
                (errors.media ? validateDraft(draft).media : undefined)
              }
              onBusy={setUploading}
              onUploaded={uploaded}
              onChange={changeMedia}
            />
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
                      disabled={save.pending}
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
          </>
        }
      />
      <FormDialog
        open={preview}
        size="xl"
        title="Xem trước bài viết"
        description="Bài hiển thị như hội viên sẽ đọc."
        onClose={() => setPreview(false)}
      >
        <article className="flex flex-col gap-4">
          <h1 className="text-[26px] leading-tight font-semibold text-fg">
            {draft.title.trim() || 'Chưa có tiêu đề'}
          </h1>
          <ArticleBody
            mode="draft"
            originalFileKeys={(article?.media ?? []).flatMap((m) =>
              m.objectKey ? [m.objectKey] : [],
            )}
            article={{
              ...requestFrom(draft),
              articleId: article?.articleId ?? '',
              tenantId,
              status: 'DRAFT',
              media: (requestFrom(draft).media ?? []).map((m, i) => ({
                articleMediaId: `preview-${i}`,
                mediaType: m.mediaType,
                fileName: m.fileName ?? null,
                objectKey: m.objectKey ?? null,
                externalUrl: m.externalUrl ?? null,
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
        </article>
      </FormDialog>
    </form>
  );
}
