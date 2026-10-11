/**
 * Insights & Audit public contract: contracts/openapi/insights-audit.md.
 * Values and synchronization status come from Backend; no client aggregation.
 */

export const REPORT_CODES = [
  'MEMBERSHIP',
  'EVENT_AND_COMMUNICATION',
  'TRADE_PROMOTION',
  'PAYMENT',
  'ENGAGEMENT',
  'PLATFORM',
] as const;
export type ReportCode = (typeof REPORT_CODES)[number];

export const EXPORT_FORMATS = ['CSV', 'XLSX', 'PDF'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const AUDIT_CATEGORIES = [
  'SECURITY',
  'BUSINESS',
  'ADMIN',
  'PAYMENT',
  'PRIVILEGED_ACCESS',
] as const;
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

export const AUDIT_RESULTS = ['SUCCESS', 'FAILURE', 'DENIED'] as const;
export type AuditResult = (typeof AUDIT_RESULTS)[number];

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export interface PeriodFilter {
  start: string;
  end: string;
}

export interface PageResult<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
  /** Platform lifecycle reconciliation only; absent on tenant/engagement pages. */
  synchronization?: {
    status: 'UPDATED' | 'UNAVAILABLE' | 'NOT_CONFIGURED';
    lastSynchronizedAt: string | null;
  } | null;
}

export interface MetricRow {
  code: string;
  unit: string;
  semantics: string;
  dimensionType: string;
  dimensionId: string | null;
  dimensionLabel: string | null;
  value: number;
  start: string;
  end: string;
  capturedAt: string;
}

export type ReportAvailability = 'OBSERVED_DATA' | 'NOT_AVAILABLE' | 'LATEST_AI_PROJECTION';

export interface TenantReportBreakdown {
  tenantId: string;
  metrics: MetricRow[];
}
export interface MetricTrendPoint {
  code: string;
  semantics: string;
  start: string;
  end: string;
  value: number;
  capturedAt: string;
  sourceTenantCount: number;
}
export interface ReportResult {
  code: string;
  tenantId: string | null;
  period: PeriodFilter;
  current: MetricRow[];
  previous: MetricRow[];
  availability: ReportAvailability;
  aggregationScope?: string | null;
  sourceTenantCount?: number | null;
  /** Admin-only details; no missing days/metrics are filled with zero. */
  tenantBreakdown?: TenantReportBreakdown[] | null;
  trend?: MetricTrendPoint[] | null;
}

/** AuditFilter (POST body) and the GET query fields of the same names (PascalCase as published). */
export interface AuditFilter {
  start: string;
  end: string;
  category: AuditCategory | null;
  action: string | null;
  resourceType: string | null;
  resourceId: string | null;
  actorId: string | null;
  result: AuditResult | null;
  correlationId: string | null;
  page: number;
  size: number;
}

export interface AuditEvent {
  auditEventId: string;
  tenantId: string | null;
  category: AuditCategory;
  action: string;
  actorType: 'ACCOUNT' | 'SYSTEM' | 'PROVIDER';
  actorId: string | null;
  resourceType: string;
  resourceId: string | null;
  result: AuditResult;
  ipAddress: string | null;
  correlationId: string | null;
  /** JSON-containing string, shown verbatim (no client expansion contract). */
  metadata: string | null;
  occurredAt: string;
  ingestedAt: string;
}

export interface EngagementRiskProjection {
  engagementRiskProjectionId: string;
  tenantId: string;
  companyId: string;
  membershipId: string | null;
  score: number;
  riskLevel: RiskLevel;
  explanationSummary: string | null;
  sourceCalculatedAt: string;
  updatedAt: string;
}

export interface AnalyzeResult {
  status: 'APPLIED' | 'REPLAY' | 'STALE';
}

export interface ExportInput {
  reportCode: ReportCode;
  format: ExportFormat;
  period: PeriodFilter;
}

export type ExportJobStatus = 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED' | 'EXPIRED';

export interface ExportStatus {
  id: string;
  /** Report code, or `AUDIT`. */
  kind: string;
  status: ExportJobStatus;
  format: string | null;
  requestedAt: string;
  completedAt: string | null;
  expiresAt: string | null;
  checksum: string | null;
}

/** `{ type: 'tenant', tenantId }` uses `/api/insights/tenants/{id}`; `admin` uses `/api/admin/insights`. */
export type InsightsScope = { type: 'tenant'; tenantId: string } | { type: 'admin' };

export const INSIGHTS_PERMISSIONS = {
  report: 'INSIGHTS_REPORT_READ',
  financial: 'INSIGHTS_FINANCIAL_READ',
  audit: 'INSIGHTS_AUDIT_READ',
  export: 'INSIGHTS_EXPORT',
} as const;
