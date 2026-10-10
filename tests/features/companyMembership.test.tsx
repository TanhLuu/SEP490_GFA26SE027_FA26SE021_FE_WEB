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
import {
  canSubmitApplication,
  ownerChangeTypes,
} from '@/features/membership/model/membershipContracts';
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
      version,
    },
    contacts: [],
    representatives: [],
    industries: [],
    productsServices: [],
    capabilities: [],
    markets: [],
    visibilityPolicies: [],
  };
}
function application(status = 'DRAFT', version = 4): Row {
  return {
    application: { applicationId: id, companyId: company, status, version },
    company: { displayName: 'Acme' },
    requirements: [],
    documents: [],
    informationRequests: [],
  };
}
let member: Row;
let view: Row;
let server: ReturnType<typeof installIamServer>;
beforeEach(() => {
  window.localStorage.clear();
  member = { membershipId: id, status: 'PENDING_FEE', billingInvoiceId: 'invoice', version: 8 };
  view = application();
  server = installIamServer({
    ...signedInHandlers(),
    [`GET ${memberPath}`]: () => ({ status: 200, body: member }),
    [`GET ${companyPath}`]: () => ({ status: 200, body: profile() }),
    [`GET ${appPath}`]: () => ({ status: 200, body: view }),
    [`GET ${BILLING_API}/invoices/invoice/transactions`]: () => ({
      status: 200,
      body: { items: [], total: 0, pageNumber: 1 },
    }),
    [`GET ${BILLING_API}/invoices/invoice/receipts`]: () => ({ status: 200, body: [] }),
    [`GET ${BILLING_API}/invoices/invoice/refunds`]: () => ({ status: 200, body: [] }),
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
    | { status: 'resolved'; role: 'SUPER_ADMIN'; scopeType: 'PLATFORM'; scopeId: null } = owner,
) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}
function payment(storage = createMemoryStore(), request: PaymentRequest = apiRequest) {
  return new PaymentExperience('account', company, id, request, storage);
}
describe('Membership payment authority and recovery', () => {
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
      expect(r.body).toEqual({ clientRequestId: saved.clientRequestId });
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
  it('refund success does not infer membership cancellation', async () => {
    server.on(`GET ${BILLING_API}/invoices/invoice/refunds`, () => ({
      status: 200,
      body: [{ status: 'SUCCEEDED' }],
    }));
    const p = payment();
    await p.reload();
    expect(p.getSnapshot().refunds[0]?.status).toBe('SUCCEEDED');
    expect(p.getSnapshot().member?.status).toBe('PENDING_FEE');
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
    server.on(`POST ${companyPath}/contacts`, (r) => {
      expect((r.body as Row).version).toBe(v);
      v++;
      return { status: 200, body: {} };
    });
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/contacts`, { version: 2 });
    expect((r.getSnapshot().data?.company as Row).version).toBe(3);
    await r.mutate(`${companyPath}/contacts`, { version: 3 });
    expect(v).toBe(4);
  });
  it('locks conflict until an explicit backend reload', async () => {
    server.on(`POST ${companyPath}/contacts`, () => ({
      status: 409,
      body: { code: 'CONCURRENCY_CONFLICT' },
    }));
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/contacts`, { version: 2 });
    await r.mutate(`${companyPath}/contacts`, { version: 2 });
    expect(server.callsTo(`POST ${companyPath}/contacts`)).toHaveLength(1);
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
  });
  it('does not replay a mutation after a session challenge', async () => {
    server.on(`POST ${companyPath}/contacts`, () => ({
      status: 401,
      body: { code: 'UNAUTHENTICATED' },
    }));
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    await r.mutate(`${companyPath}/contacts`, { version: 2 });
    expect(server.callsTo(`POST ${companyPath}/contacts`)).toHaveLength(1);
    expect(r.getSnapshot().writable).toBe(false);
  });
  it('single flights duplicate mutation clicks', async () => {
    let finish: (v: { status: number; body: Row }) => void = () => {};
    server.on(
      `POST ${companyPath}/contacts`,
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const r = new RemoteResource<Row>(companyPath, {});
    r.reload();
    await waitFor(() => expect(r.getSnapshot().writable).toBe(true));
    const first = r.mutate(`${companyPath}/contacts`, { version: 2 });
    const second = await r.mutate(`${companyPath}/contacts`, { version: 2 });
    expect(second.status).toBe('skipped');
    await waitFor(() => expect(server.callsTo(`POST ${companyPath}/contacts`)).toHaveLength(1));
    finish({ status: 200, body: {} });
    await first;
  });
});
describe('Snapshot and lifecycle rules', () => {
  it('uses historical requirement snapshot to block missing answers', () => {
    view.requirements = [
      { isRequiredSnapshot: true, requirementTypeSnapshot: 'INFORMATION', responseText: ' ' },
    ];
    expect(canSubmitApplication(view)).toBe(false);
  });
  it('requires evidence linked to the historical document requirement', () => {
    view.requirements = [
      {
        applicationRequirementId: 'r',
        isRequiredSnapshot: true,
        requirementTypeSnapshot: 'DOCUMENT',
      },
    ];
    view.documents = [{ applicationRequirementId: 'other' }];
    expect(canSubmitApplication(view)).toBe(false);
    view.documents = [{ applicationRequirementId: 'r' }];
    expect(canSubmitApplication(view)).toBe(true);
  });
  it('requires all information requests responded before resubmit', () => {
    view = application('NEED_MORE_INFO');
    view.informationRequests = [{ status: 'OPEN' }];
    expect(canSubmitApplication(view)).toBe(false);
    view.informationRequests = [{ status: 'RESPONDED' }];
    expect(canSubmitApplication(view)).toBe(true);
  });
  it('approved registration has no applicant mutation and paid tier change stays deferred', () => {
    expect(registrationActions('APPROVED', false)).toEqual([]);
    expect(registrationActions('UNDER_REVIEW', true)).toEqual([
      'request-more-info',
      'approve',
      'reject',
    ]);
    expect(ownerChangeTypes({ status: 'ACTIVE', billingInvoiceId: id })).not.toHaveProperty(
      'UPGRADE_TIER',
    );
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
    await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/business-registration/${id}`),
    );
    expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(1);
  });
  it('applicant submits draft with registration version', async () => {
    server.on(`GET ${regPath}`, () => ({
      status: 200,
      body: { registration: { status: 'DRAFT', version: 6 }, company: profile().company },
    }));
    server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
    server.on(`GET ${regPath}/documents`, () => ({ status: 200, body: [] }));
    server.on(`POST ${regPath}/submit`, () => ({ status: 200, body: {} }));
    const { user } = session(`/business-registration/${id}`, { status: 'unresolved' });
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
    expect(
      await screen.findByText(/doanh nghiệp đã được duyệt — quyền chủ doanh nghiệp đang chờ/i),
    ).toBeInTheDocument();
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
    await user.click(await screen.findByRole('button', { name: 'Bắt đầu xét duyệt' }));
    expect(server.callsTo(`POST ${path}/start-review`)[0]?.body).toEqual({
      version: 9,
      reason: null,
    });
  });
  it('owner profile form excludes immutable legal identity', async () => {
    const { user } = session('/business/company');
    await user.click(await screen.findByRole('button', { name: 'Sửa hồ sơ' }));
    expect(screen.queryByLabelText(/Tên pháp lý/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Mã số thuế/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Tên hiển thị/)).toBeInTheDocument();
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
  it('requirement activation passes row version', async () => {
    const path = `${assoc}/membership-requirements`;
    server.on(`GET ${path}`, () => ({
      status: 200,
      body: {
        items: [{ membershipRequirementId: id, name: 'License', status: 'INACTIVE', version: 7 }],
        total: 1,
      },
    }));
    server.on(`POST ${path}/${id}/activate`, () => ({ status: 200, body: {} }));
    const { user } = session('/association/membership-requirements', admin);
    await user.click(await screen.findByRole('button', { name: 'Kích hoạt License' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(server.callsTo(`POST ${path}/${id}/activate`)[0]?.body).toEqual({ version: 7 });
  });
  it('owner answers information request and resubmits updated snapshot', async () => {
    view = application('NEED_MORE_INFO');
    view.informationRequests = [
      { informationRequestId: id, status: 'OPEN', message: 'Evidence please' },
    ];
    server.on(`POST ${appPath}/information-requests/${id}/respond`, () => {
      view = {
        ...application('NEED_MORE_INFO', 5),
        informationRequests: [{ informationRequestId: id, status: 'RESPONDED' }],
      };
      return { status: 200, body: {} };
    });
    server.on(`POST ${appPath}/resubmit`, () => ({ status: 200, body: {} }));
    const { user } = session(`/business/membership-applications/${id}`);
    await user.type(await screen.findByLabelText(/Phản hồi/), 'Added evidence');
    await user.click(
      within(screen.getByLabelText(/Phản hồi/).closest('form') as HTMLFormElement).getByRole(
        'button',
        { name: 'Lưu thông tin' },
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Gửi lại hồ sơ' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'Gửi lại hồ sơ' }));
    expect(server.callsTo(`POST ${appPath}/resubmit`)[0]?.body).toEqual({ version: 5 });
  });
  it('AA paid approval preserves invoice provisioning failure as pending fee', async () => {
    view = application('SUBMITTED');
    server.on(`GET ${assoc}/membership-applications/${id}`, () => ({ status: 200, body: view }));
    server.on(`POST ${assoc}/membership-applications/${id}/approve`, () => ({
      status: 200,
      body: { membership: { status: 'PENDING_FEE' }, invoiceProvisioningStatus: 'FAILED' },
    }));
    const { user } = session(`/association/membership-applications/${id}`, admin);
    await user.type(await screen.findByLabelText(/Mã hạng duyệt/), tenant);
    await user.type(screen.getByLabelText(/Hạn thanh toán/), '2027-01-01T00:00:00Z');
    await user.click(screen.getByRole('button', { name: 'Duyệt hồ sơ' }));
    expect(await screen.findByText(/Tạo hóa đơn: FAILED/)).toBeInTheDocument();
    expect(screen.queryByText('ACTIVE')).not.toBeInTheDocument();
  });
  it('invitation acceptance navigates to draft application rather than active membership', async () => {
    const path = `/company-membership/api/companies/${company}/membership-invitations`;
    server.on(`GET ${path}`, () => ({
      status: 200,
      body: { items: [{ invitation: { invitationId: id }, effectiveStatus: 'PENDING' }], total: 1 },
    }));
    server.on(`POST ${path}/${id}/accept`, () => ({ status: 200, body: { application: view } }));
    const { user, router } = session('/business/membership-invitations');
    await user.click(
      await screen.findByRole('button', { name: 'Chấp nhận và hoàn thiện hồ sơ nháp' }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/business/membership-applications/${id}`),
    );
    expect(member.status).toBe('PENDING_FEE');
  });
  it('owner paid tier change is visibly deferred and contacts remain read only', async () => {
    member = { ...member, status: 'ACTIVE' };
    server.on(`GET ${memberPath}/contacts`, () => ({ status: 200, body: [] }));
    server.on(`GET ${memberPath}/change-requests`, () => ({
      status: 200,
      body: { items: [], total: 0 },
    }));
    const { user } = session(`/business/memberships/${id}`);
    await screen.findByText('ACTIVE');
    expect(screen.queryByRole('button', { name: 'Lưu thông tin' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yêu cầu thay đổi' }));
    expect(await screen.findByText(/Đổi hạng có phí chưa khả dụng/)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Nâng hạng' })).not.toBeInTheDocument();
  });
  it('owner payment receipt offers metadata and no fake download or activation', async () => {
    server.on(`GET ${BILLING_API}/invoices/invoice/receipts`, () => ({
      status: 200,
      body: [{ receiptId: id, receiptNumber: 'RC-test', objectKey: null }],
    }));
    session(`/business/payments/membership/${id}`);
    expect(await screen.findByText('RC-test')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /tải/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Quay về từ nhà cung cấp chưa xác nhận/)).toBeInTheDocument();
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
    expect(await screen.findByText('NEED_MORE_INFO')).toBeInTheDocument();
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
        tiers: [{ tierId: id, name: 'Hạng Vàng' }],
        benefits: [],
        requirements: [],
      },
    }));
    server.on(`POST ${companyPath}/membership-applications`, () => ({
      status: 201,
      body: { application: { applicationId: id } },
    }));
    const { user } = session('/business/membership-applications/new');
    expect(screen.queryByLabelText(/Mã hiệp hội/)).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /Hiệp hội Doanh nghiệp A/ }));
    await user.selectOptions(await screen.findByLabelText(/Hạng mong muốn/), id);
    await user.click(screen.getByRole('button', { name: 'Tạo hồ sơ' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${companyPath}/membership-applications`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${companyPath}/membership-applications`)[0]?.body).toMatchObject({
      tenantId: tenant,
      requestedTierId: id,
    });
  });
  it('association admin invites a company chosen from the ACTIVE company lookup', async () => {
    server.on(`GET ${assoc}/membership-invitations`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 20, total: 0 },
    }));
    server.on(`GET ${assoc}/company-lookup`, () => ({
      status: 200,
      body: {
        items: [{ companyId: company, displayName: 'Acme' }],
        page: 1,
        pageSize: 10,
        total: 1,
      },
    }));
    server.on(`POST ${assoc}/membership-invitations`, () => ({ status: 201, body: {} }));
    const { user } = session('/association/membership-invitations', admin);
    expect(screen.queryByLabelText(/Mã doanh nghiệp/)).not.toBeInTheDocument();
    await user.type(await screen.findByLabelText(/Tìm doanh nghiệp/), 'Ac');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    await user.click(await screen.findByRole('button', { name: /Acme/ }));
    await user.click(await screen.findByRole('button', { name: 'Gửi lời mời' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${assoc}/membership-invitations`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${assoc}/membership-invitations`)[0]?.body).toMatchObject({
      companyId: company,
    });
  });
});

