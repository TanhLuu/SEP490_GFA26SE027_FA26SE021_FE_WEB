export const KNOWLEDGE_API = '/company-membership/api';
export interface AiPolicy {
  disclaimer: string;
  noEvidenceMessage: string;
  inherited: boolean;
  version: number | null;
}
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
}
export interface KnowledgeLimits {
  maxFileBytes: number;
  maxDocumentsPerTenant: number;
  allowedFileTypes: string[];
  /** Page budget enforced by the AI service (TXT/DOCX pages are estimated from length). */
  maxPages?: number;
  charactersPerPage?: number;
}
