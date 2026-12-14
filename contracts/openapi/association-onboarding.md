# Managed association onboarding

Owned initial billing uses `GET /platform-tenant/api/association-registrations/{id}/initial-billing/invoice`
and `POST .../initial-billing/payment-intents` with `{clientRequestId, returnOrigin?}`.
`POST .../initial-billing/payment-intents/{intentId}/refresh` returns Billing's `PaymentIntentView`.
Platform checks registration ownership and resolves its INITIAL subscription and invoice; Billing
checks that the intent belongs to that source. No activated tenant grant is required for this narrow
owned operation. The provider callback includes `registrationId` and `paymentIntentId` as lookup hints,
never payment evidence. Browser origin is validated by Billing. Invoice PAID remains authoritative.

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
The allocation record and history remain for owned onboarding. Retired document/information-request
fields and tables, submittedAt and rejectionReason are removed. Review metadata becomes
establishedAt/establishedByAccountId; status is PENDING_CREATION or ESTABLISHED.
Historical history fromStatus/toStatus are strings so past evidence remains readable.


### Vai trò khởi tạo và quyền nghiệp vụ

IAM `POST /api/auth/register` trả thêm `onboardingRole: BUSINESS_OWNER`.
`GET/PATCH /api/accounts/me` trả `onboardingRole: BUSINESS_OWNER | ASSOCIATION_ADMIN | null`.
SELF_REGISTRATION là doanh nghiệp; INVITATION chỉ là quản trị hiệp hội khi có bằng chứng
provisioning của Platform. Invitation nhân sự không được suy ra là AA.
Web ưu tiên effective permissions. Nếu chưa có scoped grant, dùng trạng thái `onboarding`:
BO vào `/business-registration`; AA do SA cấp vào `/association-registration` để chọn gói.
Không tạo scope/permission từ trường này. `/business` và `/association` vẫn yêu cầu scoped grant
sau SA duyệt Company hoặc thanh toán/kích hoạt Tenant. Tài khoản không rõ nguồn vẫn vào `/account`.


### Operational progress for the assigned administrator

Owned GET `/api/association-registrations/{id}`, `/mine`, `/mine/page` add `activation`:
`{tenantId, tenantStatus, initialSubscriptionStatus}` or `null` if no linked tenant exists.
The values come from Platform's actual Tenant and INITIAL subscription, filtered by ownership;
they grant no permissions. `status: ESTABLISHED` remains historical allocation state.
Web uses PENDING without a selected plan = "Chờ chọn gói", PENDING with
PENDING_PAYMENT = "Chờ thanh toán", PROVISIONING = "Đang khởi tạo", ACTIVE =
"Đang hoạt động"; CLOSING/CLOSED remain non-operational. Missing progress never implies ACTIVE.
Initial payment is available only after plan selection. IAM must still confirm the tenant-scoped
AA grant before workspace entry. Routes and payment authority are unchanged. Apply RetireAssociationReviewArtifacts before deploying this contract.

The association declares its own `taxId` when it submits its first legal dossier
(`POST .../legal-verification/submit` with `{ version, taxId }`): 10 digits or `0123456789-001`, valid check digit,
unique among associations. Later changes go through an association change request.
