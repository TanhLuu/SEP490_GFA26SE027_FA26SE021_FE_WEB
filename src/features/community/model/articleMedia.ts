import type { MediaMetadata } from './contracts';

export interface ArticleMediaDraft {
  key: string;
  mediaType: MediaMetadata['mediaType'];
  fileName: string;
  externalUrl: string;
  objectKey: string | null;
}

export interface ArticleEditorImage {
  fileId: string;
  fileName: string;
  previewPath: string;
}

export function articleImageMarkup(fileId: string, fileName: string) {
  const alt = fileName.replace(/[[\]\r\n]/g, ' ').trim() || 'Ảnh bài viết';
  return `![${alt}](file:${fileId})`;
}

export function removeArticleImage(body: string, fileId: string) {
  return body.replace(/!\[[^\]\n]*\]\(file:([a-fA-F0-9-]{36})\)/g, (match, id: string) =>
    id.toLowerCase() === fileId.toLowerCase() ? '' : match,
  );
}
