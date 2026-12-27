export interface KnowledgeDocument {
  documentId: string;
  tenantId: string;
  title: string;
  originalFileName: string;
  hasOriginalFile: boolean;
  status: string;
  characterCount: number;
  pageCount: number | null;
  sourceVersion: number;
  version: number;
  failureCode?: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface KnowledgeLimits {
  maxFileBytes: number;
  maxDocumentsPerTenant: number;
  allowedFileTypes: string[];
  /** Counted and enforced by the AI service (pages are estimated from length); null while it is off. */
  maxPages: number | null;
  charactersPerPage: number | null;
}

/** File size in MB, rounded up so that a file just over the limit never shows the limit itself. */
export function megabytes(bytes: number): string {
  return (Math.ceil((bytes / 1024 / 1024) * 10) / 10).toLocaleString('vi-VN');
}

/** The one sentence about accepted files, the same on the page and in both upload dialogs. */
export function limitsText(limits: KnowledgeLimits): string {
  const pages = limits.maxPages ? ` và ${limits.maxPages} trang` : '';
  return `Nhận tệp ${limits.allowedFileTypes.join(', ')}; mỗi tệp tối đa ${megabytes(limits.maxFileBytes)} MB${pages}.`;
}

/** A document whose permanent deletion started; it no longer answers questions and can only be deleted again. */
export function isDeleting(document: KnowledgeDocument): boolean {
  return (
    document.failureCode === 'KNOWLEDGE_DOCUMENT_DELETE_PENDING' ||
    document.failureCode === 'KNOWLEDGE_DOCUMENT_DELETE_INCOMPLETE'
  );
}

/** After this long the server lets the administrator replace or delete a document still being processed. */
const PROCESSING_LIMIT_MS = 10 * 60 * 1000;

export function isStuck(document: KnowledgeDocument, now: number): boolean {
  return (
    document.status === 'PROCESSING' && now - Date.parse(document.updatedAt) >= PROCESSING_LIMIT_MS
  );
}
