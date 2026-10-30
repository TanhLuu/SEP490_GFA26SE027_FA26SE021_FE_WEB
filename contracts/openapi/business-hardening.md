# Business onboarding and membership contracts

SYSTEM roles stay SUPER_ADMIN (PLATFORM), ASSOCIATION_ADMIN (TENANT), BUSINESS_OWNER (COMPANY). IAM lists all three at PLATFORM for Super Admin and forbids all SYSTEM definition mutations. Association CUSTOM management stays TENANT.

## Business registration review and resubmission

Public IAM registration creates only an account pending email verification; it does not create a Company or grant BUSINESS_OWNER. Verified applicants enter Company data at `/business-registration`. SA alone creates associations at `/admin/tenants/new`.

Existing POST `/api/business-registrations/{id}/resubmit` accepts `{version}` from both NEED_MORE_INFO and REJECTED. The same owned registration/Company is reused. PUT edits and document uploads are available in DRAFT, NEED_MORE_INFO and REJECTED. Resubmission requires a meaningful Company field edit or an uploaded document after the latest return decision; unchanged submissions return 400 `REGISTRATION_SUPPLEMENT_REQUIRED`. Saving identical Company fields does not qualify. Required binary evidence still applies.

SA request-more-info requires `{version,reason}`. Start-review and approve accept only `{version}`. Supplement reasons remain in history and decisionReason; old REJECTED records remain readable and resubmittable. Resubmission clears the current decision/reviewer fields, preserving history and the initial submittedAt. Company remains PENDING_VERIFICATION until SA approval, then ACTIVE; IAM asynchronously grants BUSINESS_OWNER. An approved Company can hold independent memberships in multiple tenants. No new API, DTO fields or database migration.

## Binary evidence

Business registration requires documentType `BUSINESS_REGISTRATION_CERTIFICATE` at submit and approve. Both transitions re-read stored binary and verify checksum. Membership joining now reuses the SA-approved business dossier; it does not revalidate a second set of Tenant document requirements. See membership-packages.md.

Public routes below require an IAM end-user bearer. Gateway prefix `/company-membership`; no private email/lookup route is exposed by Gateway.

| Method | Service path | Authority |
| --- | --- | --- |
| POST | /api/business-registrations/{id}/documents/upload | Verified applicant owning editable registration |
| GET | /api/business-registrations/{id}/documents/{documentId}/download | Owning applicant |
| GET | /api/admin/business-registrations/{id}/documents/{documentId}/download | SUPER_ADMIN |
| GET | /api/membership-applications/{id}/approved-business-documents/{documentId}/download | Exact Company owner |
| GET | /api/association/tenants/{tenantId}/membership-applications/{id}/approved-business-documents/{documentId}/view | ASSOCIATION_ADMIN at exact Tenant |

Uploads are multipart: `version` integer, `documentType` (1..80), `file`. Server derives fileName/contentType/objectKey/SHA256. PDF/PNG/JPEG only, nonempty and <=10 MB, MIME/magic checked. Download is attachment with no-store/nosniff/CSP sandbox. Metadata JSON routes also require actual scoped storage evidence; arbitrary object paths do not work. No unauthenticated static document URLs.

IDocumentStorage is replaceable. Default DevelopmentDocumentStorage is Development-only, configured by `DocumentStorage:RootPath`, default `.local/documents`. Persist this directory externally for local durable files. Production fails closed until an external provider replaces the port. Files are not PostgreSQL blobs; unsafe/reparse paths are rejected. Existing metadata-only evidence must be uploaded again.

## Eligible Company search

GET `/api/association/tenants/{tenantId}/company-lookup`: search 2..255 characters, page<=1000, size<=20. Matches display/legal name or live SYSTEM BUSINESS_OWNER email. Company must be ACTIVE, owner account ACTIVE/verified, role and assignment effective/ACTIVE/not revoked. TaxId is excluded. Response remains `{items:[{companyId,displayName}],page,pageSize,total}`; no owner email directory is returned. A bounded private IAM POST `/api/internal/company/owner-lookup` accepts signed tenantId and 1..100 companyIds plus optional emailSearch. Company RS256 credential has exact scope `iam.company-owner.lookup`; manage tokens and end-user tokens are rejected. Uses existing IamOwnerProvisioning dedicated key/trust/base authority configuration, no direct IAM DB. Candidate scan cap10000 fails with503 rather than incomplete results.

## Invitation delivery

Create invitation adds optional UUID `clientRequestId`. Same actor+tenant+request yields same invitation; changed payload409. Persist invitation + outbox `company.membership.invitation_email_requested.v1` atomically before HTTP. Email failure leaves invitation and retry intent intact. Acceptance creates application DRAFT, never ACTIVE Membership.

Configure Company `NotificationMembership:BaseUrl` (HTTPS root), `AllowedAuthority`, dedicated `KeyId`/`Credential` (external >=32 chars), `WebOrigin`, and `WorkerEnabled=true` for background retry. No redirects. Recipient comes from live IAM Company-owner lookup. Correlation is invitation UUID; recipient requestId is stable per invitation/account. Worker leases existing outbox, calls network outside DB transaction, compare-and-set completion, retries unavailable handoff with backoff. Each recipient's durable Notification attempt is idempotent; FAILED/uncertain SMTP attempt is not blindly resent under a fresh ID.

Notification private POST `/api/internal/company/membership-invitation-email` accepts existing transient delivery DTO with templateCode `MEMBERSHIP_INVITATION`, locale vi-VN, recipientAccountId/email/displayName, correlationId, variables displayName/companyName/actionUrl. Requires separate `X-Company-Delivery-KeyId`/`X-Company-Delivery-Credential`, configured externally as `CompanyInternalEmail:Credentials:{keyId}`. Existing IAM-only endpoint remains restricted to its supported account-action and account-welcome template codes and credentials. Activate seeded MEMBERSHIP_INVITATION_EMAIL version and existing SMTP configuration via existing administration. Seed remains non-overwriting/idempotent. Neither client calls private Notification API.

## Payment activation

Superseded by [Membership packages](membership-packages.md): eligibility approval creates PENDING_FEE without selecting a package or invoice. The BO chooses an immutable package version afterward. Each purchase/renewal has a separate obligation and trusted Billing invoice; verified current PAID evidence grants only its purchased term. Monthly/yearly cycles are immutable per package. Missing legacy fee rules do not block eligibility approval or invent a free membership.

## Schema

Membership package migrations now rename legacy tier fields, add immutable package versions and subscriptions, and update Community/B2B/Insights compatibility. Existing document metadata, invitation outbox and Billing invoices remain. See the membership package contract for the current schema changes.
