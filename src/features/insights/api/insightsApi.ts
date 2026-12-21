import { apiDownload, apiRequest, insightsPath } from '@/core/api';
import type {
  AuditEvent,
  AuditFilter,
  EngagementNarrativeJob,
  EngagementDashboardPage,
  EngagementClassification,
  EngagementEvaluationResult,
  EngagementRefreshResult,
  EngagementSettings,
  EngagementSort,
  ExportInput,
  ExportStatus,
  InsightsScope,
  MemberCareActions,
  PageResult,
  PeriodFilter,
  ReportCode,
  ReportResult,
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
    query: {
      page: number;
      size: number;
      classification?: EngagementClassification | null;
      sort?: EngagementSort;
    },
    signal?: AbortSignal,
  ) =>
    get<EngagementDashboardPage>(`/api/insights/tenants/${e(tenantId)}/engagement`, signal, {
      page: query.page,
      size: query.size,
      classification: query.classification,
      sort: query.sort,
    }),
  /** Classify every member now (at most every 10 minutes per association). */
  evaluateEngagement: (tenantId: string, signal?: AbortSignal) =>
    post<EngagementEvaluationResult>(
      `/api/insights/tenants/${e(tenantId)}/engagement/evaluations`,
      {},
      signal,
    ),
  /** Reclassify one member from current activity (no AI text); other members are left as they are. */
  refreshMemberEngagement: (tenantId: string, companyId: string, signal?: AbortSignal) =>
    post<EngagementRefreshResult>(
      `/api/insights/tenants/${e(tenantId)}/engagement/${e(companyId)}/refresh`,
      {},
      signal,
    ),
  /** "Việc nên làm" of one member, from events, surveys, votes and business needs open now. No AI allowance. */
  careActions: (tenantId: string, companyId: string, signal?: AbortSignal) =>
    get<MemberCareActions>(
      `/api/insights/tenants/${e(tenantId)}/engagement/${e(companyId)}/care-actions`,
      signal,
    ),
  engagementSettings: (tenantId: string, signal?: AbortSignal) =>
    get<EngagementSettings>(`/api/insights/tenants/${e(tenantId)}/engagement/settings`, signal),
  updateEngagementSettings: (
    tenantId: string,
    body: { shareForTraining: boolean; threshold: number | null; version: number },
    signal?: AbortSignal,
  ) =>
    apiRequest<EngagementSettings>(
      insightsPath(`/api/insights/tenants/${e(tenantId)}/engagement/settings`),
      {
        method: 'PUT',
        authenticated: true,
        replayOnUnauthorized: false,
        body,
        signal,
      },
    ),
  queueReportExport: (scope: InsightsScope, input: ExportInput, signal?: AbortSignal) =>
    post<ExportStatus>(`${base(scope)}/report-exports`, input, signal),
  queueAuditExport: (scope: InsightsScope, filter: AuditFilter, signal?: AbortSignal) =>
    post<ExportStatus>(`${base(scope)}/audit-exports`, filter, signal),
  /** The caller's own exports in this scope, newest first (files stay downloadable until they expire). */
  exports: (scope: InsightsScope, signal?: AbortSignal) =>
    get<ExportStatus[]>(`${base(scope)}/exports`, signal),
  exportStatus: (scope: InsightsScope, kind: ExportKind, id: string, signal?: AbortSignal) =>
    get<ExportStatus>(`${base(scope)}/${exportSegment(kind)}/${e(id)}`, signal),
  download: (scope: InsightsScope, kind: ExportKind, id: string, signal?: AbortSignal) =>
    apiDownload(insightsPath(`${base(scope)}/${exportSegment(kind)}/${e(id)}/download`), {
      authenticated: true,
      signal,
    }),
};
