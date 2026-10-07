import type {
  AssociationRegistration,
  BillingInvoiceDetail,
  TenantDetail,
} from '@/features/platform';

// Shapes mirror Platform & Tenant / Billing response DTOs. Values are synthetic test data.

export const REGISTRATION_ID = '11111111-1111-4111-8111-111111111111';
export const TENANT_ID = '22222222-2222-4222-8222-222222222222';

export function registration(
  overrides: Partial<AssociationRegistration> = {},
): AssociationRegistration {
  return {
    associationRegistrationId: REGISTRATION_ID,
    submittedByAccountId: '3d2b1c0a-0000-4000-8000-000000000002',
    legalName: 'Hiệp hội Thử nghiệm',
    shortName: 'HHTN',
    contactEmail: 'lienhe@example.com',
    contactPhone: null,
    addressText: null,
    representativeName: 'Nguyễn Văn An',
    representativeEmail: 'owner@example.com',
    requestedPlanVersion: {
      planVersionId: '33333333-3333-4333-8333-333333333333',
      planId: '44444444-4444-4444-8444-444444444444',
      planCode: 'STANDARD',
      planName: 'Tiêu chuẩn',
      versionNo: 1,
      priceAmount: 500000,
      currency: 'VND',
      billingPeriod: 'MONTHLY',
      effectiveFrom: '2026-01-01T00:00:00Z',
      effectiveTo: null,
    },
    status: 'DRAFT',
    approvedTenantId: null,
    submittedAt: null,
    reviewedAt: null,
    reviewedByAccountId: null,
    rejectionReason: null,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
    version: 1,
    documents: [],
    informationRequests: [],
    history: [],
    ...overrides,
  };
}

export function initialInvoice(status: 'ISSUED' | 'PAID' = 'ISSUED'): BillingInvoiceDetail {
  return {
    invoice: {
      invoiceId: '55555555-5555-4555-8555-555555555555',
      invoiceNumber: 'INV-0001',
      tenantId: TENANT_ID,
      sourceType: 'PLATFORM_SUBSCRIPTION',
      sourceId: '66666666-6666-4666-8666-666666666666',
      payerType: 'TENANT',
      payerId: TENANT_ID,
      payeeType: 'PLATFORM',
      payeeId: null,
      currency: 'VND',
      subtotal: 500000,
      totalAmount: 500000,
      paidAmount: status === 'PAID' ? 500000 : 0,
      status,
      issuedAt: '2026-10-02T08:00:00Z',
      dueAt: '2026-10-16T08:00:00Z',
      version: 1,
    },
    lines: [],
    history: [],
  };
}

export function tenantDetail(overrides: Partial<TenantDetail> = {}): TenantDetail {
  return {
    tenantId: TENANT_ID,
    tenantCode: 'HHTN',
    legalName: 'Hiệp hội Thử nghiệm',
    status: 'ACTIVE',
    timezone: 'Asia/Ho_Chi_Minh',
    locale: 'vi-VN',
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-10-02T08:00:00Z',
    version: 3,
    currentSubscription: null,
    provisionedAt: null,
    activatedAt: null,
    closedAt: null,
    profile: null,
    branding: null,
    sourceAssociationRegistrationId: null,
    statusHistory: [],
    ...overrides,
  };
}

/** Platform ProblemDetails carry status/title/detail but no `code`. */
export function platformProblem(status: number) {
  return { status, body: { title: 'Resource conflict', status, detail: 'English server detail.' } };
}
