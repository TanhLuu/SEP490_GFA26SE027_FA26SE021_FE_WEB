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
- Audit correlation action filters events with the same UUID; it is not a detail endpoint.
- Plain platform audit searches no longer append AUDIT_SEARCH; privileged SA tenant-scope
  searches still append audit evidence. Existing evidence is retained.
- The LOCAL DEMO snapshot label is excluded from report generation.

Business requirements / entitlement matrix: basic statistics and audit read are available
under existing authorization; advanced engagement is paid ADVANCED_ANALYTICS; document
exports are REPORT_EXPORT. BUSINESS_OWNER has no Insights screen in this change.
