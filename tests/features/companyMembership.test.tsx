import { documentChecklist, legalType } from '../mocks/registrationDocuments';
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiRequest, registerAuthBridge } from '@/core/api';
import { createMemoryStore } from '@/core/storage';
import { RemoteResource } from '@/shared/hooks/useResource';
import { type Row } from '@/shared/types/records';
import {
  PaymentExperience,
  BILLING_API,
  type PaymentRequest,
} from '@/features/payment/model/paymentExperience';
import { canSubmitApplication } from '@/features/membership/model/membershipContracts';
import { registrationActions } from '@/features/company/model/companyContracts';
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
const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const memberPath = `/company-membership/api/companies/${company}/memberships/${id}`;
const companyPath = `/company-membership/api/companies/${company}`;
const appPath = `/company-membership/api/membership-applications/${id}`;
const assoc = `/company-membership/api/association/tenants/${tenant}`;
const regPath = `/company-membership/api/business-registrations/${id}`;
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
function session(
  path: string,
  context:
    | typeof owner
    | typeof admin
    | { status: 'unresolved' }
    | { status: 'onboarding'; role: 'ASSOCIATION_ADMIN' | 'BUSINESS_OWNER' }
    | { status: 'resolved'; role: 'SUPER_ADMIN'; scopeType: 'PLATFORM'; scopeId: null } = owner,
) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}
beforeEach(() => {
  for (const invoiceId of ['new-invoice', 'retried-invoice'])
    server.on(`GET ${BILLING_API}/invoices/${invoiceId}/checkout-summary`, () => ({
      status: 200,
      body: { status: 'ISSUED', totalAmount: 1200000 },
    }));
});
function payment(storage = createMemoryStore(), request: PaymentRequest = apiRequest) {
  return new PaymentExperience('account', company, id, request, storage);
}
describe('Direct membership lifecycle', () => {
  it('Business confirms leaving without an AA approval request', async () => {
    let writes = 0;
    server.on(`POST ${memberPath}/leave`, (request) => {
      expect(request.body).toEqual({ version: 8 });
      writes++;
      member = { ...member, status: 'CANCELLED', version: 9 };
      return { status: 200, body: member };
    });
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Rời hiệp hội' }));
    const dialog = screen.getByRole('dialog');
    expect(writes).toBe(0);
    await user.click(within(dialog).getByRole('button', { name: 'Rời hiệp hội' }));
    await waitFor(() => expect(writes).toBe(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Rời hiệp hội' })).not.toBeInTheDocument();
    expect(server.requests.some((r) => r.path.includes('change-requests'))).toBe(false);
  });
  it('AA suspends directly with a required reason and never manually expires', async () => {
    const path = `${assoc}/memberships/${id}`;
    member = { ...member, status: 'ACTIVE' };
    server.on(`GET ${path}`, () => ({ status: 200, body: member }));
    server.on(`GET ${path}/history`, () => ({ status: 200, body: [] }));
    server.on(`POST ${path}/suspend`, (request) => {
      expect(request.body).toEqual({ version: 8, reason: 'Vi phạm quy định' });
      member = { ...member, status: 'SUSPENDED', version: 9 };
      return { status: 200, body: member };
    });
    const { user } = session(`/association/memberships/${id}?section=history`, admin);
    await user.click(await screen.findByRole('button', { name: 'Tạm ngưng hội viên' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Tạm ngưng hội viên' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Lý do tạm ngưng hội viên'), 'Vi phạm quy định');
    await user.click(confirm);
    expect(await screen.findByRole('button', { name: 'Khôi phục hội viên' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hết hạn' })).not.toBeInTheDocument();
  });
  it('AA restores without asking Business to submit another request', async () => {
    const path = `${assoc}/memberships/${id}`;
    member = { ...member, status: 'SUSPENDED' };
    server.on(`GET ${path}`, () => ({ status: 200, body: member }));
    server.on(`GET ${path}/history`, () => ({ status: 200, body: [] }));
    server.on(`POST ${path}/restore`, (request) => {
      expect(request.body).toEqual({ version: 8 });
      member = { ...member, status: 'EXPIRED', version: 9 };
      return { status: 200, body: member };
    });
    const { user } = session(`/association/memberships/${id}?section=history`, admin);
    await user.click(await screen.findByRole('button', { name: 'Khôi phục hội viên' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByLabelText('Lý do')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Khôi phục hội viên' }));
    await waitFor(() => expect(member.status).toBe('EXPIRED'));
    expect(server.requests.some((r) => r.path.includes('change-requests'))).toBe(false);
  });
});

describe('Membership payment authority and recovery', () => {
  it('reconciles a missed void event using owner API before offering another package', async () => {
    let reconciled = false;
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: reconciled ? 'VOID' : 'PENDING',
            billingInvoiceId: 'invoice',
          },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/payment-intents/intent`, () => ({
      status: 200,
      body: { intent: { status: 'PENDING' }, invoice: { status: 'VOID', remainingAmount: 2000 } },
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/reconcile`, () => {
      reconciled = true;
      member = { ...member, billingInvoiceId: null };
      return { status: 200, body: {} };
    });
    const p = payment(storage);
    await p.reload();
    expect(p.getSnapshot().purchase).toBeUndefined();
    expect(p.getSnapshot().member?.paymentPending).toBe(false);
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/reconcile`)).toHaveLength(
      1,
    );
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
  });
  it('keeps a pending checkout link after provider verification', async () => {
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, () => ({
      status: 200,
      body: {
        intent: { paymentIntentId: 'intent' },
        payUrl: 'https://pay.payos.vn/web/pending',
      },
    }));
    server.on(`POST ${BILLING_API}/payment-intents/intent/refresh`, () => ({
      status: 200,
      body: {},
    }));
    const p = payment();
    await p.reload();
    await p.launch();
    await p.refresh();
    expect(p.getSnapshot().payUrl).toBe('https://pay.payos.vn/web/pending');
    expect(p.getSnapshot().member?.paymentPending).toBe(true);
  });
  it('does not offer continuation for a VOID invoice with an old pending intent', async () => {
    server.on(`GET ${BILLING_API}/payment-intents/intent`, () => ({
      status: 200,
      body: {
        intent: { status: 'PENDING' },
        invoice: { status: 'VOID', remainingAmount: 2000 },
      },
    }));
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    const p = payment(storage);
    await p.reload();
    expect(p.getSnapshot().member?.paymentPending).toBe(false);
    expect(p.getSnapshot().payUrl).toBeUndefined();
  });
  it('asks confirmation before cancelling an owned pending package purchase', async () => {
    let cancelled = false;
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: cancelled ? 'VOID' : 'PENDING',
            billingInvoiceId: 'invoice',
          },
        },
      ],
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/cancel`, (request) => {
      expect(request.body).toEqual({});
      cancelled = true;
      member = { ...member, billingInvoiceId: null };
      return { status: 200, body: {} };
    });
    const { user } = session(`/business/payments/membership/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Hủy yêu cầu mua gói' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/cancel`)).toHaveLength(0);
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy yêu cầu mua gói' }),
    );
    expect(await screen.findByRole('heading', { name: 'Chọn gói hội viên' })).toBeInTheDocument();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/cancel`)).toHaveLength(1);
  });
  it('recovers the existing checkout after reopening the page and adopts the server request ID', async () => {
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, () => ({
      status: 200,
      body: {
        intent: { paymentIntentId: 'intent', clientRequestId: 'original-server-request' },
        payUrl: 'https://pay.payos.vn/web/recovered',
      },
    }));
    const p = payment(storage);
    await p.reload();
    await p.launch(true);
    expect(p.getSnapshot().payUrl).toBe('https://pay.payos.vn/web/recovered');
    expect(p.getSnapshot().attempt?.clientRequestId).toBe('original-server-request');
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(1);
  });
  it.each(['FAILED', 'CANCELLED', 'EXPIRED'])(
    'allows a fresh attempt only after backend confirms %s without funds',
    async (status) => {
      const storage = createMemoryStore();
      storage.set(
        'bizconnect.payment.account.invoice',
        JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
      );
      server.on(`GET ${BILLING_API}/payment-intents/intent`, () => ({
        status: 200,
        body: {
          intent: { status, providerAmountPaid: 0 },
          invoice: { status: 'ISSUED', remainingAmount: 1000 },
        },
      }));
      const p = payment(storage);
      await p.reload();
      expect(p.getSnapshot().attempt).toBeUndefined();
      expect(storage.get('bizconnect.payment.account.invoice')).toBeNull();
    },
  );
  it('keeps a terminal attempt with provider funds for reconciliation', async () => {
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    server.on(`GET ${BILLING_API}/payment-intents/intent`, () => ({
      status: 200,
      body: {
        intent: { status: 'CANCELLED', providerAmountPaid: 100 },
        invoice: { status: 'ISSUED', remainingAmount: 1000 },
      },
    }));
    const p = payment(storage);
    await p.reload();
    await p.launch();
    expect(p.getSnapshot().attempt?.paymentIntentId).toBe('intent');
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
  });
  it('active membership renewal pays and reads the pending purchase invoice', async () => {
    member = { ...member, status: 'ACTIVE', billingInvoiceId: 'previous-invoice' };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [{ subscription: { status: 'PENDING', billingInvoiceId: 'invoice' } }],
    }));
    session(`/business/payments/membership/${id}`);
    const launch = await screen.findByRole('button', { name: 'Bắt đầu thanh toán' });
    expect(launch).toBeEnabled();
    expect(server.callsTo(`GET ${BILLING_API}/invoices/invoice/transactions`)).toHaveLength(1);
    expect(
      server.callsTo(`GET ${BILLING_API}/invoices/previous-invoice/transactions`),
    ).toHaveLength(0);
  });
  it('launches only the backend obligation with saved request ID and company IAM selectors', async () => {
    const calls: Array<{ path: string; options: Parameters<PaymentRequest>[1] }> = [];
    const transport: PaymentRequest = async <T,>(
      path: string,
      options: Parameters<PaymentRequest>[1],
    ) => {
      calls.push({ path, options });
      return apiRequest<T>(path, options);
    };
    const storage = createMemoryStore();
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, (r) => {
      const saved = JSON.parse(storage.get('bizconnect.payment.account.invoice') ?? '{}');
      expect(r.body).toEqual({
        clientRequestId: saved.clientRequestId,
        returnOrigin: window.location.origin,
        returnPath: `/business/payments/membership/${id}`,
      });
      expect(r.authorization).toBe('Bearer synthetic');
      return {
        status: 200,
        body: { intent: { paymentIntentId: 'intent' }, payUrl: 'https://provider.invalid/pay' },
      };
    });
    const p = payment(storage, transport);
    await p.reload();
    await p.launch();
    const launch = calls.find((c) => c.options?.method === 'POST');
    expect(launch?.options?.query).toEqual({ iamScopeType: 'COMPANY', iamScopeId: company });
    expect(launch?.options?.replayOnUnauthorized).toBe(false);
    expect(p.getSnapshot().member?.status).toBe('PENDING_FEE');
  });
  it('prevents launch when persistence cannot retain the key', async () => {
    const p = payment({ get: () => null, set: () => {}, remove: () => {} });
    await p.reload();
    await p.launch();
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
    expect(p.getSnapshot().error).toBeDefined();
  });
  it('recovers a lost response with the same key and never blind recreates', async () => {
    let n = 0;
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, () =>
      ++n === 1
        ? { status: 503, body: { code: 'UNAVAILABLE' } }
        : { status: 200, body: { intent: { paymentIntentId: 'intent' } } },
    );
    const p = payment();
    await p.reload();
    await p.launch();
    await p.launch();
    expect(n).toBe(1);
    await p.launch(true);
    const calls = server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`);
    expect(calls[0]?.body).toEqual(calls[1]?.body);
    expect(p.getSnapshot().payUrl).toBeUndefined();
  });
  it('provider redirect URL leaves authoritative pending status intact', async () => {
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, () => ({
      status: 200,
      body: {
        intent: { paymentIntentId: 'intent' },
        payUrl: 'https://provider.invalid/?resultCode=0',
      },
    }));
    const p = payment();
    await p.reload();
    await p.launch();
    expect(p.getSnapshot().member?.status).toBe('PENDING_FEE');
    expect(p.getSnapshot().result?.intent).toEqual({ status: 'PENDING' });
  });
  it('refreshes provider then reloads the backend membership state', async () => {
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    server.on(`POST ${BILLING_API}/payment-intents/intent/refresh`, () => {
      member = { ...member, status: 'ACTIVE' };
      return { status: 200, body: {} };
    });
    const p = payment(storage);
    await p.reload();
    await p.refresh();
    expect(p.getSnapshot().member?.status).toBe('ACTIVE');
  });
  it('does not call owner generic invoice detail/list APIs', async () => {
    const p = payment();
    await p.reload();
    expect(
      server.requests.some(
        (r) => r.path === `${BILLING_API}/invoices` || r.path === `${BILLING_API}/invoices/invoice`,
      ),
    ).toBe(false);
  });
  it('displays receipts as metadata without inventing objects', async () => {
    server.on(`GET ${BILLING_API}/invoices/invoice/receipts`, () => ({
      status: 200,
      body: [{ receiptNumber: 'RC-test', objectKey: null }],
    }));
    const p = payment();
    await p.reload();
    expect(p.getSnapshot().receipts).toEqual([{ receiptNumber: 'RC-test', objectKey: null }]);
  });
  it('restores known payment attempt on a new page without relaunch', async () => {
    const storage = createMemoryStore();
    storage.set(
      'bizconnect.payment.account.invoice',
      JSON.stringify({ clientRequestId: id, paymentIntentId: 'intent' }),
    );
    const p = payment(storage);
    await p.reload();
    await p.launch();
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
    expect(p.getSnapshot().attempt?.paymentIntentId).toBe('intent');
  });
  it('pending membership without invoice remains unpayable', async () => {
    member = { ...member, billingInvoiceId: null };
    const p = payment();
    await p.reload();
    await p.launch();
    await p.refresh();
    expect(server.requests.some((r) => r.method === 'POST')).toBe(false);
    expect(p.getSnapshot().member?.status).toBe('PENDING_FEE');
  });
});
describe('Versioned workflow requests', () => {
  it('reloads parent version after each child mutation', async () => {
    let v = 2;
    server.on(`GET ${companyPath}`, () => ({ status: 200, body: profile(v) }));
    server.on(`PUT ${companyPath}/industries/industry`, (r) => {
      expect((r.body as Row).version).toBe(v);
      v++;
      return { status: 200, body: {} };
    });
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    expect((r.getSnapshot().data?.company as Row).version).toBe(3);
    await r.mutate(`${companyPath}/industries/industry`, { version: 3 }, 'PUT');
    expect(v).toBe(4);
  });
  it('locks conflict until an explicit backend reload', async () => {
    server.on(`PUT ${companyPath}/industries/industry`, () => ({
      status: 409,
      body: { code: 'CONCURRENCY_CONFLICT' },
    }));
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    await r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    expect(server.callsTo(`PUT ${companyPath}/industries/industry`)).toHaveLength(1);
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
  });
  it('does not replay a mutation after a session challenge', async () => {
    server.on(`PUT ${companyPath}/industries/industry`, () => ({
      status: 401,
      body: { code: 'UNAUTHENTICATED' },
    }));
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    expect(server.callsTo(`PUT ${companyPath}/industries/industry`)).toHaveLength(1);
    expect(r.getSnapshot().writable).toBe(false);
  });
  it('single flights duplicate mutation clicks', async () => {
    let finish: (v: { status: number; body: Row }) => void = () => {};
    server.on(
      `PUT ${companyPath}/industries/industry`,
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    const first = r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    const second = await r.mutate(`${companyPath}/industries/industry`, { version: 2 }, 'PUT');
    expect(second.status).toBe('skipped');
    await waitFor(() =>
      expect(server.callsTo(`PUT ${companyPath}/industries/industry`)).toHaveLength(1),
    );
    finish({ status: 200, body: {} });
    await first;
  });
});
describe('Snapshot and lifecycle rules', () => {
  it('requires SA-approved business registration before sending a join request', () => {
    view.approvedBusinessRegistration = null;
    expect(canSubmitApplication(view)).toBe(false);
    view = application();
    expect(canSubmitApplication(view)).toBe(true);
    view.company = { status: 'SUSPENDED' };
    expect(canSubmitApplication(view)).toBe(false);
  });
  it('joining only submits an approved dossier from DRAFT', () => {
    view = application('SUBMITTED');
    expect(canSubmitApplication(view)).toBe(false);
    view = application();
    expect(canSubmitApplication(view)).toBe(true);
  });
  it('approved registration has no applicant mutation and paid package change stays deferred', () => {
    expect(registrationActions('APPROVED', false)).toEqual([]);
    expect(registrationActions('UNDER_REVIEW', true)).toEqual(['request-more-info', 'approve']);
  });
});
describe('Company and membership product workflows', () => {
  const ownerAccess = {
    scopeType: 'COMPANY',
    scopeId: company,
    roles: [{ type: 'SYSTEM', code: 'BUSINESS_OWNER' }],
    permissions: [],
    mfaVerified: false,
  };
  function restored(path: string) {
    const storage = createMemoryStore();
    persistedSession(storage);
    return renderApp(path, { storage });
  }
  it('resolves the Business Owner Company from IAM company-access', async () => {
    server.on('GET /iam/api/accounts/me/company-access', () => ({
      status: 200,
      body: ownerAccess,
    }));
    const { router, session: auth } = restored('/business/company');
    expect(await screen.findByText('Acme Legal')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Người đại diện' })).toBeVisible();
    expect(screen.getAllByText('Nguyễn Văn An').length).toBeGreaterThan(0);
    expect(router.state.location.pathname).toBe('/business/company');
    expect(auth.getSnapshot().accessContext).toEqual(owner);
    // Discovery needs no Company reference from registrations or the URL.
    expect(server.requests.some((r) => r.path.includes('business-registrations'))).toBe(false);
  });
  it('keeps the account usable and invents no Business authority without company access', async () => {
    const { router, session: auth } = restored('/business/company');
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
    expect(auth.getSnapshot().accessContext.status).toBe('unresolved');
    expect(server.callsTo('GET /iam/api/accounts/me/company-access')).toHaveLength(1);
  });
  it('ignores a company-access answer without BUSINESS_OWNER at a concrete Company', async () => {
    server.on('GET /iam/api/accounts/me/company-access', () => ({
      status: 200,
      body: { ...ownerAccess, roles: [{ type: 'CUSTOM', code: 'BUSINESS_OWNER' }] },
    }));
    const { router, session: auth } = restored('/business');
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
    expect(auth.getSnapshot().accessContext.status).toBe('unresolved');
  });
  it('re-checks IAM when owner authority appears after approval', async () => {
    const { user, router } = restored('/company-access');
    await user.click(await screen.findByRole('button', { name: 'Kiểm tra lại với IAM' }));
    expect(await screen.findByText(/IAM chưa xác nhận quyền chủ doanh nghiệp/)).toBeInTheDocument();
    server.on('GET /iam/api/accounts/me/company-access', () => ({
      status: 200,
      body: ownerAccess,
    }));
    await user.click(screen.getByRole('button', { name: 'Kiểm tra lại với IAM' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/business/company'));
  });
  it('verified applicant creates a draft without BUSINESS_OWNER authority', async () => {
    server.on('POST /company-membership/api/business-registrations', () => ({
      status: 200,
      body: { registration: { registrationId: id } },
    }));
    server.on(`GET ${regPath}`, () => ({
      status: 200,
      body: { registration: { status: 'DRAFT', version: 1 }, company: profile().company },
    }));
    server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${regPath}/documents`, () => ({ status: 200, body: [] }));
    const { user, router } = session('/business-registration', { status: 'unresolved' });
    await user.type(await screen.findByLabelText(/Tên pháp lý/), 'Acme Legal');
    await user.type(screen.getByLabelText(/Mã số thuế/), '1234567890');
    await user.type(screen.getByLabelText(/Tên hiển thị/), 'Acme');
    await user.type(screen.getByLabelText(/Email doanh nghiệp/), 'company@example.test');
    await user.type(screen.getByLabelText(/Số điện thoại doanh nghiệp/), '0901234567');
    await user.type(screen.getByLabelText(/Địa chỉ doanh nghiệp/), 'Hà Nội');
    await user.type(screen.getByLabelText(/Ngày thành lập/), '2019-01-01');
    await user.type(screen.getByLabelText(/^Giới thiệu/), 'Company introduction');
    await user.click(screen.getByRole('button', { name: 'Lưu và tiếp tục' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/business-registration/${id}`),
    );
    expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(1);
  });
  it('requires every registration field before creating a company', async () => {
    const { user } = session('/business-registration', { status: 'unresolved' });
    await user.click(await screen.findByRole('button', { name: 'Lưu và tiếp tục' }));
    expect(
      screen
        .getAllByRole('alert')
        .filter((item) => item.textContent === 'Vui lòng nhập thông tin.'),
    ).toHaveLength(8);
    expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(0);
  });
  it('never offers a new registration if this account already has one', async () => {
    server.on('GET /company-membership/api/business-registrations/mine', () => ({
      status: 200,
      body: {
        items: [{ registrationId: id, displayName: 'Existing business', status: 'NEED_MORE_INFO' }],
        page: 1,
        total: 1,
      },
    }));
    session('/business-registration', { status: 'unresolved' });
    expect(await screen.findByRole('link', { name: 'Mở hồ sơ' })).toHaveAttribute(
      'href',
      `/business-registration/${id}`,
    );
    expect(screen.queryByRole('button', { name: 'Lưu và tiếp tục' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã số thuế/)).not.toBeInTheDocument();
  });
  it('does not expose creation when the own-registration lookup fails', async () => {
    server.on('GET /company-membership/api/business-registrations/mine', () => ({
      status: 503,
      body: { code: 'DEPENDENCY_UNAVAILABLE' },
    }));
    session('/business-registration', { status: 'unresolved' });
    await screen.findByRole('button', { name: /Thử lại|Tải lại/ });
    expect(screen.queryByRole('button', { name: 'Lưu và tiếp tục' })).not.toBeInTheDocument();
  });
  it('applicant submits draft with registration version', async () => {
    server.on(`GET ${regPath}`, () => ({
      status: 200,
      body: {
        registration: { status: 'DRAFT', version: 6 },
        company: profile().company,
        documentChecklist: documentChecklist([legalType.code]),
      },
    }));
    server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${regPath}/documents`, () => ({
      status: 200,
      body: [
        {
          documentId: id,
          documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
          documentTypeName: 'Giấy chứng nhận đăng ký doanh nghiệp',
          isRequired: true,
          fileName: 'legal.pdf',
        },
      ],
    }));
    server.on(`POST ${regPath}/submit`, () => ({ status: 200, body: {} }));
    const { user } = session(`/business-registration/${id}`, { status: 'unresolved' });
    const next = await screen.findByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' });
    await waitFor(() => expect(next).toBeEnabled());
    await user.click(next);
    await user.click(await screen.findByRole('button', { name: 'Gửi xét duyệt' }));
    expect(server.callsTo(`POST ${regPath}/submit`)[0]?.body).toEqual({ version: 6 });
  });
  it('approved applicant stays owner pending without a company route unlock', async () => {
    server.on(`GET ${regPath}`, () => ({
      status: 200,
      body: { registration: { status: 'APPROVED', version: 6 }, company: profile().company },
    }));
    server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${regPath}/documents`, () => ({ status: 200, body: [] }));
    const { session: auth } = session(`/business-registration/${id}`, { status: 'unresolved' });
    expect(await screen.findByText('Đã duyệt')).toBeInTheDocument();
    expect(auth.getSnapshot().accessContext.status).toBe('unresolved');
    expect(screen.queryByRole('button', { name: 'Gửi xét duyệt' })).not.toBeInTheDocument();
  });
  it('SUPER_ADMIN starts review with actual version', async () => {
    const path = `/company-membership/api/admin/business-registrations/${id}`;
    server.on(`GET ${path}`, () => ({
      status: 200,
      body: { registration: { status: 'SUBMITTED', version: 9 }, company: profile().company },
    }));
    server.on(`GET ${path}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${path}/documents`, () => ({ status: 200, body: [] }));
    server.on(`POST ${path}/start-review`, () => ({ status: 200, body: {} }));
    const { user } = session(`/admin/company-registrations/${id}`, {
      status: 'resolved',
      role: 'SUPER_ADMIN',
      scopeType: 'PLATFORM',
      scopeId: null,
    });
    await user.click(await screen.findByRole('tab', { name: 'Hiệp hội tham gia & Đăng ký' }));
    await user.click(await screen.findByRole('button', { name: 'Bắt đầu xét duyệt' }));
    expect(server.callsTo(`POST ${path}/start-review`)[0]?.body).toEqual({
      version: 9,
    });
  });
  it('owner profile form excludes immutable legal identity', async () => {
    const { user } = session('/business/company');
    await user.click(await screen.findByRole('button', { name: 'Sửa thông tin' }));
    expect(screen.queryByLabelText(/Tên pháp lý/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã số thuế/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Tên hiển thị/)).toBeInTheDocument();
  });
  it('edits company email, phone and address in one profile with the current version', async () => {
    server.on(`PUT ${companyPath}`, () => ({ status: 200, body: {} }));
    const { user } = session('/business/company');
    await user.click(await screen.findByRole('button', { name: 'Sửa thông tin' }));
    const dialog = screen.getByRole('dialog', { name: 'Sửa thông tin doanh nghiệp' });
    await user.type(within(dialog).getByLabelText(/Email doanh nghiệp/), 'company@example.test');
    await user.type(within(dialog).getByLabelText(/Số điện thoại doanh nghiệp/), '0901234567');
    await user.type(within(dialog).getByLabelText(/Địa chỉ doanh nghiệp/), 'Hà Nội');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thông tin' }));
    await waitFor(() => expect(server.callsTo(`PUT ${companyPath}`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${companyPath}`)[0]?.body).toMatchObject({
      version: 2,
      email: 'company@example.test',
      phone: '0901234567',
      address: 'Hà Nội',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('public profile reads only anonymous projection without private legal data', async () => {
    server.on(`GET ${companyPath}/public-profile`, () => ({
      status: 200,
      body: { ...profile(), company: { displayName: 'Public Acme', description: 'Public intro' } },
    }));
    renderApp(`/public/companies/${company}`);
    expect(await screen.findByRole('heading', { name: 'Public Acme' })).toBeInTheDocument();
    expect(screen.queryByText('Acme Legal')).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${companyPath}/public-profile`)[0]?.authorization).toBeNull();
  });
  it('DRAFT sends the SA dossier without uploading or answering again', async () => {
    view = application();
    server.on(`POST ${appPath}/submit`, () => ({ status: 200, body: {} }));
    const { user } = session(`/business/membership-applications/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Gửi yêu cầu gia nhập' }));
    expect(server.callsTo(`POST ${appPath}/submit`)[0]?.body).toEqual({ version: 4 });
    expect(screen.queryByText('Tải tài liệu lên')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Phản hồi bổ sung/)).not.toBeInTheDocument();
  });
  it('AA sees SA-approved documents and no second review/upload controls', async () => {
    view = application('SUBMITTED');
    view.approvedBusinessRegistration = {
      status: 'APPROVED',
      documents: [
        {
          documentId: id,
          documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
          documentTypeName: 'Giấy chứng nhận đăng ký doanh nghiệp',
          isRequired: true,
          fileName: 'certificate.pdf',
        },
      ],
    };
    server.on(`GET ${assoc}/membership-applications/${id}`, () => ({ status: 200, body: view }));
    session(`/association/membership-applications/${id}`, admin);
    expect(await screen.findByText('certificate.pdf')).toBeInTheDocument();
    expect(screen.queryByText('Yêu cầu bổ sung')).not.toBeInTheDocument();
    expect(screen.queryByText('Tải tài liệu lên')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chấp nhận gia nhập' })).toBeEnabled();
  });
  it('AA approval waits for owner package selection without accepting a price or due date', async () => {
    view = application('SUBMITTED');
    server.on(`GET ${assoc}/membership-applications/${id}`, () => ({ status: 200, body: view }));
    server.on(`POST ${assoc}/membership-applications/${id}/approve`, () => ({
      status: 200,
      body: {
        membership: { status: 'PENDING_FEE' },
        invoiceProvisioningStatus: 'AWAITING_PACKAGE_SELECTION',
      },
    }));
    const { user } = session(`/association/membership-applications/${id}`, admin);
    await user.click(await screen.findByRole('button', { name: 'Chấp nhận gia nhập' }));
    expect(
      await screen.findByText(/Doanh nghiệp có thể chọn gói hội viên và thanh toán/),
    ).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${assoc}/membership-applications/${id}/approve`)[0]?.body,
    ).toMatchObject({ version: 4 });
    expect(screen.queryByLabelText(/Mã gói duyệt/)).not.toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument(); // Company is SA-approved; membership is still unpaid.
    expect(member.status).toBe('PENDING_FEE');
  });
  it('invitation acceptance confirms submission of the approved dossier without activating membership', async () => {
    const path = `/company-membership/api/companies/${company}/membership-invitations`;
    server.on(`GET ${path}`, () => ({
      status: 200,
      body: { items: [{ invitation: { invitationId: id }, effectiveStatus: 'PENDING' }], total: 1 },
    }));
    view = application('SUBMITTED');
    server.on(`POST ${path}/${id}/accept`, () => ({ status: 200, body: { application: view } }));
    const { user, router } = session('/business/membership-invitations');
    await user.click(
      await screen.findByRole('button', { name: 'Chấp nhận lời mời và gửi yêu cầu gia nhập' }),
    );
    expect(server.callsTo(`POST ${path}/${id}/accept`)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Chấp nhận và gửi yêu cầu' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/business/membership-applications/${id}`),
    );
    expect(member.status).toBe('PENDING_FEE');
  });
  it('owner package purchase replaces instant tier changes without duplicate contacts', async () => {
    member = { ...member, status: 'ACTIVE' };
    server.on(`GET ${memberPath}/history`, () => ({
      status: 200,
      body: [],
    }));
    session(`/business/memberships/${id}`);
    await screen.findByText('Đang hoạt động');
    expect(screen.queryByRole('button', { name: 'Lưu thông tin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yêu cầu thay đổi' })).not.toBeInTheDocument();
    expect(screen.getByText('Mua hoặc gia hạn gói')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Đổi gói' })).not.toBeInTheDocument();
  });
  it('owner payment receipt offers metadata and no fake download or activation', async () => {
    server.on(`GET ${BILLING_API}/invoices/invoice/receipts`, () => ({
      status: 200,
      body: [{ receiptId: id, receiptNumber: 'RC-test', objectKey: null }],
    }));
    session(`/business/payments/membership/${id}`);
    expect(await screen.findByText('RC-test')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /tải/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Gói được kích hoạt sau khi hệ thống xác nhận/)).toBeInTheDocument();
    expect(server.requests.some((r) => r.method === 'POST' && r.path.startsWith(BILLING_API))).toBe(
      false,
    );
  });
});
describe('Discovery without typed identifiers', () => {
  it('applicant opens an own registration from the self-only list', async () => {
    server.on('GET /company-membership/api/business-registrations/mine', () => ({
      status: 200,
      body: {
        items: [
          {
            registrationId: id,
            companyId: company,
            status: 'NEED_MORE_INFO',
            taxId: '1234567890',
            legalName: 'Acme Legal',
            displayName: 'Acme',
            createdAt: '2026-10-01T00:00:00Z',
            updatedAt: '2026-10-02T00:00:00Z',
            version: 3,
          },
        ],
        page: 1,
        pageSize: 10,
        total: 1,
      },
    }));
    server.on(`GET ${regPath}`, () => ({
      status: 200,
      body: { registration: { status: 'NEED_MORE_INFO', version: 3 }, company: profile().company },
    }));
    server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${regPath}/documents`, () => ({ status: 200, body: [] }));
    const { user, router } = session('/business-registration', { status: 'unresolved' });
    expect(await screen.findByText('Yêu cầu bổ sung')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã hồ sơ đăng ký/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Mở hồ sơ' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/business-registration/${id}`),
    );
  });
  it('owner applies after choosing an ACTIVE association from the directory', async () => {
    server.on('GET /platform-tenant/api/associations', () => ({
      status: 200,
      body: {
        items: [{ tenantId: tenant, displayName: 'Hiệp hội Doanh nghiệp A', shortName: 'HHA' }],
        page: 1,
        pageSize: 20,
        totalCount: 1,
        totalPages: 1,
      },
    }));
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: {
        packages: [{ packageId: id, name: 'Gói Vàng' }],
      },
    }));
    server.on(`POST ${companyPath}/membership-applications`, () => ({
      status: 201,
      body: { application: { applicationId: id } },
    }));
    const { user } = session('/business/membership-applications/new');
    expect(screen.queryByLabelText(/Mã hiệp hội/)).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Hiệp hội Doanh nghiệp A/ }));
    expect(screen.queryByLabelText(/Gói dự kiến/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem trước yêu cầu' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${companyPath}/membership-applications`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${companyPath}/membership-applications`)[0]?.body).toMatchObject({
      tenantId: tenant,
    });
  });
  it('association admin invites a company chosen from the ACTIVE company lookup', async () => {
    server.on(`GET ${assoc}/membership-packages`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 100, total: 0 },
    }));
    server.on(`GET ${assoc}/membership-invitations`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }));
    server.on(`GET ${assoc}/company-lookup`, () => ({
      status: 200,
      body: {
        items: [
          { companyId: company, displayName: 'Acme', ownerEmail: 'ow***@acme.test' },
          {
            companyId: 'member-company',
            displayName: 'Acme Member',
            ownerEmail: 'me***@acme.test',
            relationship: 'MEMBER',
          },
        ],
        page: 1,
        pageSize: 8,
        total: 2,
      },
    }));
    server.on(`POST ${assoc}/membership-invitations`, () => ({ status: 201, body: {} }));
    const { user } = session('/association/membership-invitations', admin);
    expect(await screen.findByText('Chưa có lời mời nào.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mời doanh nghiệp' }));
    const dialog = screen.getByRole('dialog');
    // Suggestions appear while typing, without a separate search button.
    await user.type(within(dialog).getByRole('combobox', { name: /Doanh nghiệp/ }), 'Ac');
    const suggestions = await within(dialog).findByRole('listbox', { name: 'Gợi ý doanh nghiệp' });
    expect(within(suggestions).getByText('ow***@acme.test')).toBeInTheDocument();
    expect(within(suggestions).getByRole('button', { name: /Acme Member/ })).toBeDisabled();
    expect(within(suggestions).getByText('Đã là hội viên')).toBeInTheDocument();
    await user.click(within(suggestions).getByRole('button', { name: /^Acmes?ow/ }));
    expect(within(dialog).getByText('Doanh nghiệp được mời')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${assoc}/membership-invitations`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${assoc}/membership-invitations`)[0]?.body).toMatchObject({
      companyId: company,
      proposedPackageId: null,
      expiresAt: null,
    });
    expect(await screen.findByText('Đã gửi lời mời tới Acme.')).toBeInTheDocument();
  });
});

