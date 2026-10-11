# Managed association onboarding

SA creates an association and its assigned administrator using `POST /platform-tenant/api/admin/tenants`.
Request: `clientRequestId`, `legalName`, `shortName?`, `contactEmail`, `contactPhone?`,
`addressText?`, `administratorEmail`, `administratorName`.
Response 201: `tenantId`, `registrationId`, `administratorAccountId`, `emailAccepted`.
Only SUPER_ADMIN is authorized. No plan is chosen by SA during creation.

The assigned administrator reads their owned record and selects the initial plan using
`POST /platform-tenant/api/association-registrations/{id}/select-plan`, body `{planVersionId}`.
Response 200 `{subscriptionId}`. PENDING_PAYMENT requires the existing invoice/payment workflow;
only trusted payment and provisioning activate the association.

SA association management uses `/admin/tenants`, with TenantStatus filtering:
PENDING, PROVISIONING, ACTIVE, CLOSING, CLOSED. Registration review is retired.
Old `/admin/association-registrations` and detail URLs redirect to `/admin/tenants`.
No review, applicant creation/submission/document/information-response clients remain.
Owned registration GET, mine/page, select-plan and initial-billing APIs remain in use.
Historical registration response fields and database records remain; no migration is required.
