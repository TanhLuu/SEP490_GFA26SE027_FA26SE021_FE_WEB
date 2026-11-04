# Association package configuration contract

Source: Platform AdminPlatformCatalogController, PlatformCatalogContracts, ImplementedCatalog.
Gateway prefix: `/platform-tenant`. All catalog administration requires SUPER_ADMIN.

## Unified create and edit

POST `/api/admin/platform/plans` creates the package and its first configuration atomically.
PUT `/api/admin/platform/plans/{planId}` edits metadata/status and the full configuration atomically.
`code` is optional on create; the server generates a stable identifier. Never prompt for a version number.
GET `/api/admin/platform/plans` returns `configuration` (latest full PlanVersion, or null for a legacy empty package).
GET `/api/admin/platform/plans/{planId}` returns all versions for reference, including inactive packages.

```json
{
  "name": "Gói hiệp hội", "description": null, "status": "ACTIVE",
  "configuration": {
    "priceAmount": 120000, "billingPeriod": "MONTHLY",
    "effectiveFrom": null, "effectiveTo": null, "expectedPlanVersionId": null,
    "features": [
      {"code": "MEMBERSHIP_ACTIVATION", "quotas": [{"code": "ACTIVE_MEMBERS", "limitValue": 100}]},
      {"code": "EVENT_CREATION", "quotas": [{"code": "EVENTS_PER_MONTH", "limitValue": 5}]},
      {"code": "AI_ACCESS", "quotas": [{"code": "AI_QUESTIONS_PER_MEMBER_MONTH", "limitValue": 0}]},
      {"code": "ADVANCED_ANALYTICS", "quotas": [{"code": "AI_ANALYSES_PER_MONTH", "limitValue": 0}]}
    ]
  }
}
```

On edit, expectedPlanVersionId must identify the latest version originally loaded into the form.
A stale ID returns 409 with no partial metadata/rights changes. Keep the form and its snapshot on
failed save/refetch; the user closes and reopens it to review the latest configuration. Confirmed
successful save closes the dialog and reloads the resource.

The UI reads supported features, quota-to-feature relationships (`featureCode`) and periods from
GET `/api/admin/platform/catalog-capabilities`; it does not create free-text functionality or
require separate feature/quota definitions. Legacy definition APIs remain for compatibility.
Standalone `/admin/platform/features` and `/admin/platform/quotas` redirect to packages.

## Effective dates and existing terms

Price is for the entire selected calendar MONTHLY/YEARLY cycle. Editing loads the current
period, price, selected features and limits. The established billing period is fixed: the edit control is disabled and both unified save and legacy version publishing reject a different period with 400. Create a separate package for another period.
EffectiveFrom defaults to save time when omitted. EffectiveTo is the end of the sale/selection
window, not the association's paid expiry. A successor must start after the latest configuration's
start. Metadata/status-only saves retain the existing version identity. If only the sale end changes,
the server creates a new immutable configuration and closes the predecessor's sale window.
ACTIVE allows new sales; INACTIVE stops new sales/renewals. Existing purchased subscriptions keep
their own PlanVersion, price, benefits and StartsAt/EndsAt until their cycle expires.

## Features and nested limits

| Feature | Enforced operation | Allowed quota |
| --- | --- | --- |
| MEMBERSHIP_ACTIVATION (isCore=true) | Basic membership in every operational subscription | ACTIVE_MEMBERS |
| EVENT_CREATION | Events, registrations, attendance, QR/offline check-in | EVENTS_PER_MONTH |
| AI_ACCESS | Member assistant chat | AI_QUESTIONS_PER_MEMBER_MONTH (required; 0 disables chat) |
| VOTING | Community voting capability | none |
| SURVEYS | Survey lifecycle, audience, responses and results | none |
| B2B_NETWORKING | Needs, opportunities, introductions, connections, chat, meetings and AI matching | none; per-company frequency and shared model concurrency still apply |
| ADVANCED_ANALYTICS | Tenant engagement reports, risk projections and AI explanation | AI_ANALYSES_PER_MONTH (required; 0 disables explanation, not deterministic scoring) |
| REPORT_EXPORT | Tenant report/audit CSV, XLSX and PDF exports | none |

ACTIVE_MEMBERS counts ACTIVE plus reserved PENDING_FEE memberships per association.
EVENTS_PER_MONTH counts all creations in the Vietnam calendar month (UTC+7), including drafts/cancellations.
AI required allowances must be explicit; omission is rejected, not treated as unlimited. Other optional
quotas may be omitted for unlimited access; zero blocks new increases. Deselecting a
feature removes its quota entries and denies that feature's enforced operations in new terms.
The catalog has one core feature and seven optional groups. Core membership is always selected
and cannot be disabled; ACTIVE_MEMBERS is still configurable. Other basic association workflows
retain their existing role/scope/lifecycle checks. Community event and survey read/write paths,
B2B workflows and tenant Insights engagement/exports enforce their groups in the executing service.
Basic tenant MEMBERSHIP, EVENT_AND_COMMUNICATION, TRADE_PROMOTION and PAYMENT reports
require their existing read permissions, not ADVANCED_ANALYTICS. Engagement requires ADVANCED_ANALYTICS.
Basic report exports need REPORT_EXPORT plus read permission; engagement exports additionally
need ADVANCED_ANALYTICS. Audit exports need REPORT_EXPORT and the existing audit permission. AI engagement explanation uses ADVANCED_ANALYTICS and its monthly analysis allowance; AI_ACCESS only controls member chat.
Unavailable/trust-invalid policy responses fail closed (503); disabled groups deny access (403).
Core effective feature responses use source=BASIC; Web hides their disable/override controls.

