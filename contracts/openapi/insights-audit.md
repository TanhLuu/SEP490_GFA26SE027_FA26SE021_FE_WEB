# Insights & Audit — current Web contract

Verified from Backend ReportingController, ReportingService and PackageAccess (2026-10-11).

Routes stay unchanged. Admin base is `/api/admin/insights`; tenant base is
`/api/insights/tenants/{tenantId}`. Web calls Gateway prefix `/insights-audit`.

- Admin PLATFORM reads platform snapshots. MEMBERSHIP, EVENT_AND_COMMUNICATION and
  TRADE_PROMOTION aggregate synchronized tenant snapshots on Backend. PAYMENT is not
  offered on the SA page until a separate platform-fee source exists.
- Aggregate ReportResult adds nullable `aggregationScope` and `sourceTenantCount`.
  `SYNCED_TENANTS` means only tenants with observed data in the selected period.
  Do not label this as complete platform coverage or unique businesses.
- Backend chooses the latest gauge per tenant, sums flows over the period and excludes
  dimensional breakdowns from totals. Previous-period aggregates are empty until equal
  tenant coverage can be established. `capturedAt` is the oldest contributing capture.
- Basic tenant reports require read permission. Engagement requires ADVANCED_ANALYTICS.
- All tenant export queue/status/download operations require REPORT_EXPORT. Engagement
  creation/download additionally require ADVANCED_ANALYTICS. Audit read is basic.
- New catalog codes: TENANTS_TOTAL (Platform), EVENT_TOTAL (Community). No new endpoint
  or DB schema. Older source processes will not return these until restarted with new code.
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
  existing authenticated owner adapter. Requests coalesce for five seconds. No new public
  ingest endpoint, source business write or schema change. Other sources use background sync.
- PageResult adds optional `synchronization` with `status` UPDATED / UNAVAILABLE /
  NOT_CONFIGURED and nullable `lastSynchronizedAt`. This is Platform lifecycle freshness,
  not proof that every source is current. Failed refresh preserves existing audit results.
- Admin reports/exports accept PLATFORM, MEMBERSHIP, EVENT_AND_COMMUNICATION,
  TRADE_PROMOTION only. PAYMENT/ENGAGEMENT require tenant scope; tenant PLATFORM is
  unsupported (400 REPORT_NOT_SUPPORTED_IN_SCOPE after authorization).
- Removed unused Insights `/api/system/info` static metadata; use health/live and
  health/ready for actual health. No Web screen depended on the metadata endpoint.


## SA platform statistics and drill-down

- SA labels are **Thống kê nền tảng** and **Nhật ký hoạt động** in the sidebar, links,
  headings and breadcrumbs. Routes and permissions are unchanged; AA labels remain unchanged.
- `GET /api/admin/insights/reports/{code}` adds optional, nullable fields:
  - `tenantBreakdown`: array of `{ tenantId: Guid, metrics: MetricRow[] }` for aggregate
    MEMBERSHIP / EVENT_AND_COMMUNICATION / TRADE_PROMOTION reports only.
  - `trend`: array of `{ code, semantics, start, end, value, capturedAt, sourceTenantCount }`.
    Dates are ISO UTC, `value` is numeric and `sourceTenantCount` is an integer. Each point
    is an observed source window; a global PLATFORM point has sourceTenantCount=0.
- Tenant report responses never expose platform breakdowns/trends. No new endpoint or schema.
- The Backend breakdown reconciles to aggregate totals. Gauges select latest tenant state;
  flows deduplicate recaptured windows before adding different windows. Trend does not fill
  missing days with zero, carry gauges forward or claim equal tenant coverage between days.
- SA cards show missing data as a dash. With sufficient observed windows, the UI displays
  a labeled bar chart. One observed window is explicitly insufficient for a trend.
- Tenant breakdown is sorted by the chosen metric; missing metrics are labeled unavailable.
  Its paged names use existing Gateway Platform admin detail reads, with at most four
  concurrent requests and ten visible tenants. Name lookup failure keeps the numeric data.
- Existing Platform `GET /api/admin/tenants` provides the current association directory,
  status filter and pagination. Existing `/admin/tenants/{tenantId}` is the detail target.
  Current directory state is explicitly distinguished from historical report snapshots.
- Billing platform-fee revenue remains unavailable: the present source adapter requires
  tenant scope and must not be presented as verified platform revenue.

## Audit keyword search

Audit GET accepts optional `Search` (maximum 200 characters). Audit-export POST
accepts the same `search` field. Both apply case-insensitive matching to stored
action/resource type/category/result/IP before counting or pagination; an exact
UUID also matches event/actor/resource/correlation IDs. Actor display names are
resolved separately by IAM and are not keyword-searchable. No schema change.