describe('Business applicant corrections', () => {
  it('offers Company onboarding to a signed-in account without granting a business role', async () => {
    const { session: auth } = session('/account', { status: 'unresolved' });
    expect(
      await screen.findByRole('link', { name: 'Hoàn thiện hồ sơ doanh nghiệp' }),
    ).toHaveAttribute('href', '/business-registration');
    expect(auth.getSnapshot().accessContext.status).toBe('unresolved');
    expect(screen.getByRole('link', { name: 'Hiệp hội được cấp' })).toHaveAttribute(
      'href',
      '/association-registration',
    );
  });

  it.each(['REJECTED', 'NEED_MORE_INFO'])(
    'allows correction of %s and explains unchanged resubmission',
    async (status) => {
      const companyData = profile().company as Row;
      let registration = { status, version: 6, decisionReason: 'Bổ sung giấy tờ hợp lệ' };
      server.on(`GET ${regPath}`, () => ({
        status: 200,
        body: { registration, company: companyData },
      }));
      server.on(`GET ${regPath}/history`, () => ({ status: 200, body: [] }));
      server.on(`GET ${regPath}/documents`, () => ({ status: 200, body: [] }));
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
        return { status: 200, body: { registration, company: companyData } };
      });
      const { user } = session(`/business-registration/${id}`, { status: 'unresolved' });
      expect(await screen.findByText('Bổ sung giấy tờ hợp lệ')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
      expect(
        await screen.findByText(/Bạn cần sửa thông tin doanh nghiệp hoặc bổ sung tài liệu/),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Tải lại dữ liệu' }));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Sửa hồ sơ / bổ sung' })).toBeEnabled(),
      );
      await user.click(screen.getByRole('button', { name: 'Sửa hồ sơ / bổ sung' }));
      await user.clear(screen.getByLabelText(/Tên hiển thị/));
      await user.type(screen.getByLabelText(/Tên hiển thị/), 'Acme corrected');
      await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
      await waitFor(() => expect(server.callsTo(`PUT ${regPath}`)).toHaveLength(1));
      await waitFor(() => expect(screen.queryByLabelText(/Tên hiển thị/)).not.toBeInTheDocument());
      server.on(`POST ${regPath}/resubmit`, (request) => {
        expect(request.body).toEqual({ version: 7 });
        registration = { ...registration, status: 'SUBMITTED', version: 8 };
        return { status: 200, body: { registration, company: companyData } };
      });
      await user.click(screen.getByRole('button', { name: 'Gửi lại' }));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Gửi lại' })).not.toBeInTheDocument(),
      );
      expect(server.callsTo('POST /company-membership/api/business-registrations')).toHaveLength(0);
    },
  );
});