Data-only migration PreserveExistingCorePlanCapabilities makes historically implicit membership
and event creation rights explicit for old versions, preserving already purchased operations.
No table/column changes. Apply it before restarting the updated Platform service.
Feature mappings have no Included/isEnabled field; amounts have no currency field.

Data-only migration PreserveExistingGroupedPackageAccess adds SURVEYS, B2B_NETWORKING,
ADVANCED_ANALYTICS and REPORT_EXPORT mappings to historical versions before the new gates deploy.
No table/column changes; existing prices, terms, quotas and AI/Voting mappings are unchanged.
Legacy MEMBER_REFERRAL is not selectable; referrals now belong to B2B_NETWORKING.
Catalog features expose `requiresAiModels`. Selected features with a positive required AI allowance
require CHAT models; B2B requires CHAT and EMBEDDING even without AI_ACCESS. Explicit zero AI
allowances do not require a model solely to keep deterministic reporting/scoring available.
Catalog declarations are embedded from five service-owned manifests at Platform build time,
not loaded from IAM permissions or live service discovery. Rebuild Platform after declarations change.
Private GET /api/internal/package-capabilities/tenants/{tenantId}/{code} is for RS256 machine callers
only and stays blocked at Gateway. It returns tenantId/code/isEnabled/evaluatedAt/validUntil;
executing services validate each bounded (at most ten seconds) snapshot without browser mediation.

## Super Admin association detail

The association detail page includes a **Quyền tính năng** tab scoped to the selected tenant.
GET `/api/admin/tenants/{tenantId}/feature-settings` reads effective rights; PUT
`/api/admin/tenants/{tenantId}/feature-settings/{featureCode}` accepts `{enabled:boolean}`.
Both require live IAM SYSTEM SUPER_ADMIN at PLATFORM scope; the mutation additionally requires
`TENANT_FEATURE_CONFIGURE`, now PLATFORM-only and not custom-assignable.
GET `/api/tenants/{tenantId}/feature-settings` remains read-only and requires
`TENANT_FEATURE_READ` for the exact IAM-confirmed tenant. The former tenant PUT is removed.
AA and custom staff cannot configure features, even with a stale tenant permission grant.

These controls restrict purchased features for one association; they never grant rights outside
its current paid plan. Core membership cannot be disabled. An absent selection defaults to enabled.
`tenantEnabled` retains its JSON name and now represents the SA selection; `platformEnabled`
is the plan entitlement and `operationalEnabled` also checks tenant/subscription availability.
The existing `tenant_settings` table is retained. A data-only IAM migration changes permission
scope, revokes non-SA grants and preserves existing per-association selections, plans and quotas.
Changing a plan does not overwrite SA selections. AI projections use the existing periodic
synchronization; no usage counters are reset.

AA uses `/association/settings` to view features; its AI documents tab remains AA-only.
Only package definitions change plan quotas and benefits. Tenant quota overrides remain removed.
Tenant summary/detail responses no longer contain timezone or locale.
POST /api/admin/tenants/{tenantId}/reactivate accepts CLOSED without a current
subscription. It returns ACTIVE with closedAt=null and keeps history; only Super Admin
may call it. Workspace access remains denied until a paid effective ACTIVE term exists.
The subscription page can renew a completed EXPIRED term into PENDING_PAYMENT.

Tenant reactivate/start-closing/close POST operations no longer accept a request body.
Tenant status history no longer returns `reason`; actor, time and status transition remain.

Tenant suspension is removed. TenantStatus has PENDING, PROVISIONING, ACTIVE, CLOSING, CLOSED.
The old tenant suspend POST returns 404. ACTIVE offers start-closing; CLOSING offers close;
CLOSED offers reactivate even without a current effective term. Subscription/account/member suspension
statuses are separate domains and are unchanged.

## Association colors and removed data export

The unfinished Tenant data-export APIs have been removed (POST/GET
`/api/tenants/{tenantId}/exports`, GET `/api/tenants/{tenantId}/exports/{exportPackageId}`).
They no longer block Tenant closing. Insights report exports remain separate and unchanged.

GET `/api/associations/{tenantId}/colors` through `/platform-tenant` requires an
authenticated IAM account. It exposes only public identity: `tenantId`, nullable `displayName`,
nullable `subdomain`, nullable `primaryColor`, nullable `secondaryColor` for ACTIVE associations.
The Association shell uses the IAM-confirmed tenant's `subdomain` for its home link; staff need no
private profile permission. It preserves the current configured portal base domain, scheme and port.
An absent/unavailable subdomain falls back to the general home.
Unknown/non-ACTIVE IDs return 404; anonymous
requests return 401. This is public visual identity, not workspace authorization.
GET/PUT Tenant branding keep their existing tenant permissions and paid operational gate.
PUT rejects non-empty colors outside #RRGGBB with 400. Blank colors clear customization.

Web scopes color variables to the Association shell or the Business page displaying a
specific association. Colors are not global document settings. Invalid/missing/error
responses use the BizConnect defaults. Status colors remain unchanged; contrast-safe
action variants are derived from the saved color. Successful branding saves refresh the
scoped theme. Color saves preserve logo/favicon references. Images are managed by separate upload/delete
actions documented in `association-branding-images.md`.