## AA: asynchronous AI explanation of engagement

POST `/api/insights/tenants/{tenantId}/engagement/{companyId}/ai-analysis` takes
`{clientRequestId: UUID}`. It durably queues work without waiting for source analysis,
retrieval or a provider response. Returns 202 for QUEUED/RUNNING and 200 for a terminal
idempotent replay. The response is:

`{jobId,tenantId,companyId,status,requestedAt,startedAt,completedAt,retryAfterSeconds,result,errorCode}`

- status is QUEUED, RUNNING, SUCCEEDED or FAILED.
- requestedAt is ISO UTC; startedAt/completedAt are nullable ISO UTC.
- result is null until successful, then `{analysisId,engagementLevel,rationaleText,duplicate}`.
- errorCode is null except an allowlisted terminal failure.
- GET `/api/insights/tenants/{tenantId}/engagement/ai-analysis/jobs/{jobId}` reads the same
  response. Both endpoints require matching tenant, requesting account and INSIGHTS_REPORT_READ;
  the worker rechecks ADVANCED_ANALYTICS and AI_ACCESS before source preparation/provider execution.
  Completed result reads recheck those capabilities before revealing cached output. A job belonging
  to another tenant/account is not visible. Backend authorization remains authoritative.

Web saves only request/job IDs in tab session storage, scoped by account+tenant+company;
it never stores the AI explanation. Stored IDs are matched to the displayed projection version,
so recalculated activity does not silently reuse an older explanation. Remounts restore
the same job via GET. The first POST response immediately shows **Đang phân tích. Bạn có thể tiếp tục sử dụng trang.** Other
controls remain usable. Pending jobs poll with the server delay (minimum two seconds),
stop on terminal status/error and abort requests/timers on unmount. No automatic POST or
automatic new inference retry. A lost POST response preserves clientRequestId for the next
explicit click. A failed status check offers **Kiểm tra kết quả**, retaining the same job.
A permission failure stops polling and does not submit another job.
Only a confirmed FAILED job enables an explicit new attempt with a new clientRequestId.
An immediate SUCCEEDED replay renders the result without polling. Mismatched job IDs or
success responses missing explanation text pause safely without displaying another result.
Provider failure details
are mapped to safe Vietnamese copy, never raw downstream messages.

The API latency target below 500 ms concerns queue acceptance and status reads, not completion
of a new model inference. Actual latency must be measured; a 202 status alone does not prove
that target. The provider still follows the purchased package, token budget and model order.

## Activity scoring and renewal status (engagement-risk-v3, 30-day model)

- Engagement projections use exactly five supported positive criteria: OWNER_SIGNED_IN
  (+15, cap 1), EVENTS_ATTENDED (+10, cap 3), COMMUNITY_PARTICIPATIONS (+5, cap 2),
  B2B_POSTS_PUBLISHED (+5, cap 3), B2B_CONNECTIONS_MADE (+10, cap 3). These are platform
  defaults; authorized policy edits can change weights/caps/thresholds/automation.
  Count caps are integers from 1 to 1,000,000; weights use at most two decimal places.
- windowDays is fixed at 30 and baseScore at 0. Owner sign-in means application use,
  not a visit to a specific association. Survey/voting counts participation only,
  never anonymous answers or ballot contents. B2B counts published posts and accepted
  connections; private messages/meetings and invoice due dates do not score.
- Projection score is nullable. availablePoints is the configured maximum for eligible
  criteria, and score is earned / availablePoints * 100. An unavailable feature or no
  qualifying opportunity is excluded instead of treated as zero activity. A measurement
  failure remains an error. If only login is eligible, score=null and riskLevel=UNKNOWN.
- LOW/MEDIUM/HIGH remain wire values and label high/medium/low activity respectively.
  UNKNOWN labels insufficient data. These are business thresholds, not a validated
  prediction of churn or a probability. Web displays the received score; it does not
  recompute scoring or aggregate incomplete data.
- contributionsJson contains [{code,value,points,available}]. available=false labels
  a criterion not applicable in the window; measured zero remains visible as zero.
- Renewal is separate: renewalStatus ACTIVE/EXPIRING/EXPIRED/NONE,
  membershipEndsAt ISO UTC or null, renewed boolean (paid next period). It never reduces
  the activity score. expiringWithinDays configures the reminder horizon only.
- SA may PUT metadata on the five source-backed definitions. Arbitrary signal creation
  is removed; there is no POST engagement-signals endpoint. Source/direction are fixed.
- AI explanation is unavailable when meaningful activity data is insufficient. Existing
  clientRequestId retry rules and paid feature authorization remain unchanged.
