import { apiRequest, insightsPath, platformTenantPath } from '@/core/api';
import type { RequestContext } from '@/core/api/httpClient';
import type {
  AiConnectionResult,
  AiModel,
  AiProvider,
  AiModelRequest,
  AiProviderRequest,
  AiRuntimeSelectionRequest,
  AiTenantUsagePage,
  AiRuntimeStatus,
} from '../model/contracts';
import type {
  EngagementModel,
  EngagementSchedule,
  EngagementScheduleChange,
} from '../model/engagementModels';

const AI_ADMIN = platformTenantPath('/api/admin/platform/ai');

export const aiApi = {
  runtime: (signal: AbortSignal) =>
    apiRequest<AiRuntimeStatus>(`${AI_ADMIN}/runtime`, { authenticated: true, signal }),
  providers: (signal: AbortSignal) =>
    apiRequest<AiProvider[]>(`${AI_ADMIN}/providers`, { authenticated: true, signal }),
  models: (signal: AbortSignal) =>
    apiRequest<AiModel[]>(`${AI_ADMIN}/models`, { authenticated: true, signal }),
  saveProvider: (code: string, body: AiProviderRequest, context: RequestContext) =>
    apiRequest<AiProvider>(`${AI_ADMIN}/providers/${encodeURIComponent(code)}`, {
      ...context,
      authenticated: true,
      method: 'PUT',
      body,
    }),
  saveModel: (code: string, body: AiModelRequest, context: RequestContext) =>
    apiRequest<AiModel>(`${AI_ADMIN}/models/${encodeURIComponent(code)}`, {
      ...context,
      authenticated: true,
      method: 'PUT',
      body,
    }),
  remove: (
    kind: 'providers' | 'models',
    code: string,
    providerCode: string,
    context: RequestContext,
  ) =>
    apiRequest<{ deleted: boolean }>(`${AI_ADMIN}/${kind}/${encodeURIComponent(code)}`, {
      ...context,
      authenticated: true,
      method: 'DELETE',
      query: kind === 'models' ? { providerCode } : undefined,
    }),
  availableModels: (code: string, signal: AbortSignal) =>
    apiRequest<{ success: boolean; models: string[] | null }>(
      `${AI_ADMIN}/providers/${encodeURIComponent(code)}/available-models`,
      { authenticated: true, signal },
    ),
  updateRuntime: (body: AiRuntimeSelectionRequest, context: RequestContext) =>
    apiRequest<AiRuntimeStatus>(`${AI_ADMIN}/runtime`, {
      ...context,
      authenticated: true,
      method: 'PUT',
      body,
    }),
  testConnection: (
    kind: 'providers' | 'models',
    code: string,
    providerCode: string | undefined,
    signal: AbortSignal,
  ) =>
    apiRequest<AiConnectionResult>(`${AI_ADMIN}/${kind}/${encodeURIComponent(code)}/test`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'POST',
      body: providerCode ? { providerCode } : {},
      signal,
    }),
  tenantUsage: (query: { page: number; pageSize: number; search?: string }, signal: AbortSignal) =>
    apiRequest<AiTenantUsagePage>(`${AI_ADMIN}/tenant-usage`, {
      authenticated: true,
      query: { page: query.page, pageSize: query.pageSize, search: query.search || undefined },
      signal,
    }),
};

export const engagementApi = {
  model: (signal: AbortSignal) =>
    apiRequest<EngagementModel>(`${AI_ADMIN}/engagement-model`, { authenticated: true, signal }),
  schedule: (signal: AbortSignal) =>
    apiRequest<EngagementSchedule>(insightsPath('/api/admin/insights/engagement-schedule'), {
      authenticated: true,
      signal,
    }),
  /** The schedule and the shared threshold are one record: always send both. */
  updateSchedule: (body: EngagementScheduleChange, signal?: AbortSignal) =>
    apiRequest<EngagementSchedule>(insightsPath('/api/admin/insights/engagement-schedule'), {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
      signal,
    }),
};
