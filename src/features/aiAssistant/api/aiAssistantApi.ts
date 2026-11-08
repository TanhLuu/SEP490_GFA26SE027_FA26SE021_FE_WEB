import { apiRequest, apiStream, type RequestContext } from '@/core/api';
import type { AiPolicy } from '@/features/aiKnowledge';

const MEMBERSHIP = '/company-membership/api';
const id = encodeURIComponent;

export interface AssistantAnswer {
  status: string;
  content: string | null;
  duplicate: boolean;
  disclaimer: string;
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
  ) =>
    apiStream<AssistantAnswer>(
      `${conversations(companyId, tenantId)}/${id(conversationId)}/messages/stream`,
      {
        method: 'POST',
        body: { message, clientRequestId },
        authenticated: true,
        onDelta: () => {},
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
