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
  ModelSource,
  TrainingData,
  TrainingParameters,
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
  remove: (id: string, signal?: AbortSignal) =>
    apiRequest<{ deleted: boolean }>(`${AI_ADMIN}/engagement-models/${encodeURIComponent(id)}`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'DELETE',
      signal,
    }),
  models: (signal: AbortSignal) =>
    apiRequest<EngagementModel[]>(`${AI_ADMIN}/engagement-models`, { authenticated: true, signal }),
  train: (
    body: { source: ModelSource; activate: boolean; parameters: TrainingParameters },
    signal?: AbortSignal,
  ) =>
    apiRequest<EngagementModel>(`${AI_ADMIN}/engagement-models/train`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'POST',
      body,
      signal,
    }),
  activate: (id: string, signal?: AbortSignal) =>
    apiRequest<EngagementModel>(
      `${AI_ADMIN}/engagement-models/${encodeURIComponent(id)}/activate`,
      {
        authenticated: true,
        replayOnUnauthorized: false,
        method: 'POST',
        body: {},
        signal,
      },
    ),
  /** null restores the threshold suggested by training. */
  threshold: (id: string, threshold: number | null, signal?: AbortSignal) =>
    apiRequest<EngagementModel>(
      `${AI_ADMIN}/engagement-models/${encodeURIComponent(id)}/threshold`,
      {
        authenticated: true,
        replayOnUnauthorized: false,
        method: 'PUT',
        body: { threshold },
        signal,
      },
    ),
  trainingData: (signal: AbortSignal) =>
    apiRequest<TrainingData>(insightsPath('/api/admin/insights/engagement-training-data'), {
      authenticated: true,
      query: { countsOnly: 'true' },
      signal,
    }),
  schedule: (signal: AbortSignal) =>
    apiRequest<EngagementSchedule>(insightsPath('/api/admin/insights/engagement-schedule'), {
      authenticated: true,
      signal,
    }),
  updateSchedule: (
    body: { enabled: boolean; intervalHours: number; runAtHour: number; version: number },
    signal?: AbortSignal,
  ) =>
    apiRequest<EngagementSchedule>(insightsPath('/api/admin/insights/engagement-schedule'), {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
      signal,
    }),
};
