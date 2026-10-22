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

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'UNKNOWN'] as const;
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
  search?: string | null;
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
  riskProbability?: number | null;
  mlModelVersion?: string | null;
  mlStatus?:
    | 'PREDICTED'
    | 'DEMO_PREDICTED'
    | 'RULES_ONLY'
    | 'MODEL_UNAVAILABLE'
    | 'INSUFFICIENT_DATA'
    | null;
  engagementRiskProjectionId: string;
  tenantId: string;
  companyId: string;
  membershipId: string | null;
  /** Normalized activity score; null when no meaningful activity opportunities exist. */
  score: number | null;
  riskLevel: RiskLevel;
  availablePoints: number;
  renewalStatus: 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'NONE';
  membershipEndsAt: string | null;
  renewed: boolean;
  explanationSummary: string | null;
  sourceCalculatedAt: string;
  updatedAt: string;
  /** Activity analyses only (engagement-risk-v3; policy prefix activity-v3). */
  policyVersion?: string | null;
  windowDays?: number | null;
  /** JSON array of measured contributions and whether each criterion applies in this window. */
  contributionsJson?: string | null;
  highRiskNotifiedAt?: string | null;
}

export interface SignalContribution {
  code: string;
  value: number;
  points: number;
  available: boolean;
}

/** Signal catalog row (platform data). Code is the owner service's measurement point. */
export interface SignalDefinition {
  code: string;
  name: string;
  description: string | null;
  sourceService: string;
  direction: 'POSITIVE';
  status: 'ACTIVE' | 'INACTIVE';
  displayOrder: number;
  version: number;
}

export type SignalDefinitionInput = Omit<SignalDefinition, 'code' | 'version'> & {
  expectedVersion: number | null;
};

export interface SignalWeight {
  code: string;
  weight: number;
  cap: number;
}

/** Scoring policy. For a tenant, `inherited` means the platform default currently applies. */
export interface EngagementPolicy {
  tenantId: string | null;
  inherited: boolean;
  windowDays: number;
  baseScore: number;
  lowThreshold: number;
  mediumThreshold: number;
  expiringWithinDays: number;
  autoAnalysisEnabled: boolean;
  analysisIntervalHours: number;
  notifyOnHighRisk: boolean;
  version: number;
  updatedAt: string;
  weights: SignalWeight[];
}

export type EngagementPolicyInput = Omit<
  EngagementPolicy,
  'tenantId' | 'inherited' | 'version' | 'updatedAt'
> & {
  expectedVersion: number | null;
};

export interface AnalyzeResult {
  status: 'APPLIED' | 'REPLAY' | 'STALE';
}

export interface EngagementNarrativeResult {
  analysisId: string;
  engagementLevel: string;
  rationaleText: string;
  duplicate: boolean;
  /** RULES: the AI could not answer acceptably, so the scoring summary is shown instead. */
  source?: 'AI' | 'RULES';
}

/** Durable explanation job; status reads are scoped to the requesting account and tenant. */
export interface EngagementNarrativeJob {
  jobId: string;
  tenantId: string;
  companyId: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  requestedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  retryAfterSeconds: number;
  result: EngagementNarrativeResult | null;
  errorCode: string | null;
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
