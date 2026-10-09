import { apiDownload, apiRequest, insightsPath } from '@/core/api';
import type {
  AnalyzeResult,
  AuditEvent,
  AuditFilter,
  EngagementRiskProjection,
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
    Page: filter.page,
    Size: filter.size,
  };
}

export type ExportKind = 'report' | 'audit';
const exportSegment = (kind: ExportKind) =>
  kind === 'report' ? 'report-exports' : 'audit-exports';

export const insightsApi = {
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
