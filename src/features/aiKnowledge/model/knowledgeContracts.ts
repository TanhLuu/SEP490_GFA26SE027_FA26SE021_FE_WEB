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
  /** Page budget enforced by the AI service (TXT/DOCX pages are estimated from length). */
  maxPages?: number;
  charactersPerPage?: number;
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
