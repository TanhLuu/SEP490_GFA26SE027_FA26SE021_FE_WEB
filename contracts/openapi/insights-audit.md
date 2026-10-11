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
