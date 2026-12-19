# Insights & Audit — current Web contract

## Member refresh (local integration trial)

`POST /api/insights/tenants/{tenantId}/engagement/{companyId}/refresh` through the existing Insights Gateway prefix
refreshes one member's activity and classification, without generating LLM text or consuming an AI-analysis allowance.
It requires the existing member-support authorization and ADVANCED_ANALYTICS. Response: `{refreshed:boolean,evaluatedAt:string|null}`.
Within 30 seconds, `refreshed=false`; before an association's first evaluation, it returns 409 ENGAGEMENT_NOT_EVALUATED.
The detail sheet reloads after refresh or after queuing AI analysis. The association-wide evaluation still has a ten-minute cooldown.

Verified from Backend ReportingController, ReportingService and PackageAccess (2026-10-24).

Tenant base is `/api/insights/tenants/{tenantId}`: reports, report exports, audit and
audit exports. Admin base `/api/admin/insights` serves platform-wide audit, audit exports and
member-support model information only; there are no admin report or report-export routes. Web calls Gateway
prefix `/insights-audit`. The SA tenant-monitoring dashboard reads Platform
`GET /api/admin/platform/overview` live instead of Insights snapshots.

- Report families: MEMBERSHIP, EVENT_AND_COMMUNICATION, TRADE_PROMOTION, PAYMENT.
  `ReportResult` is `{ code, tenantId, period, current, previous, availability }`.
- Basic tenant reports require read permission. AI member support requires ADVANCED_ANALYTICS.
- All tenant export queue/status/download operations require REPORT_EXPORT. Audit read is basic.
- Daily snapshots are pulled per association from Company, Community, B2B and Billing only.
  Platform and IAM contribute audit evidence, not snapshots.
- POST report-exports returns 409 REPORT_DATA_UNAVAILABLE when no real report rows exist,
  without creating a job. Other validation/authentication rules remain in force.
- Audit UI exposes date range, category and result filters with quick date presets. Correlation identifiers remain read-only in event details; there is no correlation shortcut or separate trace endpoint. Pagination and CSV exports use the applied server-side filters, not unsaved draft edits.
- Plain platform audit searches no longer append AUDIT_SEARCH; privileged SA tenant-scope
  searches still append audit evidence. Existing evidence is retained.
- The LOCAL DEMO snapshot label is excluded from report generation.

Business requirements / entitlement matrix: basic statistics and audit read are available
under existing authorization; advanced engagement is paid ADVANCED_ANALYTICS; document
exports are REPORT_EXPORT. BUSINESS_OWNER has no Insights screen in this change.

## SA audit oversight and lifecycle freshness

- GET `/api/admin/insights/audit` reads platform and tenant audit evidence; the tenant
  route still restricts results to its authorized tenant. SA audit exports share this scope.
- After authorization, admin audit reads reconcile Platform `tenant-history` through the
  existing authenticated owner adapter. Requests coalesce for sixty seconds after completion. No new public
  ingest endpoint, source business write or schema change. Other sources use background sync.
- PageResult adds optional `synchronization` with `status` UPDATED / UNAVAILABLE /
  NOT_CONFIGURED and nullable `lastSynchronizedAt`. This is Platform lifecycle freshness,
  not proof that every source is current. Failed refresh preserves existing audit results.
- Removed unused Insights `/api/system/info` static metadata; use health/live and
  health/ready for actual health. No Web screen depended on the metadata endpoint.


## Audit keyword search

Audit GET accepts optional `Search` (maximum 200 characters). Audit-export POST
accepts the same `search` field. Both apply case-insensitive matching to stored
action/resource type/category/result/IP before counting or pagination; an exact
UUID also matches event/actor/resource/correlation IDs. Actor display names are
resolved separately by IAM and are not keyword-searchable. No schema change.

## AA: member support (current)

The overview page /association/insights has been removed. AA retains member support and audit navigation; individual basic reports remain available by their authorized routes.

GET /api/insights/tenants/{tenantId}/engagement returns the member roster, the latest classification/summary/model snapshot and authorized AI observations/support suggestions.
The retired weighted score is not used. Current LR training, owner renewal outcomes, data provenance and activation gates:
[Member classification training](engagement-training.md). Old classification snapshots remain history; a new evaluation replaces the day's snapshot.
POST /api/insights/tenants/{tenantId}/engagement/{companyId}/ai-analysis takes {clientRequestId}; returns a durable job (202 pending, 200 terminal replay). GET /engagement/ai-analysis/jobs/{jobId} reads the requesting account's job only. Source data, tenant/membership/financial scopes and package rights are checked by BE. Opening/reloading/paging does not create model calls.

Only observations and suggestedActions are LLM assessment fields. UI uses “AI phân tích” for that separate job, while “Đánh giá lại” collects/classifies observations without consuming an LLM analysis.
A successful LLM job returns assessment + frozen facts; UNKNOWN in its legacy envelope is a compatibility value, never a rating.

ENGAGEMENT report/read/export is retired. Creation/read returns REPORT_NOT_SUPPORTED; status/download for old ENGAGEMENT export jobs returns 410, even if a file still exists. Migration RetireMemberScore removes exactly score/risk_level from EngagementRiskProjection after SQL approval; it does not remove member data or AI support JSON.

Full contract: [Hỗ trợ hội viên bằng AI](../api/insights-engagement-dashboard.md).