describe('Business applicant corrections', () => {
  it('offers Company onboarding to a business onboarding account without granting a business role', async () => {
    const { session: auth } = session('/account', { status: 'onboarding', role: 'BUSINESS_OWNER' });
    expect(
      await screen.findByRole('link', { name: 'Hoàn thiện hồ sơ doanh nghiệp' }),
    ).toHaveAttribute('href', '/business-registration');
    expect(auth.getSnapshot().accessContext.status).toBe('onboarding');
    // A business applicant is not steered into association onboarding.
    expect(screen.queryByRole('link', { name: 'Chọn gói cho hiệp hội' })).not.toBeInTheDocument();
  });

  it('does not offer onboarding while the access context is unresolved', async () => {
    session('/account', { status: 'unresolved' });
    expect(await screen.findByText('Chưa xác định được quyền truy cập')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Hoàn thiện hồ sơ doanh nghiệp' }),
    ).not.toBeInTheDocument();
  });

  it.each(['REJECTED', 'NEED_MORE_INFO'])(
    'allows correction of %s and explains unchanged resubmission',
    async (status) => {
      const companyData = {
        ...(profile().company as Row),
        email: 'company@example.test',
        phone: '0901234567',
        address: 'Hà Nội',
      };
      let registration = { status, version: 6, decisionReason: 'Bổ sung giấy tờ hợp lệ' };
      server.on(`GET ${regPath}`, () => ({
        status: 200,
        body: {
          registration,
          company: companyData,
          documentChecklist: documentChecklist([legalType.code]),
        },
      }));
      server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
      server.on(`GET ${regPath}/documents`, () => ({
        status: 200,
        body: [
          {
            documentId: id,
            documentType: 'BUSINESS_REGISTRATION_CERTIFICATE',
            documentTypeName: 'Giấy chứng nhận đăng ký doanh nghiệp',
            isRequired: true,
            fileName: 'legal.pdf',
          },
        ],
      }));
      server.on(`POST ${regPath}/resubmit`, () => ({
        status: 400,
        body: { code: 'REGISTRATION_SUPPLEMENT_REQUIRED' },
      }));
      server.on(`PUT ${regPath}`, (request) => {
        expect(request.body).toMatchObject({
          displayName: 'Acme corrected',
          version: 6,
          companyVersion: 2,
        });
        Object.assign(companyData, request.body);
        registration = { ...registration, version: 7 };
        return {
          status: 200,
          body: {
            registration,
            company: companyData,
            documentChecklist: documentChecklist([legalType.code]),
          },
        };
      });
      const { user } = session(`/business-registration/${id}`, { status: 'unresolved' });
      expect(await screen.findByText('Bổ sung giấy tờ hợp lệ')).toBeInTheDocument();
      const next = screen.getByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' });
      await waitFor(() => expect(next).toBeEnabled());
      await user.click(next);
      await user.click(await screen.findByRole('button', { name: 'Gửi lại' }));
      expect(
        await screen.findByText(/Bạn cần sửa thông tin doanh nghiệp hoặc bổ sung tài liệu/),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Tải lại dữ liệu' }));
      await user.click(screen.getByRole('button', { name: 'Bước 1: Thông tin doanh nghiệp' }));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Chỉnh sửa thông tin' })).toBeEnabled(),
      );
      await user.click(screen.getByRole('button', { name: 'Chỉnh sửa thông tin' }));
      await user.clear(screen.getByLabelText(/Tên hiển thị/));
      await user.type(screen.getByLabelText(/Tên hiển thị/), 'Acme corrected');
      await user.click(screen.getByRole('button', { name: 'Lưu và tiếp tục' }));
      await waitFor(() => expect(server.callsTo(`PUT ${regPath}`)).toHaveLength(1));
      await waitFor(() => expect(screen.queryByLabelText(/Tên hiển thị/)).not.toBeInTheDocument());
      server.on(`POST ${regPath}/resubmit`, (request) => {
        expect(request.body).toEqual({ version: 7 });
        registration = { ...registration, status: 'SUBMITTED', version: 8 };
        return {
          status: 200,
          body: {
            registration,
            company: companyData,
            documentChecklist: documentChecklist([legalType.code]),
          },
        };
      });
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' })).toBeEnabled(),
      );
      await user.click(screen.getByRole('button', { name: 'Tiếp tục: Kiểm tra và gửi' }));
      await user.click(await screen.findByRole('button', { name: 'Gửi lại' }));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Gửi lại' })).not.toBeInTheDocument(),
      );
      expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(0);
    },
  );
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
  it('shows the running package promotion and the discount frozen on a purchase', async () => {
    prepare();
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: {
        packages: [
          {
            ...offer,
            promotion: {
              promotionId: 'promo',
              name: 'Ưu đãi tháng 11',
              discountType: 'PERCENT',
              discountValue: 20,
              maxDiscountAmount: null,
              endsAt: '2099-11-30T16:59:59Z',
              remainingRedemptions: 7,
              newPurchaseDiscount: 240000,
              renewalDiscount: null,
            },
          },
        ],
      },
    }));
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: 'paid',
            status: 'PAID',
            billingInvoiceId: 'paid-invoice',
            purchaseKind: 'NEW_PURCHASE',
            promotionId: 'promo',
            promotionName: 'Ưu đãi tháng 10',
            discountAmount: 120000,
          },
          packageVersion: { ...offer, version: 1 },
        },
      ],
    }));
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Chọn gói hội viên' }));
    const note = (await screen.findByText(/Ưu đãi tháng 11 · Giảm 20%/)).closest(
      'div',
    ) as HTMLElement;
    expect(note).toHaveTextContent('1.200.000 đ');
    expect(note).toHaveTextContent('960.000 đ khi mua gói');
    expect(note).toHaveTextContent('còn 7 lượt');
    expect(screen.queryByText(/Khuyến mãi Ưu đãi tháng 10/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lịch sử giao dịch' })).toHaveAttribute(
      'href',
      '/business/payments',
    );
  });
  it('keeps a failed invoice purchase and retries that subscription instead of creating another', async () => {
    prepare();
    const term = {
      subscription: {
        subscriptionId: 'pending-purchase',
        status: 'PENDING',
        billingInvoiceId: null as string | null,
      },
      packageVersion: { ...offer, version: 1 },
    };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({ status: 200, body: [term] }));
    server.on(
      `POST ${memberPath}/package-subscriptions/pending-purchase/billing-invoice/retry`,
      () => {
        term.subscription.billingInvoiceId = 'retried-invoice';
        return { status: 200, body: { purchase: term, invoiceProvisioningStatus: 'PROVISIONED' } };
      },
    );
    const { user } = session(`/business/memberships/${id}`);
    const button = await screen.findByRole('button', { name: 'Thử tạo lại hóa đơn' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await screen.findByRole('link', { name: 'Thanh toán gói' });
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(0);
    expect(
      server.callsTo(
        `POST ${memberPath}/package-subscriptions/pending-purchase/billing-invoice/retry`,
      ),
    ).toHaveLength(1);
  });
  it('offers a different package for the next paid term without replacing the current one', async () => {
    prepare();
    member = { ...member, status: 'ACTIVE', packageId: 'package', endsAt: '2099-01-01T00:00:00Z' };
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: { packages: [offer, { ...offer, packageId: 'other', currentVersionId: 'other-v1' }] },
    }));
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Chọn gói cho kỳ tiếp theo' }));
    const options = await screen.findAllByRole('button', { name: 'Đặt gói cho kỳ tiếp theo' });
    expect(options).toHaveLength(2);
    for (const option of options) expect(option).toBeEnabled();
    expect(
      within(screen.getByRole('dialog')).getByText(/không hoàn tiền hoặc quy đổi/),
    ).toBeVisible();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(0);
  });
  it('shows the prepaid next term and prevents buying another before it begins', async () => {
    prepare();
    member = { ...member, status: 'ACTIVE', packageId: 'package', endsAt: '2099-02-01T00:00:00Z' };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: 'future',
            status: 'PAID',
            startsAt: '2099-01-01T00:00:00Z',
            endsAt: '2099-02-01T00:00:00Z',
          },
          packageVersion: { ...offer, name: 'Gói tiếp theo' },
        },
      ],
    }));
    session(`/business/memberships/${id}`);
    expect(await screen.findByText(/Đã thanh toán gói Gói tiếp theo/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Chọn gói cho kỳ tiếp theo' })).toBeDisabled();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(0);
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
  it('distinguishes an unpaid renewal from the current paid package and cancels it without changing paid validity', async () => {
    activeMember();
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'ISSUED', totalAmount: 1140000 },
    }));
    const pending = {
      subscription: {
        subscriptionId: 'renewal',
        billingInvoiceId: 'invoice',
        purchaseKind: 'RENEWAL',
        status: 'PENDING',
        createdAt: '2026-10-18T02:33:21Z',
        dueAt: '2026-10-25T02:33:21Z',
        promotionName: 'Ưu đãi t10',
        discountAmount: 60000,
      },
      packageVersion: offer,
    };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        pending,
        {
          subscription: { subscriptionId: 'old-cancelled', status: 'VOID' },
          packageVersion: { ...offer, name: 'Đơn cũ đã hủy' },
        },
      ],
    }));
    server.on(`POST ${memberPath}/package-subscriptions/renewal/cancel`, (request) => {
      expect(request.body).toEqual({});
      pending.subscription.status = 'VOID';
      return { status: 200, body: pending };
    });
    const originalEnd = member.endsAt;
    const { user } = session(`/business/memberships/${id}`);
    const renewal = await screen.findByRole('region', { name: 'Yêu cầu gia hạn đang chờ' });
    expect(await within(renewal).findByRole('link', { name: 'Thanh toán gia hạn' })).toBeVisible();
    expect(within(renewal).getByText('1.140.000 đ')).toBeVisible();
    expect(screen.queryByText('Đơn cũ đã hủy')).not.toBeInTheDocument();
    expect(screen.queryByText('2026-10-18T01:26:37Z')).not.toBeInTheDocument();
    expect(screen.queryByText('YEARLY')).not.toBeInTheDocument();
    await user.click(within(renewal).getByRole('button', { name: 'Hủy yêu cầu gia hạn' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy yêu cầu' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Yêu cầu gia hạn đang chờ' }),
      ).not.toBeInTheDocument(),
    );
    expect(member.endsAt).toBe(originalEnd);
    expect(member.status).toBe('ACTIVE');
    expect(await screen.findByRole('button', { name: 'Chọn gói cho kỳ tiếp theo' })).toBeVisible();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(0);
  });
  it('reconciles a cancelled Billing invoice before presenting it as payable', async () => {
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
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'VOID' },
    }));
    server.on(`POST ${memberPath}/package-subscriptions/renewal/reconcile`, () => {
      pending.subscription.status = 'VOID';
      return { status: 200, body: pending };
    });
    session(`/business/memberships/${id}`);
    await screen.findByRole('button', { name: 'Chọn gói cho kỳ tiếp theo' });
    expect(screen.queryByRole('link', { name: 'Thanh toán gia hạn' })).not.toBeInTheDocument();
    expect(
      server.callsTo(`POST ${memberPath}/package-subscriptions/renewal/reconcile`),
    ).toHaveLength(1);
    expect(member.status).toBe('ACTIVE');
  });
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

