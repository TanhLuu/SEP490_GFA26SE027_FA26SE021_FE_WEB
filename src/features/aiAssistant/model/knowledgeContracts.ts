export const KNOWLEDGE_API = '/company-membership/api';
export interface AiPolicy {
  disclaimer: string;
  noEvidenceMessage: string;
  inherited: boolean;
  version: number | null;
}
export interface Citation {
  sourceType: string;
  externalSourceId: string;
  externalDocumentId: string;
  title: string | null;
  excerpt: string;
  score: number;
  sourceVersion: string;
  category?: string | null;
}
export interface KnowledgeCategory {
  code: string;
  name: string;
  status: string;
  displayOrder: number;
  version: number;
}
export interface KnowledgeDocument {
  documentId: string;
  tenantId: string;
  title: string;
  category: string;
  originalFileName: string;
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
}
