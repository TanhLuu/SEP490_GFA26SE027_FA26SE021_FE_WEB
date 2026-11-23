import { type ArticleMediaDraft } from './articleMedia';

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
    })),
  };
}

export function validateDraft(draft: ArticleDraft): DraftErrors {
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

export function requestFrom(draft: ArticleDraft): ArticleWriteRequest {
  return {
    bodyFormat: draft.bodyFormat,
    coverObjectKey: draft.coverObjectKey,
    title: draft.title.trim(),
    body: draft.body,
    summary: draft.summary.trim() || null,
    visibility: draft.visibility,
    // An uploaded image that is neither in the text nor the cover is not kept with the article.
    media: draft.media
      .filter(
        (media) =>
          media.mediaType !== 'IMAGE' ||
          !media.objectKey ||
          media.objectKey === draft.coverObjectKey ||
          draft.body.includes(`file:${media.objectKey}`),
      )
      .map((media, index) =>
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
