import { apiDownload, apiRequest, insightsPath } from '@/core/api';
import type {
  AnalyzeResult,
  AuditEvent,
  AuditFilter,
  EngagementNarrativeJob,
  EngagementPolicy,
  EngagementPolicyInput,
  EngagementRiskProjection,
  SignalDefinition,
  SignalDefinitionInput,
  ExportInput,
  ExportStatus,
  InsightsScope,
  PageResult,
  PeriodFilter,
  ReportCode,
  ReportResult,
  RiskLevel,
} from '../model/contracts';

const e = encodeURIComponent;

/** Tenant routes carry the IAM-resolved tenant; admin routes have no tenant segment at all. */
function base(scope: InsightsScope): `/api/${string}` {
  return scope.type === 'tenant'
    ? `/api/insights/tenants/${e(scope.tenantId)}`
    : '/api/admin/insights';
}

const get = <T>(
  path: `/api/${string}`,
  signal?: AbortSignal,
  query?: Record<string, string | number | null | undefined>,
) => apiRequest<T>(insightsPath(path), { authenticated: true, signal, query });

/** Export/analyze POSTs are not deduplicated by the Backend: never auto-replay them. */
const post = <T>(path: `/api/${string}`, body?: unknown, signal?: AbortSignal) =>
  apiRequest<T>(insightsPath(path), {
    method: 'POST',
    authenticated: true,
    body,
    signal,
    replayOnUnauthorized: false,
  });

/** Versioned configuration writes carry expectedVersion; a stale version is rejected, never replayed. */
const send = <T>(method: 'PUT', path: `/api/${string}`, body: unknown, signal?: AbortSignal) =>
  apiRequest<T>(insightsPath(path), {
    method,
    authenticated: true,
    body,
    signal,
    replayOnUnauthorized: false,
  });

/** Audit query names as published (Start, End, Category, …); null filters are omitted. */
function auditQuery(filter: AuditFilter) {
  return {
    Start: filter.start,
    End: filter.end,
    Category: filter.category,
    Action: filter.action,
    ResourceType: filter.resourceType,
    ResourceId: filter.resourceId,
    ActorId: filter.actorId,
    Result: filter.result,
    CorrelationId: filter.correlationId,
    Search: filter.search,
    Page: filter.page,
    Size: filter.size,
  };
}

export type ExportKind = 'report' | 'audit';
const exportSegment = (kind: ExportKind) =>
  kind === 'report' ? 'report-exports' : 'audit-exports';

export const insightsApi = {
  queueNarrative: (
    tenant: string,
    company: string,
    clientRequestId: string,
    signal?: AbortSignal,
  ) =>
    post<EngagementNarrativeJob>(
      `/api/insights/tenants/${e(tenant)}/engagement/${e(company)}/ai-analysis`,
      { clientRequestId },
      signal,
    ),
  narrativeJob: (tenant: string, jobId: string, signal?: AbortSignal) =>
    get<EngagementNarrativeJob>(
      `/api/insights/tenants/${e(tenant)}/engagement/ai-analysis/jobs/${e(jobId)}`,
      signal,
    ),
  report: (scope: InsightsScope, code: ReportCode, period: PeriodFilter, signal?: AbortSignal) =>
    get<ReportResult>(`${base(scope)}/reports/${e(code)}`, signal, {
      Start: period.start,
      End: period.end,
    }),
  audit: (scope: InsightsScope, filter: AuditFilter, signal?: AbortSignal) =>
    get<PageResult<AuditEvent>>(`${base(scope)}/audit`, signal, auditQuery(filter)),
  /** Tenant only: there is no admin/global engagement route. */
  engagement: (
    tenantId: string,
    query: { page: number; size: number; riskLevel?: RiskLevel | null },
    signal?: AbortSignal,
  ) =>
    get<PageResult<EngagementRiskProjection>>(
      `/api/insights/tenants/${e(tenantId)}/engagement`,
      signal,
      {
        page: query.page,
        size: query.size,
        riskLevel: query.riskLevel ?? null,
      },
    ),
  /** Recalculates one already-listed company; no body. Read the list again for the projection. */
  analyze: (tenantId: string, companyId: string, signal?: AbortSignal) =>
    post<AnalyzeResult>(
      `/api/insights/tenants/${e(tenantId)}/engagement/${e(companyId)}/analyze`,
      undefined,
      signal,
    ),
  /** Signal catalog: readable by SA and by association readers of engagement; edited by SA only. */
  signals: (scope: InsightsScope, signal?: AbortSignal) =>
    get<SignalDefinition[]>(`${base(scope)}/engagement-signals`, signal),
  saveSignal: (code: string, input: SignalDefinitionInput, signal?: AbortSignal) =>
    send<SignalDefinition>(
      'PUT',
      `/api/admin/insights/engagement-signals/${e(code)}`,
      input,
      signal,
    ),
  /** Tenant: its override, or the platform default with `inherited: true`. Admin: the platform default. */
  policy: (scope: InsightsScope, signal?: AbortSignal) =>
    get<EngagementPolicy>(`${base(scope)}/engagement-policy`, signal),
  savePolicy: (scope: InsightsScope, input: EngagementPolicyInput, signal?: AbortSignal) =>
    send<EngagementPolicy>('PUT', `${base(scope)}/engagement-policy`, input, signal),
  /** Drops the association override so the platform default applies again. */
  resetPolicy: (tenantId: string, expectedVersion: number, signal?: AbortSignal) =>
    apiRequest<EngagementPolicy>(
      insightsPath(`/api/insights/tenants/${e(tenantId)}/engagement-policy`),
      {
        method: 'DELETE',
        authenticated: true,
        query: { expectedVersion },
        signal,
        replayOnUnauthorized: false,
      },
    ),
  queueReportExport: (scope: InsightsScope, input: ExportInput, signal?: AbortSignal) =>
    post<ExportStatus>(`${base(scope)}/report-exports`, input, signal),
  queueAuditExport: (scope: InsightsScope, filter: AuditFilter, signal?: AbortSignal) =>
    post<ExportStatus>(`${base(scope)}/audit-exports`, filter, signal),
  exportStatus: (scope: InsightsScope, kind: ExportKind, id: string, signal?: AbortSignal) =>
    get<ExportStatus>(`${base(scope)}/${exportSegment(kind)}/${e(id)}`, signal),
  download: (scope: InsightsScope, kind: ExportKind, id: string, signal?: AbortSignal) =>
    apiDownload(insightsPath(`${base(scope)}/${exportSegment(kind)}/${e(id)}/download`), {
      authenticated: true,
      signal,
    }),
};
