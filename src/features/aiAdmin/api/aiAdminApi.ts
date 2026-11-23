import { apiRequest, insightsPath, platformTenantPath, type RequestContext } from '@/core/api';
import type {
  AiConnectionResult,
  AiModel,
  AiProvider,
  AiStatistics,
  AiTenantUsagePage,
  AiUsageConfiguration,
  AiUsagePolicy,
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
  usagePolicy: (signal: AbortSignal) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, { authenticated: true, signal }),
  updateUsagePolicy: (body: { configuration: AiUsageConfiguration }) =>
    apiRequest<AiUsagePolicy>(`${AI_ADMIN}/usage-policy`, {
      authenticated: true,
      replayOnUnauthorized: false,
      method: 'PUT',
      body,
    }),
  availableModels: (provider: string, signal: AbortSignal) =>
    apiRequest<{ success: boolean; code: string; models: string[] | null }>(
      `${AI_ADMIN}/providers/${encodeURIComponent(provider)}/available-models`,
      { authenticated: true, signal },
    ),
  statistics: (signal: AbortSignal) =>
    apiRequest<AiStatistics>(`${AI_ADMIN}/statistics`, { authenticated: true, signal }),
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
  providers: (signal: AbortSignal) =>
    apiRequest<AiProvider[]>(`${AI_ADMIN}/providers`, { authenticated: true, signal }),
  models: (signal: AbortSignal) =>
    apiRequest<AiModel[]>(`${AI_ADMIN}/models`, { authenticated: true, signal }),
  tenantUsage: (query: { page: number; pageSize: number; search?: string }, signal: AbortSignal) =>
    apiRequest<AiTenantUsagePage>(`${AI_ADMIN}/tenant-usage`, {
      authenticated: true,
      query: { page: query.page, pageSize: query.pageSize, search: query.search || undefined },
      signal,
    }),
  saveProvider: (code: string, body: Record<string, unknown>, context: RequestContext = {}) =>
    apiRequest(`${AI_ADMIN}/providers/${encodeURIComponent(code)}`, {
      authenticated: true,
      method: 'PUT',
      body,
      ...context,
    }),
  saveModel: (code: string, body: Record<string, unknown>, context: RequestContext = {}) =>
    apiRequest(`${AI_ADMIN}/models/${encodeURIComponent(code)}`, {
      authenticated: true,
      method: 'PUT',
      body,
      ...context,
    }),
  /** A model is identified within its provider. */
  remove: (
    kind: 'providers' | 'models',
    code: string,
    providerCode: string,
    context: RequestContext = {},
  ) =>
    apiRequest(`${AI_ADMIN}/${kind}/${encodeURIComponent(code)}`, {
      authenticated: true,
      method: 'DELETE',
      query: kind === 'models' ? { providerCode } : undefined,
      ...context,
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
