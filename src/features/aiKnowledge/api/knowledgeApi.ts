import { apiDownload, apiRequest, type HttpMethod, type RequestContext } from '@/core/api';
import type { AiPolicy, KnowledgeDocument, KnowledgeLimits } from '../model/knowledgeContracts';

const MEMBERSHIP = '/company-membership/api';
const DOCUMENTS = `${MEMBERSHIP}/association/knowledge-documents`;
const POLICY = `${MEMBERSHIP}/association/ai-policy`;
const id = encodeURIComponent;

/** Association-side knowledge documents and AI answer policy; every call is scoped by tenantId. */
const send = <T>(
  path: string,
  tenantId: string,
  method: HttpMethod,
  body: unknown,
  context: RequestContext = {},
) => apiRequest<T>(path, { method, body, query: { tenantId }, authenticated: true, ...context });
const read = <T>(path: string, tenantId: string, signal?: AbortSignal) =>
  apiRequest<T>(path, { query: { tenantId }, authenticated: true, signal });

export const knowledgeApi = {
  documents: (tenantId: string, signal?: AbortSignal) =>
    read<KnowledgeDocument[]>(DOCUMENTS, tenantId, signal),
  limits: (tenantId: string, signal?: AbortSignal) =>
    read<KnowledgeLimits>(`${DOCUMENTS}/limits`, tenantId, signal),
  upload: (tenantId: string, body: FormData, context?: RequestContext) =>
    send(DOCUMENTS, tenantId, 'POST', body, context),
  uploadVersion: (tenantId: string, documentId: string, body: FormData, context?: RequestContext) =>
    send(`${DOCUMENTS}/${id(documentId)}/versions`, tenantId, 'POST', body, context),
  activate: (tenantId: string, documentId: string, version: number, context?: RequestContext) =>
    send(`${DOCUMENTS}/${id(documentId)}/activate`, tenantId, 'POST', { version }, context),
  deactivate: (tenantId: string, documentId: string, version: number, context?: RequestContext) =>
    send(`${DOCUMENTS}/${id(documentId)}`, tenantId, 'DELETE', { version }, context),
  purge: (tenantId: string, documentId: string, version: number, context?: RequestContext) =>
    send(`${DOCUMENTS}/${id(documentId)}/purge`, tenantId, 'POST', { version }, context),
  download: (tenantId: string, documentId: string, signal?: AbortSignal) =>
    apiDownload(`${DOCUMENTS}/${id(documentId)}/download`, {
      authenticated: true,
      query: { tenantId },
      signal,
    }),
  policy: (tenantId: string, signal?: AbortSignal) => read<AiPolicy>(POLICY, tenantId, signal),
  savePolicy: (
    tenantId: string,
    values: { disclaimer: string; noEvidenceMessage: string },
    version: number | null | undefined,
    context?: RequestContext,
  ) => send(POLICY, tenantId, 'PUT', { ...values, version }, context),
  resetPolicy: (tenantId: string, version: number | null | undefined, context?: RequestContext) =>
    send(POLICY, tenantId, 'DELETE', { version }, context),
};
