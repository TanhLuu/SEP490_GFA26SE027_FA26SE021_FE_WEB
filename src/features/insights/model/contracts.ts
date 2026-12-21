/**
 * Insights & Audit public contract: contracts/openapi/insights-audit.md.
 * Values and synchronization status come from Backend; no client aggregation.
 */

export type ReportCode = 'MEMBERSHIP' | 'TRADE_PROMOTION' | 'PAYMENT';

/** Reports are exported as Excel workbooks only. */
type ExportFormat = 'XLSX';

export type AuditCategory = 'SECURITY' | 'BUSINESS' | 'ADMIN' | 'PAYMENT' | 'PRIVILEGED_ACCESS';

export type AuditResult = 'SUCCESS' | 'FAILURE' | 'DENIED';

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

export type ReportAvailability = 'OBSERVED_DATA' | 'NOT_AVAILABLE';

export interface ReportResult {
  code: string;
  tenantId: string | null;
  period: PeriodFilter;
  current: MetricRow[];
  previous: MetricRow[];
  availability: ReportAvailability;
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

export interface EngagementDashboardRow {
  companyId: string;
  membershipId: string | null;
  companyName: string | null;
  industries: string[];
  analyzedAt: string | null;
  observations: string[];
  analysisVersion: string | null;
  recommendation: EngagementNarrativeResult | null;
  canExplain: boolean;
  assessment?: MemberAssessment | null;
  facts?: MemberAssessmentFacts | null;
  /** Latest classification of the member by the trained model (null = not evaluated yet). */
  flag?: EngagementFlag | null;
}

export const ENGAGEMENT_CLASSIFICATIONS = [
  'NEEDS_ATTENTION',
  'NORMAL',
  'INSUFFICIENT_DATA',
] as const;
export type EngagementClassification = (typeof ENGAGEMENT_CLASSIFICATIONS)[number];
export type EngagementSort = 'name' | 'attention' | 'term_end';

export interface EngagementFlag {
  classification: EngagementClassification;
  /** Non-renewal probability from the model; null when decided without it. */
  probability: number | null;
  reasons: { code: string; effect: 'RAISES' | 'LOWERS' | 'NONE'; text: string }[];
  /** Thirty-day counts now and in the thirty days before (null current = not applicable). */
  activities: { code: string; current: number | null; previous: number | null }[];
  daysToTermEnd: number | null;
  alreadyRenewed: boolean;
  evaluatedAt: string;
}

interface EngagementSummary {
  members: number;
  needsAttention: number;
  normal: number;
  insufficientData: number;
  notEvaluated: number;
  expiringSoon: number;
  activeMembers: number;
  activeMembersPrevious: number;
  needsAttentionPrevious: number | null;
  lastEvaluatedAt: string | null;
}

export interface EngagementModel {
  modelVersion: string;
  algorithm: 'logistic_regression' | 'random_forest';
  threshold: number;
  synthetic: boolean;
  trainedAt: string;
  trainingRows: number;
  testMetrics: Record<string, number>;
  /** Threshold used for this association (its own, or the model's). */
  appliedThreshold?: number | null;
  /** The probability is calibrated: about that share of similar members did not renew (training data). */
  calibrated?: boolean;
}

/** The association's own classification choices (only its administrator can change them). */
export interface EngagementSettings {
  shareForTraining: boolean;
  /** null follows the shared model's threshold. */
  threshold: number | null;
  updatedAt: string | null;
  version: number;
}

export interface EngagementEvaluationResult {
  tenantId: string;
  evaluatedAt: string;
  members: number;
  needsAttention: number;
  insufficientData: number;
  skipped: number;
  newlyFlagged: number;
  modelVersion: string | null;
}

/** "Làm mới dữ liệu" in a member's detail: `refreshed` is false when that member was updated under 30 seconds ago. */
export interface EngagementRefreshResult {
  refreshed: boolean;
  evaluatedAt: string | null;
}

/** The AI only describes what was recorded; what to do about it is `MemberCareActions`. */
interface MemberAssessment {
  observations: string[];
}

export type CareActionCode =
  'RENEWAL' | 'CONTACT' | 'EVENT' | 'SURVEY' | 'VOTE' | 'TRADE_MATCH' | 'TRADE_POST';

/** One "việc nên làm", built by fixed rules from a real record (never by the AI). */
export interface CareAction {
  code: CareActionCode;
  title: string;
  detail: string;
  /** The event, survey, vote or business need the action is about. */
  targetId: string | null;
  dueAt: string | null;
  /** The classification reason this action answers; null when it answers none. */
  because: string | null;
}

export interface MemberCareActions {
  companyId: string;
  generatedAt: string;
  items: CareAction[];
  /** Sources that could not be read; their actions are missing. */
  unavailable: ('MEMBERSHIP' | 'COMMUNITY' | 'B2B')[];
}
interface MemberAssessmentFacts {
  tenantId: string;
  companyId: string;
  membershipId: string;
  companyName: string | null;
  industries: string[];
  windowStart: string;
  windowEnd: string;
  membershipEndsAt: string | null;
  alreadyRenewed: boolean;
  activeSellPosts: number | null;
  financialRead: boolean;
  overdueInvoices: number | null;
  oldestDueAt: string | null;
  activities: { code: string; count: number; opportunities: number | null; available: boolean }[];
}

export interface EngagementDashboardPage extends PageResult<EngagementDashboardRow> {
  evaluatedAt: string;
  summary?: EngagementSummary | null;
  model?: EngagementModel | null;
}

interface EngagementNarrativeResult {
  analysisId: string;
  engagementLevel: string;
  rationaleText: string;
  duplicate: boolean;
  /** Historical RULES results are never displayed as model assessments. */
  source?: 'AI' | 'RULES';
  assessment?: MemberAssessment | null;
  facts?: MemberAssessmentFacts | null;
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
  /** Readable download name, e.g. nhat-ky-hoat-dong_14-11-2026_1832.xlsx. */
  fileName?: string;
}

/** `{ type: 'tenant', tenantId }` uses `/api/insights/tenants/{id}`; `admin` (audit) uses `/api/admin/insights`. */
export type InsightsScope = { type: 'tenant'; tenantId: string } | { type: 'admin' };

export const INSIGHTS_PERMISSIONS = {
  report: 'INSIGHTS_REPORT_READ',
  financial: 'INSIGHTS_FINANCIAL_READ',
  audit: 'INSIGHTS_AUDIT_READ',
  export: 'INSIGHTS_EXPORT',
} as const;