describe('Business membership hub', () => {
  it('summarizes a former membership without implying its old package is still valid and links straight to history', async () => {
    server.on(`GET ${companyPath}/memberships`, () => ({
      status: 200,
      body: {
        items: [
          {
            ...member,
            status: 'CANCELLED',
            packageId: 'package',
            packageName: 'Gói cũ',
            startsAt: '2025-10-18T01:00:00Z',
            endsAt: '2026-10-18T01:00:00Z',
          },
        ],
        total: 1,
      },
    }));
    session('/business/memberships');
    const link = await screen.findByRole('link', { name: 'Xem lịch sử tham gia' });
    expect(link).toHaveAttribute('href', `/business/memberships/${id}?section=history`);
    expect(screen.getByText('Gói gần nhất')).toBeVisible();
    expect(screen.getByText('Kỳ gói gần nhất kết thúc')).toBeVisible();
    expect(screen.queryByText('Có hiệu lực đến')).not.toBeInTheDocument();
    expect(screen.queryByText('2026-10-18T01:00:00Z')).not.toBeInTheDocument();
  });
  it('lists own applications in a tab of the members page and keeps old links working', async () => {
    server.on(`GET ${companyPath}/memberships`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    server.on(`GET ${companyPath}/membership-invitations`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    // The same company list answers both the tab count and the table.
    server.on(`GET ${companyPath}/membership-applications`, () => ({
      status: 200,
      body: {
        items: [
          {
            applicationId: id,
            tenantId: tenant,
            invitationId: null,
            status: 'SUBMITTED',
            submittedAt: '2026-10-15T00:00:00Z',
            reviewedAt: null,
            createdAt: '2026-10-14T00:00:00Z',
          },
        ],
        total: 1,
      },
    }));
    const { user, router } = session('/business/membership-applications');
    await waitFor(() => expect(router.state.location.search).toBe('?tab=applications'));
    expect(await screen.findByText('Chờ hiệp hội duyệt')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Yêu cầu đã gửi (1)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Tự đăng ký')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Hiệp hội đã tham gia' }));
    expect(await screen.findByText(/Doanh nghiệp chưa tham gia hiệp hội nào/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Tìm hiệp hội để tham gia' })[0]).toHaveAttribute(
      'href',
      '/business/membership-applications/new',
    );
  });
});

describe('Business association discovery relationships', () => {
  it.each([false, true])(
    'requires explicit association selection on a portal=%s',
    async (portal) => {
      const other = '44444444-4444-4444-8444-444444444444';
      server.on('GET /platform-tenant/api/associations', () => ({
        status: 200,
        body: {
          items: [
            { tenantId: tenant, displayName: 'Hiệp hội Hòa Bình' },
            { tenantId: other, displayName: 'Hiệp hội khác' },
          ],
          totalCount: 2,
        },
      }));
      server.on(`GET ${companyPath}/associations/${other}/membership-options`, () => ({
        status: 200,
        body: { packages: [] },
      }));
      server.on(`POST ${companyPath}/membership-applications`, () => ({
        status: 201,
        body: { application: { applicationId: id } },
      }));
      const storage = createMemoryStore();
      persistedSession(storage);
      const { user } = renderApp('/business/membership-applications/new', {
        storage,
        accessContext: owner,
        tenantSite: portal
          ? {
              status: 'resolved',
              site: {
                tenantId: tenant,
                subdomain: 'hoabinh',
                displayName: 'Hiệp hội Hòa Bình',
                shortName: null,
                primaryColor: null,
                secondaryColor: null,
              },
            }
          : { status: 'none' },
      });
      const choices = await screen.findByRole('list', { name: 'Kết quả: Tìm hiệp hội' });
      await waitFor(() => {
        for (const button of within(choices).getAllByRole('button')) {
          expect(button).toHaveAttribute('aria-pressed', 'false');
          expect(button).toBeEnabled();
        }
      });
      expect(
        server.callsTo(`GET ${companyPath}/associations/${tenant}/membership-options`),
      ).toHaveLength(0);
      expect(
        server.callsTo(`GET ${companyPath}/associations/${other}/membership-options`),
      ).toHaveLength(0);
      expect(screen.queryByRole('button', { name: 'Xem trước yêu cầu' })).not.toBeInTheDocument();

      await user.click(within(choices).getByRole('button', { name: 'Hiệp hội khác' }));
      await user.click(await screen.findByRole('button', { name: 'Xem trước yêu cầu' }));
      await waitFor(() =>
        expect(server.callsTo(`POST ${companyPath}/membership-applications`)).toHaveLength(1),
      );
      expect(server.callsTo(`POST ${companyPath}/membership-applications`)[0]?.body).toEqual({
        tenantId: other,
      });
      expect(
        server.callsTo(`GET ${companyPath}/associations/${tenant}/membership-options`),
      ).toHaveLength(0);
    },
  );

  it('marks existing memberships and open requests without offering duplicate creation', async () => {
    const other = '44444444-4444-4444-8444-444444444444';
    server.on(`GET ${companyPath}/association-relationships`, () => ({
      status: 200,
      body: [
        { tenantId: tenant, membershipId: id, membershipStatus: 'ACTIVE' },
        { tenantId: other, applicationId: id, applicationStatus: 'SUBMITTED' },
      ],
    }));
    server.on('GET /platform-tenant/api/associations', () => ({
      status: 200,
      body: {
        items: [
          { tenantId: tenant, displayName: 'Hiệp hội đang tham gia' },
          { tenantId: other, displayName: 'Hiệp hội chờ duyệt' },
        ],
        totalCount: 2,
      },
    }));
    session('/business/membership-applications/new');
    await screen.findByText('Đang hoạt động');
    expect(screen.getByRole('button', { name: /Hiệp hội đang tham gia/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Hiệp hội chờ duyệt/ })).toBeDisabled();
    expect(server.callsTo(`POST ${companyPath}/membership-applications`)).toHaveLength(0);
  });
  it('shows the next step for each membership without association administration actions', async () => {
    server.on(`GET ${companyPath}/memberships`, () => ({
      status: 200,
      body: {
        items: [
          { ...member, membershipId: id, status: 'PENDING_FEE' },
          { ...member, membershipId: 'expired', status: 'EXPIRED' },
        ],
        total: 2,
      },
    }));
    server.on(`GET ${companyPath}/membership-invitations`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    server.on(`GET ${companyPath}/membership-applications`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    session('/business/memberships');
    expect(await screen.findByRole('link', { name: 'Chọn gói và thanh toán' })).toHaveAttribute(
      'href',
      `/business/memberships/${id}`,
    );
    expect(screen.getByRole('link', { name: 'Mua gói để tiếp tục' })).toHaveAttribute(
      'href',
      '/business/memberships/expired',
    );
    expect(screen.queryByRole('button', { name: 'Tạm ngưng hội viên' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Chấm dứt tư cách hội viên' }),
    ).not.toBeInTheDocument();
  });
});

describe('Business membership history', () => {
  it('shows a suspension reason and opens a readable timeline without AA controls', async () => {
    member = { ...member, status: 'SUSPENDED' };
    server.on(`GET ${memberPath}/history`, () => ({
      status: 200,
      body: [
        {
          eventType: 'SUSPENDED',
          reason: 'Cần xác minh thông tin',
          occurredAt: '2026-10-17T01:00:00Z',
        },
      ],
    }));
    const { user, router } = session(`/business/memberships/${id}`);
    await waitFor(() =>
      expect(screen.getAllByText('Cần xác minh thông tin').length).toBeGreaterThan(0),
    );
    expect(
      screen.queryByRole('list', { name: 'Các mốc tham gia hiệp hội' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Lịch sử tham gia hiệp hội' }));
    expect(await screen.findByRole('list', { name: 'Các mốc tham gia hiệp hội' })).toBeVisible();
    expect(router.state.location.search).toBe('?section=history');
    expect(screen.getAllByText('Cần xác minh thông tin').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Khôi phục hội viên' })).not.toBeInTheDocument();
  });
  it('opens history from its URL, orders dated events newest first and removes technical status codes', async () => {
    server.on(`GET ${memberPath}/history`, () => ({
      status: 200,
      body: [
        {
          eventType: 'APPROVED_PENDING_FEE',
          fromStatus: 'PENDING_FEE',
          toStatus: 'PENDING_FEE',
          occurredAt: '2026-10-17T01:00:00Z',
        },
        {
          eventType: 'PACKAGE_PAID',
          fromStatus: 'PENDING_FEE',
          toStatus: 'ACTIVE',
          reason: 'VERIFIED_BILLING_PAID',
          occurredAt: '2026-10-18T01:00:00Z',
        },
      ],
    }));
    const { user } = session(`/business/memberships/${id}?section=history`);
    const list = await screen.findByRole('list', { name: 'Các mốc tham gia hiệp hội' });
    const entries = within(list).getAllByRole('listitem');
    const [newest, oldest] = entries;
    if (!newest || !oldest) throw new Error('Expected both membership milestones');
    expect(within(newest).getByRole('heading', { name: 'Đã thanh toán gói' })).toBeVisible();
    expect(
      within(oldest).getByRole('heading', { name: 'Chấp nhận gia nhập, chờ mua gói' }),
    ).toBeVisible();
    expect(within(list).getByText('Hệ thống đã xác nhận thanh toán')).toBeVisible();
    expect(within(list).queryByText('VERIFIED_BILLING_PAID')).not.toBeInTheDocument();
    expect(within(list).queryByText('ACTIVE')).not.toBeInTheDocument();
    expect(within(list).queryByText('2026-10-18T01:00:00Z')).not.toBeInTheDocument();
    const tab = screen.getByRole('tab', { name: 'Lịch sử tham gia hiệp hội' });
    tab.focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Gói hội viên' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.queryByRole('list', { name: 'Các mốc tham gia hiệp hội' }),
    ).not.toBeInTheDocument();
  });
});

describe('Pending purchase cancellation contracts', () => {
  it('asks again before cancelling a pending purchase and leaving, and preserves membership when money exists', async () => {
    server.on(`POST ${memberPath}/leave`, (request) => ({
      status: 409,
      body: {
        code: (request.body as Row).cancelPendingPurchase
          ? 'PACKAGE_PAYMENT_ALREADY_COLLECTED'
          : 'MEMBERSHIP_PAYMENT_IN_PROGRESS',
      },
    }));
    const { user } = session(`/business/memberships/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Rời hiệp hội' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Rời hiệp hội' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Hủy khoản đang chờ và rời hiệp hội?',
    });
    const confirm = within(dialog).getByRole('button', { name: 'Hủy khoản chờ và rời hiệp hội' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() => expect(server.callsTo(`POST ${memberPath}/leave`)).toHaveLength(2));
    expect(server.callsTo(`POST ${memberPath}/leave`)[1]?.body).toMatchObject({
      version: 8,
      cancelPendingPurchase: true,
    });
    expect(member.status).not.toBe('CANCELLED');
  });

  it('AA cancels only the pending purchase without a reason using its authoritative invoice source', async () => {
    const path = `${assoc}/memberships/${id}`;
    server.on(`GET ${path}`, () => ({ status: 200, body: member }));
    server.on(`GET ${path}/package-history`, () => ({
      status: 200,
      body: [{ packageName: 'Gói thử', status: 'PENDING', billingInvoiceId: 'invoice' }],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice`, () => ({
      status: 200,
      body: { invoice: { sourceType: 'MEMBERSHIP_FEE', sourceId: 'term', tenantId: tenant } },
    }));
    server.on(`POST ${path}/package-subscriptions/term/cancel`, () => ({ status: 200, body: {} }));
    const { user } = session(`/association/memberships/${id}?section=package-history`, admin);
    await user.click(await screen.findByRole('button', { name: 'Hủy khoản mua đang chờ' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Hủy khoản mua' });
    expect(confirm).toBeEnabled();
    expect(within(dialog).queryByLabelText(/Lý do/)).not.toBeInTheDocument();
    await user.click(confirm);
    await waitFor(() =>
      expect(server.callsTo(`POST ${path}/package-subscriptions/term/cancel`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${path}/package-subscriptions/term/cancel`)[0]?.body).toEqual({});
  });
});

describe('Business checkout presentation', () => {
  it('activates a paid purchase using trusted reconciliation without a saved browser attempt', async () => {
    let reconciled = false;
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: reconciled ? 'PAID' : 'PENDING',
            billingInvoiceId: 'invoice',
          },
          packageVersion: { name: 'Gói đã mua' },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'PAID' },
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/reconcile`, () => {
      reconciled = true;
      member = { ...member, status: 'ACTIVE' };
      return { status: 200, body: { subscription: { status: 'PAID' } } };
    });
    const experience = new PaymentExperience(
      'account',
      company,
      id,
      apiRequest,
      createMemoryStore(),
    );
    await experience.reload();
    expect(experience.getSnapshot().error).toBeUndefined();
    expect(experience.getSnapshot().member?.status).toBe('ACTIVE');
    expect(experience.getSnapshot().member?.paymentPending).toBe(false);
    expect(experience.getSnapshot().notice).toContain('Đã thanh toán');
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/reconcile`)).toHaveLength(
      1,
    );
    expect(server.callsTo(`POST ${BILLING_API}/payment-intents`)).toHaveLength(0);
  });
  it('retains paid history independently of checkout, with company-scoped invoice and PayOS details', async () => {
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: 'PAID',
            billingInvoiceId: 'invoice',
            createdAt: '2026-10-18T01:18:45Z',
            discountAmount: 0,
          },
          packageVersion: { name: 'Gói đã thanh toán', price: 1140000 },
        },
        {
          subscription: {
            subscriptionId: 'old',
            status: 'VOID',
            billingInvoiceId: 'old-invoice',
            createdAt: '2026-10-17T01:18:45Z',
          },
          packageVersion: { name: 'Gói đã hủy', price: 10000 },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, (request) => {
      expect(request.query.get('iamScopeType')).toBe('COMPANY');
      expect(request.query.get('iamScopeId')).toBe(company);
      return {
        status: 200,
        body: { invoiceNumber: 'INV-TEST-PAID', status: 'PAID', paidAmount: 1140000 },
      };
    });
    server.on(`GET ${BILLING_API}/invoices/invoice/payment-attempts`, (request) => {
      expect(request.query.get('iamScopeId')).toBe(company);
      return { status: 200, body: [] };
    });
    session(`/business/payments/membership/${id}/history`);
    await screen.findByText('Gói đã thanh toán');
    expect(screen.getByText('Gói đã hủy')).toBeInTheDocument();
    expect(screen.getByText('Đã kích hoạt gói')).toBeInTheDocument();
    await (
      await import('@testing-library/user-event')
    ).default
      .setup()
      .click(
        within(screen.getByText('Gói đã thanh toán').closest('article') ?? document.body).getByRole(
          'button',
          { name: 'Xem hóa đơn và giao dịch' },
        ),
      );
    await screen.findByText('INV-TEST-PAID');
    expect(screen.getByRole('heading', { name: 'Các lần thanh toán' })).toBeInTheDocument();
    expect(server.callsTo(`POST ${BILLING_API}/payment-intents`)).toHaveLength(0);
  });
  it('returns from confirmed PayOS cancellation to package selection even before the Company event arrives', async () => {
    const intent = '44444444-4444-4444-8444-444444444444';
    let verified = false;
    let reconciled = false;
    server.on(`POST ${BILLING_API}/payment-intents/${intent}/refresh`, () => {
      verified = true;
      return { status: 200, body: { status: 'CANCELLED', providerAmountPaid: 0 } };
    });
    server.on(`GET ${BILLING_API}/payment-intents/${intent}`, () => {
      expect(verified).toBe(true);
      return {
        status: 200,
        body: {
          intent: { paymentIntentId: intent, status: 'CANCELLED', requestedAmount: 50000 },
          invoice: {
            invoiceId: 'invoice',
            status: 'VOID',
            remainingAmount: 0,
            sourceType: 'MEMBERSHIP_FEE',
            sourceId: id,
            tenantId: tenant,
          },
        },
      };
    });
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: reconciled ? 'VOID' : 'PENDING',
            billingInvoiceId: 'invoice',
          },
          packageVersion: { name: 'Gói cũ đã hủy' },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'VOID' },
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/reconcile`, () => {
      expect(verified).toBe(true);
      reconciled = true;
      member = { ...member, billingInvoiceId: null };
      return { status: 200, body: {} };
    });
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: {
        packages: [
          {
            packageId: 'other',
            currentVersionId: 'other-version',
            name: 'Gói mới đang bán',
            price: 120000,
            billingCycle: 'YEARLY',
          },
        ],
      },
    }));
    session(
      `/payment/cancel?paymentIntentId=${intent}&returnPath=${encodeURIComponent(`/business/payments/membership/${id}`)}`,
    );
    expect(await screen.findByRole('heading', { name: 'Gói mới đang bán' })).toBeInTheDocument();
    expect(
      screen.getByText('Đã hủy yêu cầu mua gói trên PayOS. Bạn có thể chọn gói khác.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chọn gói và tạo hóa đơn' })).toBeEnabled();
    expect(screen.queryByText('Gói cũ đã hủy')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bắt đầu thanh toán' })).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/reconcile`)).toHaveLength(
      1,
    );
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/cancel`)).toHaveLength(0);
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
  });

  it('creates the selected package on the checkout page before explicitly opening PayOS', async () => {
    member = { ...member, billingInvoiceId: null };
    let terms: Row[] = [];
    const offer = {
      packageId: 'offer',
      currentVersionId: 'version',
      name: 'Gói kết nối mới',
      price: 1000,
      billingCycle: 'MONTHLY',
    };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({ status: 200, body: terms }));
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: { packages: [offer] },
    }));
    server.on(`POST ${memberPath}/package-subscriptions`, (request) => {
      expect(request.body).toMatchObject({
        packageVersionId: 'version',
        clientRequestId: expect.any(String),
      });
      terms = [
        {
          subscription: {
            subscriptionId: 'new-purchase',
            status: 'PENDING',
            billingInvoiceId: 'invoice',
          },
          packageVersion: offer,
        },
      ];
      return {
        status: 200,
        body: { purchase: terms[0], invoiceProvisioningStatus: 'PROVISIONED' },
      };
    });
    server.on(`POST ${BILLING_API}/invoices/invoice/payment-intents`, () => ({
      status: 200,
      body: { intent: { paymentIntentId: 'intent' }, payUrl: 'https://pay.payos.vn/web/checkout' },
    }));
    const { user } = session(`/business/payments/membership/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Chọn gói và tạo hóa đơn' }));
    const pay = await screen.findByRole('button', { name: 'Bắt đầu thanh toán' });
    expect(screen.queryByRole('heading', { name: 'Chọn gói hội viên' })).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
    await user.click(pay);
    expect(
      await screen.findByRole('link', { name: 'Tiếp tục thanh toán tại PayOS' }),
    ).toHaveAttribute('href', 'https://pay.payos.vn/web/checkout');
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions`)).toHaveLength(1);
  });

  it('shows package selection in checkout and never revives a void historical purchase', async () => {
    member = { ...member, billingInvoiceId: null };
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: 'old-void',
            status: 'VOID',
            billingInvoiceId: 'old-invoice',
          },
          packageVersion: { name: 'Gói cũ đã hủy', price: 50000, billingCycle: 'MONTHLY' },
        },
      ],
    }));
    server.on(`GET ${companyPath}/associations/${tenant}/membership-options`, () => ({
      status: 200,
      body: {
        packages: [
          {
            packageId: 'new-package',
            currentVersionId: 'new-version',
            name: 'Gói mới đang bán',
            price: 120000,
            billingCycle: 'YEARLY',
          },
        ],
      },
    }));
    session(`/business/payments/membership/${id}`);
    expect(await screen.findByRole('heading', { name: 'Gói mới đang bán' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chọn gói và tạo hóa đơn' })).toBeEnabled();
    expect(screen.queryByText('Gói cũ đã hủy')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bắt đầu thanh toán' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${BILLING_API}/invoices/old-invoice`)).toHaveLength(0);
  });

  it('reads the pending invoice amount before creating a provider payment attempt', async () => {
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: 'purchase',
            status: 'PENDING',
            billingInvoiceId: 'invoice',
          },
          packageVersion: { name: 'Gói giao thương', price: 120000, billingCycle: 'YEARLY' },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'ISSUED', totalAmount: 100000, paidAmount: 0, discountAmount: 20000 },
    }));
    session(`/business/payments/membership/${id}`);
    expect(await screen.findByText('100.000 đ')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gói giao thương' })).toBeInTheDocument();
    expect(screen.getByText('PayOS · Chuyển khoản VietQR')).toBeInTheDocument();
    expect(screen.queryByText('Mã thanh toán')).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${BILLING_API}/invoices/invoice/payment-intents`)).toHaveLength(0);
  });

  it('reconciles a void invoice without needing a saved browser attempt', async () => {
    let reconciled = false;
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: reconciled ? 'VOID' : 'PENDING',
            billingInvoiceId: 'invoice',
          },
        },
      ],
    }));
    server.on(`GET ${BILLING_API}/invoices/invoice/checkout-summary`, () => ({
      status: 200,
      body: { status: 'VOID' },
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/reconcile`, () => {
      reconciled = true;
      member = { ...member, billingInvoiceId: null };
      return { status: 200, body: {} };
    });
    const p = payment();
    await p.reload();
    expect(p.getSnapshot().error).toBeUndefined();
    expect(p.getSnapshot().purchase).toBeUndefined();
    expect(p.getSnapshot().invoice).toBeUndefined();
    expect(p.getSnapshot().member?.paymentPending).toBe(false);
    expect(server.callsTo(`POST ${memberPath}/package-subscriptions/${id}/reconcile`)).toHaveLength(
      1,
    );
  });

  it('retains checkout and error feedback when cancellation is refused after funds arrive', async () => {
    server.on(`GET ${memberPath}/package-subscriptions`, () => ({
      status: 200,
      body: [
        {
          subscription: {
            subscriptionId: id,
            status: 'PENDING',
            billingInvoiceId: 'invoice',
          },
        },
      ],
    }));
    server.on(`POST ${memberPath}/package-subscriptions/${id}/cancel`, () => ({
      status: 409,
      body: { code: 'PACKAGE_PAYMENT_ALREADY_COLLECTED' },
    }));
    const { user } = session(`/business/payments/membership/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Hủy yêu cầu mua gói' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy yêu cầu mua gói' }),
    );
    await waitFor(() =>
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(/Đã có tiền/),
    );
    expect(screen.queryByRole('heading', { name: 'Chọn gói hội viên' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('Business transaction history', () => {
  const invoice = {
    invoiceId: 'history-invoice',
    invoiceNumber: 'INV-HISTORY',
    tenantId: tenant,
    sourceType: 'MEMBERSHIP_FEE',
    status: 'PAID',
    totalAmount: 1140000,
    paidAmount: 1140000,
    paidAt: '2026-10-18T01:18:45Z',
    issuedAt: '2026-10-18T01:17:41Z',
  };
  it('opens invoice history without active memberships and can inspect an old association payment', async () => {
    server.on(`GET ${companyPath}/memberships`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    server.on(`GET ${BILLING_API}/invoices`, (request) => {
      expect(request.query.get('iamScopeType')).toBe('COMPANY');
      expect(request.query.get('iamScopeId')).toBe(company);
      expect(request.query.has('tenantId')).toBe(false);
      return { status: 200, body: { items: [invoice], total: 1, pageNumber: 1, pageSize: 20 } };
    });
    server.on(`GET ${BILLING_API}/invoices/history-invoice/checkout-summary`, () => ({
      status: 200,
      body: invoice,
    }));
    server.on(`GET ${BILLING_API}/invoices/history-invoice/payment-attempts`, (request) => {
      expect(request.query.get('iamScopeId')).toBe(company);
      return { status: 200, body: [] };
    });
    const { user } = session('/business/payments');
    await screen.findByRole('heading', { name: 'Lịch sử giao dịch' });
    await screen.findByText('INV-HISTORY');
    expect(screen.queryByText('Chọn gói và thanh toán')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Các hiệp hội của tôi' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết' }));
    await screen.findByRole('heading', { name: 'Các lần thanh toán' });
    expect(server.callsTo(`POST ${BILLING_API}/payment-intents`)).toHaveLength(0);
  });
  it('opens account options including support and supports Escape and navigation to the transaction list', async () => {
    server.on(`GET ${BILLING_API}/invoices`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    const { user } = session('/business/payments');
    await screen.findByRole('heading', { name: 'Lịch sử giao dịch' });
    const trigger = screen.getByRole('button', { name: 'Menu người dùng' });
    await user.click(trigger);
    const menu = screen.getByRole('navigation', { name: 'Tùy chọn người dùng' });
    expect(within(menu).getAllByRole('link')).toHaveLength(3);
    expect(within(menu).getByRole('link', { name: 'Hỗ trợ' })).toHaveAttribute(
      'href',
      '/business/support',
    );
    expect(
      within(screen.getByRole('navigation', { name: 'Điều hướng Doanh nghiệp' })).queryByRole(
        'link',
        { name: 'Hỗ trợ' },
      ),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Điều hướng Doanh nghiệp' })).queryByRole(
        'link',
        { name: 'Lịch sử giao dịch' },
      ),
    ).not.toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Tài khoản' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(within(menu).getByRole('link', { name: 'Lịch sử giao dịch' })).toHaveAttribute(
      'href',
      '/business/payments',
    );
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('navigation', { name: 'Tùy chọn người dùng' }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await user.click(
      within(screen.getByRole('navigation', { name: 'Tùy chọn người dùng' })).getByRole('link', {
        name: 'Lịch sử giao dịch',
      }),
    );
    expect(
      screen.queryByRole('navigation', { name: 'Tùy chọn người dùng' }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Điều hướng Doanh nghiệp' })).queryByRole(
        'link',
        { name: 'Thanh toán' },
      ),
    ).not.toBeInTheDocument();
  });
  it('paginates and resets pagination when filtering cancelled event orders', async () => {
    server.on(`GET ${BILLING_API}/invoices`, (request) => ({
      status: 200,
      body: {
        items: [
          {
            ...invoice,
            invoiceNumber: `INV-PAGE-${request.query.get('page')}`,
            status: request.query.get('status') || 'PAID',
            sourceType: request.query.get('sourceType') || 'MEMBERSHIP_FEE',
          },
        ],
        total: 21,
      },
    }));
    const { user } = session('/business/payments');
    await screen.findByText('INV-PAGE-1');
    await user.click(screen.getByRole('button', { name: 'Sau' }));
    await screen.findByText('INV-PAGE-2');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'VOID');
    await screen.findByText('INV-PAGE-1');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Loại giao dịch' }), 'EVENT_FEE');
    await waitFor(() =>
      expect(server.callsTo(`GET ${BILLING_API}/invoices`).at(-1)?.query.get('sourceType')).toBe(
        'EVENT_FEE',
      ),
    );
    const last = server.callsTo(`GET ${BILLING_API}/invoices`).at(-1);
    expect(last?.query.get('status')).toBe('VOID');
    expect(last?.query.get('page')).toBe('1');
    expect(last?.query.get('iamScopeId')).toBe(company);
  });
  it('shows a retryable error instead of pretending failed history is empty', async () => {
    let available = false;
    server.on(`GET ${BILLING_API}/invoices`, () =>
      available
        ? { status: 200, body: { items: [], total: 0 } }
        : { status: 503, body: { code: 'DATABASE_UNAVAILABLE' } },
    );
    const { user } = session('/business/payments');
    await screen.findByRole('button', { name: 'Thử lại' });
    expect(screen.queryByText('Chưa có đơn thanh toán phù hợp.')).not.toBeInTheDocument();
    available = true;
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    await screen.findByText('Chưa có đơn thanh toán phù hợp.');
  });
});
