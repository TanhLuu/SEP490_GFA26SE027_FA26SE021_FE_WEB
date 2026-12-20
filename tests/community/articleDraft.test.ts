import { expect, test } from 'vitest';
import {
  draftFrom,
  imageUsage,
  keptMedia,
  requestFrom,
  validateDraft,
} from '@/features/community/model/articleDraft';
import type { ArticleMediaDraft } from '@/features/community/model/articleMedia';
import type { ArticleResponse } from '@/features/community/model/contracts';

const legacyId = '44444444-4444-4444-8444-444444444444';
const inlineId = '22222222-2222-4222-8222-222222222222';
const uploadId = '55555555-5555-4555-8555-555555555555';

function saved(overrides: Partial<ArticleResponse> = {}): ArticleResponse {
  return {
    articleId: 'article-a',
    tenantId: 'tenant-a',
    title: 'Tin cũ',
    summary: null,
    body: 'Nội dung',
    bodyFormat: 'MARKDOWN',
    coverObjectKey: null,
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    media: [],
    authorAccountId: 'author-a',
    publishedAt: '2026-12-01T00:00:00Z',
    createdAt: '',
    updatedAt: '',
    version: 3,
    ...overrides,
  };
}
const image = (id: string, key = id) => ({
  articleMediaId: key,
  mediaType: 'IMAGE' as const,
  fileName: `${key}.png`,
  objectKey: id,
  externalUrl: null,
  sortOrder: 0,
});
function first(draft: { media: ArticleMediaDraft[] }): ArticleMediaDraft {
  const [media] = draft.media;
  if (!media) throw new Error('the draft has no media');
  return media;
}
const file = (index: number): ArticleMediaDraft => ({
  key: `file-${index}`,
  mediaType: 'FILE',
  fileName: `file-${index}.pdf`,
  externalUrl: '',
  objectKey: `file-${index}`,
});

test('an older image attached outside the text is kept when only the title changes', () => {
  const draft = { ...draftFrom(saved({ media: [image(legacyId)] })), title: 'Tin cũ (đã sửa)' };

  expect(imageUsage(draft, first(draft))).toBe('attached');
  expect(requestFrom(draft).media).toEqual([expect.objectContaining({ objectKey: legacyId })]);
});

test('an image removed from the text is dropped and frees its place', () => {
  const draft = draftFrom(saved({ body: `![Ảnh](file:${inlineId})`, media: [image(inlineId)] }));
  expect(keptMedia(draft)).toHaveLength(1);

  const edited = { ...draft, body: 'Nội dung không còn ảnh' };

  expect(imageUsage(edited, first(edited))).toBe('unused');
  expect(keptMedia(edited)).toHaveLength(0);
  expect(requestFrom(edited).media).toEqual([]);
});

test('uploads not used in the text or as cover do not count toward the 10-item limit', () => {
  const upload: ArticleMediaDraft = {
    key: 'upload',
    mediaType: 'IMAGE',
    fileName: 'moi.png',
    externalUrl: '',
    objectKey: uploadId,
  };
  const draft = {
    ...draftFrom(saved()),
    media: [
      ...Array.from({ length: 10 }, (_, index) => file(index)),
      upload,
      { ...upload, key: 'b' },
    ],
  };

  expect(keptMedia(draft)).toHaveLength(10);
  expect(validateDraft(draft).media).toBeUndefined();
  expect(validateDraft({ ...draft, media: [...draft.media, file(10)] }).media).toBe(
    'Mỗi bài tối đa 10 tệp, gồm ảnh bìa, ảnh trong bài và tài liệu đính kèm.',
  );
});

test('a reused cover and nine documents fit alongside a video link', () => {
  const draft = draftFrom(
    saved({
      coverObjectKey: legacyId,
      media: [image(legacyId)],
      body: '![Cover](file:' + legacyId + ')',
    }),
  );
  draft.media.push(...Array.from({ length: 9 }, (_, index) => file(index)), {
    key: 'video',
    fileName: '',
    mediaType: 'VIDEO_LINK',
    externalUrl: 'https://example.org/clip',
    objectKey: null,
  });
  expect(validateDraft(draft).media).toBeUndefined();
  expect(requestFrom(draft).media).toHaveLength(11);
  draft.media.push(file(9));
  expect(validateDraft(draft).media).toContain('10 tệp');
});

test('a cover counts as used even when the text does not show it', () => {
  const draft = draftFrom(saved({ coverObjectKey: legacyId, media: [image(legacyId)] }));

  expect(imageUsage(draft, first(draft))).toBe('used');
  expect(first(draft).standalone).toBeUndefined();
});
