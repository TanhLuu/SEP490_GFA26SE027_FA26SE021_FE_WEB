import type { MediaMetadata } from './contracts';

export interface ArticleMediaDraft {
  key: string;
  mediaType: MediaMetadata['mediaType'];
  fileName: string;
  externalUrl: string;
  objectKey: string | null;
}

/** Opaque location of one article file; only the community API reads it. */
export interface ArticleFileLocation {
  path: string;
  authenticated: boolean;
}

export interface ArticleEditorImage {
  fileId: string;
  fileName: string;
  preview: ArticleFileLocation;
}

export function removeArticleImage(body: string, fileId: string) {
  return body.replace(/!\[[^\]\n]*\]\(file:([a-fA-F0-9-]{36})\)/g, (match, id: string) =>
    id.toLowerCase() === fileId.toLowerCase() ? '' : match,
  );
}
