import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { registerAuthBridge } from '@/core/api';
import { createMemoryStore } from '@/core/storage';
import { type Row } from '@/shared/types/records';
import { BILLING_API } from '@/features/payment/model/paymentExperience';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const company = '11111111-1111-4111-8111-111111111111';
const tenant = '22222222-2222-4222-8222-222222222222';
const id = '33333333-3333-4333-8333-333333333333';
const owner = {
  status: 'resolved',
  role: 'BUSINESS_OWNER',
  scopeType: 'COMPANY',
  scopeId: company,
} as const;
const memberPath = `/company-membership/api/companies/${company}/memberships/${id}`;
const companyPath = `/company-membership/api/companies/${company}`;
const appPath = `/company-membership/api/membership-applications/${id}`;
function profile(version = 2): Row {
  return {
    company: {
      companyId: company,
      displayName: 'Acme',
      legalName: 'Acme Legal',
      taxId: '1234567890',
      status: 'ACTIVE',
      foundedDate: '2019-01-01',
      description: 'Company introduction',
      version,
    },
    industries: [],
  };
}
function application(status = 'DRAFT', version = 4): Row {
  return {
    application: { applicationId: id, companyId: company, status, version },
    company: { displayName: 'Acme', status: 'ACTIVE' },
    approvedBusinessRegistration: {
      registrationId: id,
      status: 'APPROVED',
      reviewedAt: '2026-10-13T00:00:00Z',
      documents: [],
    },
  };
}
let member: Row;
let view: Row;
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  window.localStorage.clear();
  member = {
    membershipId: id,
    tenantId: tenant,
    status: 'PENDING_FEE',
    billingInvoiceId: 'invoice',
    version: 8,
  };
  view = application();
  server = installIamServer({
    ...signedInHandlers(),
    'GET /company-membership/api/business-registrations/mine': () => ({
      status: 200,
      body: { items: [], total: 0, page: 1 },
    }),
    [`GET ${companyPath}/association-relationships`]: () => ({ status: 200, body: [] }),
    [`GET ${memberPath}`]: () => ({ status: 200, body: member }),
    [`GET ${memberPath}/history`]: () => ({ status: 200, body: [] }),
    [`GET ${memberPath}/package-subscriptions`]: () => ({ status: 200, body: [] }),
    [`GET ${companyPath}/associations/${tenant}/membership-options`]: () => ({
      status: 200,
      body: { packages: [] },
    }),
    [`GET ${companyPath}`]: () => ({ status: 200, body: profile() }),
    [`GET ${appPath}`]: () => ({ status: 200, body: view }),
    [`GET ${BILLING_API}/invoices/invoice/checkout-summary`]: () => ({
      status: 200,
      body: { invoiceId: 'invoice', status: 'ISSUED', totalAmount: 1000, paidAmount: 0 },
    }),
    [`GET ${BILLING_API}/invoices/invoice/transactions`]: () => ({
      status: 200,
      body: { items: [], total: 0, pageNumber: 1 },
    }),
    [`GET ${BILLING_API}/invoices/invoice/receipts`]: () => ({ status: 200, body: [] }),
    [`GET ${BILLING_API}/payment-intents/intent`]: () => ({
      status: 200,
      body: { intent: { status: 'PENDING' }, invoice: { status: 'ISSUED', remainingAmount: 1000 } },
    }),
  });
  registerAuthBridge({
    getAccessToken: () => 'synthetic',
    refreshAccessToken: async () => 'rotated',
    onAuthenticationLost: () => {},
  });
});
function session(path: string) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: owner });
}
beforeEach(() => {
  for (const invoiceId of ['new-invoice', 'retried-invoice'])
    server.on(`GET ${BILLING_API}/invoices/${invoiceId}/checkout-summary`, () => ({
      status: 200,
      body: { status: 'ISSUED', totalAmount: 1200000 },
    }));
});

describe('Membership package purchase contract', () => {
  const offer = {
    packageId: 'package',
    currentVersionId: 'offer-v1',
    name: 'Gói kết nối',
    price: 1200000,
    billingCycle: 'YEARLY',
  };
  function prepare() {
    server.on(`GET ${memberPath}/history`, () => ({
      status: 200,
      body: [],
    }));
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: { packages: [offer] },
    }));
  }
  it('creates a purchase with only immutable version and idempotency key, then offers payment', async () => {
    prepare();
    let terms: Row[] = [];
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({ status: 200, body: terms }));
    server.on(`POST ${memberPath}/package-subscriptions`, (request) => {
      expect(request.body).toEqual({
        packageVersionId: offer.currentVersionId,
        clientRequestId: expect.any(String),
      });
      terms = [
        {
          subscription: {
            subscriptionId: 'purchase',
            status: 'PENDING',
            billingInvoiceId: 'new-invoice',
          },
          packageVersion: { ...offer, version: 1 },
        },
      ];
      return {
        status: 200,
        body: { purchase: terms[0], invoiceProvisioningStatus: 'PROVISIONED' },
      };
    });
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Chọn gói hội viên' }));
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(0);
    const button = await screen.findByRole('button', { name: 'Chọn gói và tạo hóa đơn' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(await screen.findByRole('link', { name: 'Thanh toán gói' })).toHaveAttribute(
      'href',
      `/business/payments/membership/${id}`,
    );
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: 'Chọn gói và tạo hóa đơn' }),
    ).not.toBeInTheDocument();
  });
});

describe('Membership pending purchase presentation', () => {
  const offer = {
    name: 'Hội viên tiêu chuẩn',
    packageId: 'package',
    currentVersionId: 'version',
    billingCycle: 'YEARLY',
    price: 1200000,
  };
  function activeMember() {
    member = {
      ...member,
      status: 'ACTIVE',
      packageId: 'package',
      packageName: 'Hội viên tiêu chuẩn',
      startsAt: '2026-10-18T01:26:37Z',
      endsAt: '2099-10-18T01:26:37Z',
      createdAt: '2026-10-17T01:26:13Z',
    };
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: { packages: [offer] },
    }));
  }
  it('retains the pending request and paid membership when cancellation is refused because funds were collected', async () => {
    activeMember();
    const pending = {
      subscription: {
        subscriptionId: 'renewal',
        billingInvoiceId: 'invoice',
        purchaseKind: 'RENEWAL',
        status: 'PENDING',
      },
      packageVersion: offer,
    };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({ status: 200, body: [pending] }));
    server.on(`POST ${memberPath}/package-subscriptions/renewal/cancel`, () => ({
      status: 409,
      body: { code: 'PACKAGE_PAYMENT_ALREADY_COLLECTED' },
    }));
    const originalEnd = member.endsAt;
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Hủy yêu cầu gia hạn' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy yêu cầu' }));
    expect(await within(dialog).findByRole('alert')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Yêu cầu gia hạn đang chờ' })).toBeInTheDocument();
    expect(pending.subscription.status).toBe('PENDING');
    expect(member.status).toBe('ACTIVE');
    expect(member.endsAt).toBe(originalEnd);
  });
});
