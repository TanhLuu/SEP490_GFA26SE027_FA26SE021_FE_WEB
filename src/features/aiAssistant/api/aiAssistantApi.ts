import { apiRequest, apiStream, type RequestContext } from '@/core/api';
import type { AiPolicy } from '@/features/aiKnowledge';

const MEMBERSHIP = '/company-membership/api';
const id = encodeURIComponent;

export interface AssistantDocument {
  documentId: string;
  title: string;
  sourceVersion: number;
}
export interface AssistantAnswer {
  status: string;
  content: string | null;
  duplicate: boolean;
  disclaimer: string;
  citations?: AssistantCitation[];
  noEvidence?: boolean;
  readCoverage?: AssistantReadCoverage | null;
}
export interface AssistantCitation {
  sourceType: string;
  externalSourceId: string;
  externalDocumentId: string;
  sourceVersion: string;
  title: string | null;
  excerpt: string;
  score: number;
  supports?: string[];
}
export interface AssistantReadCoverage {
  documentsSelected: number;
  documentsRead: number;
  chunksRead: number;
  chunksAvailable: number | null;
  readCalls: number;
  partial: boolean;
}
export interface AssistantProgress {
  stage: 'SEARCHING' | 'READING' | 'SYNTHESIZING';
  completed: number;
  total: number;
}
export function readingProgress(value: unknown): AssistantProgress | undefined {
  if (!value || typeof value !== 'object') return;
  const progress = value as AssistantProgress;
  if (
    ['SEARCHING', 'READING', 'SYNTHESIZING'].includes(progress.stage) &&
    Number.isInteger(progress.completed) &&
    Number.isInteger(progress.total) &&
    progress.completed >= 0 &&
    progress.total >= progress.completed &&
    progress.total <= 24
  )
    return progress;
}
export interface AssistantBenefits {
  maxQuestionChars: number;
  allowances: { fieldName: string; limit: number | null; remaining: number | null }[];
}

/** A member company asking the assistant of one association. */
const member = (companyId: string, tenantId: string) =>
  `${MEMBERSHIP}/companies/${id(companyId)}/tenants/${id(tenantId)}`;
const conversations = (companyId: string, tenantId: string) =>
  `${member(companyId, tenantId)}/ai/conversations`;

export const assistantApi = {
  documents: (companyId: string, tenantId: string, signal?: AbortSignal) =>
    apiRequest<AssistantDocument[]>(`${member(companyId, tenantId)}/ai/documents`, {
      authenticated: true,
      signal,
    }),
  policy: (companyId: string, tenantId: string, signal?: AbortSignal) =>
    apiRequest<AiPolicy>(`${member(companyId, tenantId)}/ai/policy`, {
      authenticated: true,
      signal,
    }),
  benefits: (companyId: string, tenantId: string, signal?: AbortSignal) =>
    apiRequest<AssistantBenefits>(`${member(companyId, tenantId)}/membership-allowances`, {
      authenticated: true,
      signal,
    }),
  start: (companyId: string, tenantId: string, context: RequestContext = {}) =>
    apiRequest<{ conversationId: string }>(conversations(companyId, tenantId), {
      method: 'POST',
      body: {},
      authenticated: true,
      ...context,
    }),
  /** A provider delta is not an approved answer, so only the final answer is used. */
  ask: (
    companyId: string,
    tenantId: string,
    conversationId: string,
    message: string,
    clientRequestId: string,
    context: RequestContext = {},
    onProgress?: (progress: AssistantProgress) => void,
    documentIds?: string[] | null,
  ) =>
    apiStream<AssistantAnswer>(
      `${conversations(companyId, tenantId)}/${id(conversationId)}/messages/stream`,
      {
        method: 'POST',
        body: { message, clientRequestId, ...(documentIds ? { documentIds } : {}) },
        authenticated: true,
        onDelta: () => {},
        onProgress: (value) => {
          const progress = readingProgress(value);
          if (progress) onProgress?.(progress);
        },
        timeoutMs: 240000,
        ...context,
      },
    ),
  close: (
    companyId: string,
    tenantId: string,
    conversationId: string,
    context: RequestContext = {},
  ) =>
    apiRequest(`${conversations(companyId, tenantId)}/${id(conversationId)}/deactivate`, {
      method: 'POST',
      body: {},
      authenticated: true,
      ...context,
    }),
};
