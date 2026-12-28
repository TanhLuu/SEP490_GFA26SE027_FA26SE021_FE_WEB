import { type ArticleImageUsage, type ArticleMediaDraft } from './articleMedia';

import {
  type ArticleResponse,
  type ArticleVisibility,
  type ArticleWriteRequest,
} from './contracts';

export interface ArticleDraft {
  bodyFormat: 'TEXT' | 'MARKDOWN';
  coverObjectKey: string | null;
  title: string;
  summary: string;
  body: string;
  visibility: ArticleVisibility;
  media: ArticleMediaDraft[];
}

export type DraftErrors = Partial<Record<'title' | 'body' | 'summary' | 'media', string>>;

export function draftFrom(article: ArticleResponse | null): ArticleDraft {
  return {
    bodyFormat: article?.bodyFormat ?? (article ? 'TEXT' : 'MARKDOWN'),
    coverObjectKey: article?.coverObjectKey ?? null,
    title: article?.title ?? '',
    summary: article?.summary ?? '',
    body: article?.body ?? '',
    visibility: article?.visibility ?? 'MEMBERS_ONLY',
    media: (article?.media ?? []).map((media) => ({
      key: media.articleMediaId,
      mediaType: media.mediaType,
      fileName: media.fileName ?? '',
      externalUrl: media.externalUrl ?? '',
      objectKey: media.objectKey,
      // Older articles attached images outside the text; editing anything else must not drop them.
      ...(media.mediaType === 'IMAGE' &&
      media.objectKey &&
      media.objectKey !== article?.coverObjectKey &&
      !article?.body.includes(`file:${media.objectKey}`)
        ? { standalone: true }
        : {}),
    })),
  };
}

export function imageUsage(
  draft: Pick<ArticleDraft, 'body' | 'coverObjectKey'>,
  media: ArticleMediaDraft,
): ArticleImageUsage {
  if (media.objectKey === draft.coverObjectKey || draft.body.includes(`file:${media.objectKey}`))
    return 'used';
  return media.standalone ? 'attached' : 'unused';
}

/**
 * What is saved with the article. The file limit, the preview and the request all count this, so an
 * image removed from the text no longer takes a place.
 */
export function keptMedia(draft: ArticleDraft): ArticleMediaDraft[] {
  return draft.media.filter(
    (media) =>
      media.mediaType !== 'IMAGE' || !media.objectKey || imageUsage(draft, media) !== 'unused',
  );
}

export const MAX_ARTICLE_FILES = 10;
export const MAX_ARTICLE_MEDIA = 50;
const FILE_LIMIT_MESSAGE =
  'Mỗi bài tối đa 10 tệp, gồm ảnh bìa, ảnh trong bài và tài liệu đính kèm.';

export function countArticleFiles(media: readonly { mediaType: string }[]) {
  return media.filter((item) => item.mediaType === 'IMAGE' || item.mediaType === 'FILE').length;
}

export function mediaLimitError(fileCount: number, total: number) {
  if (fileCount > MAX_ARTICLE_FILES) return FILE_LIMIT_MESSAGE;
  if (total > MAX_ARTICLE_MEDIA) return 'Mỗi bài tối đa 50 tệp và liên kết cộng lại.';
  return undefined;
}

export function validateDraft(draft: ArticleDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = 'Vui lòng nhập tiêu đề.';
  else if (draft.title.length > 300) errors.title = 'Tiêu đề tối đa 300 ký tự.';
  if (!draft.body.trim()) errors.body = 'Vui lòng nhập nội dung bài viết.';
  else if (draft.body.length > 1_000_000) errors.body = 'Nội dung tối đa 1.000.000 ký tự.';
  const media = keptMedia(draft);
  const limitError = mediaLimitError(countArticleFiles(media), media.length);
  if (limitError) errors.media = limitError;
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

export function requestFrom(draft: ArticleDraft): ArticleWriteRequest {
  return {
    bodyFormat: draft.bodyFormat,
    coverObjectKey: draft.coverObjectKey,
    title: draft.title.trim(),
    body: draft.body,
    summary: draft.summary.trim() || null,
    visibility: draft.visibility,
    // An image uploaded here and used neither in the text nor as cover is not kept with the article.
    media: keptMedia(draft).map((media, index) =>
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
