import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { clearCompanyNames } from '@/features/networking/model/ownerScope';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { accountProfile, problem } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const company = '11111111-1111-4111-8111-111111111111';
const partner = '55555555-5555-4555-8555-555555555555';
const connectionId = '66666666-6666-4666-8666-666666666666';
const conversationId = '77777777-7777-4777-8777-777777777777';
const partnerAccount = '88888888-8888-4888-8888-888888888888';
const me = accountProfile().accountId;
const id = '33333333-3333-4333-8333-333333333333';

const b2bCompany = (path: string) => `/b2b-networking/api/companies/${company}/b2b${path}`;
const b2bTenant = (path: string) => `/b2b-networking/api/tenants/${tenant}/b2b${path}`;
const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 20, totalCount: items.length });
const future = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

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

const partnerProfile = {
  companyId: partner,
  displayName: 'Công ty Đối Tác',
  description: 'Nhà cung cấp linh kiện',
  logoObjectKey: null,
  industries: [{ industryId: id, industryName: 'Cơ khí', isPrimary: true }],
  capabilities: [],
};

function connection(overrides: Record<string, unknown> = {}) {
  return {
    connectionId,
    companyAId: company,
    companyBId: partner,
    requestedByCompanyId: partner,
    status: 'PENDING',
    requestedAt: future(-48),
    connectedAt: null,
    closedAt: null,
    version: 4,
    ...overrides,
  };
}

let server: ReturnType<typeof installIamServer>;

function setupOwner() {
  server = installIamServer({
    ...signedInHandlers(),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: {
        items: [
          { membershipId: id, tenantId: tenant, companyId: company, tierId: id, status: 'ACTIVE' },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
      },
    }),
    'GET /platform-tenant/api/associations': () => ({
      status: 200,
      body: {
        items: [{ tenantId: tenant, displayName: 'Hiệp hội Doanh nghiệp A', shortName: 'HHA' }],
        page: 1,
        pageSize: 100,
        totalCount: 1,
        totalPages: 1,
      },
    }),
    [`GET ${b2bTenant(`/companies/${partner}`)}`]: () => ({ status: 200, body: partnerProfile }),
  });
}

function tenantAuthority(permissions: string[]): EffectivePermissionsDto {
  return {
    scopeType: 'TENANT',
    scopeId: tenant,
    roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
    permissions,
    mfaVerified: true,
  };
}

function setupAdmin(permissions: string[]) {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: tenantAuthority(permissions),
    }),
  });
}

function open(path: string, context: typeof owner | typeof admin) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

const privateCalls = () =>
  server.requests.filter((request) => /\/conversations?\b|\/messages\b/.test(request.path));

describe('Business Owner B2B', () => {
  beforeEach(() => {
    clearCompanyNames();
    setupOwner();
  });

  it('requests a DIRECT connection in the association chosen from the Company memberships', async () => {
    server.on(`GET ${b2bTenant('/companies')}`, () => ({
      status: 200,
      body: page([partnerProfile]),
    }));
    server.on(`POST ${b2bCompany('/connections')}`, () => ({
      status: 201,
      body: connection({ requestedByCompanyId: company }),
    }));
    const { user } = open('/business/networking/companies', owner);
    await user.click(await screen.findByRole('link', { name: 'Xem hồ sơ' }));
    await screen.findByRole('heading', { name: 'Công ty Đối Tác' });
    await user.type(screen.getByLabelText(/Lời nhắn/), 'Xin chào');
    await user.click(screen.getByRole('button', { name: 'Gửi lời mời kết nối' }));
    expect(await screen.findByText('Đã gửi lời mời kết nối.')).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/connections')}`)[0]?.body).toEqual({
      targetCompanyId: partner,
      tenantId: tenant,
      sourceType: 'DIRECT',
      sourceRefId: null,
      reason: 'Xin chào',
    });
  });

  it('lets only the recipient accept a pending connection, sending the current version', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection(), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/history`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    server.on(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`, () => ({
      status: 200,
      body: connection({ status: 'CONNECTED', version: 5, connectedAt: future(0) }),
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    expect(await screen.findByRole('heading', { name: 'Công ty Đối Tác' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kết thúc kết nối' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Chấp nhận kết nối' }));
    await waitFor(() =>
      expect(
        server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`)[0]?.body,
      ).toEqual({
        expectedVersion: 4,
        reason: null,
      }),
    );
  });

  it('does not offer accept/decline to the company that sent the request', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ requestedByCompanyId: company }), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/history`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    open(`/business/networking/connections/${connectionId}`, owner);
    expect(await screen.findByRole('button', { name: 'Chặn' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chấp nhận kết nối' })).not.toBeInTheDocument();
  });

  it('shows the private conversation to participants and marks only the partner messages read', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED', version: 5 }), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/history`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () => ({
      status: 200,
      body: {
        conversationId,
        connectionId,
        companyAId: company,
        companyBId: partner,
        status: 'ACTIVE',
        createdAt: future(-1),
      },
    }));
    const message = (messageId: string, senderCompanyId: string, content: string) => ({
      messageId,
      conversationId,
      senderAccountId: senderCompanyId === company ? me : partnerAccount,
      senderCompanyId,
      messageType: 'TEXT',
      content,
      replyToMessageId: null,
      sentAt: future(-1),
      editedAt: null,
      deletedAt: null,
      attachments: [],
      ownReceipt: null,
      partnerReceipt: { deliveredAt: future(-1), readAt: future(-1) },
    });
    const theirs = '99999999-9999-4999-8999-999999999991';
    const mine = '99999999-9999-4999-8999-999999999992';
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page([
        message(mine, company, 'Chào anh'),
        message(theirs, partner, 'Báo giá đính kèm'),
      ]),
    }));
    server.on(
      `POST ${b2bCompany(`/conversations/${conversationId}/messages/${theirs}/read`)}`,
      () => ({
        status: 200,
        body: { deliveredAt: future(0), readAt: future(0) },
      }),
    );
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('tab', { name: 'Trao đổi riêng' }));
    expect(await screen.findByText('Báo giá đính kèm')).toBeInTheDocument();
    expect(screen.getByText('Chào anh')).toBeInTheDocument();
    expect(screen.getByText(/Đối tác đã đọc/)).toBeInTheDocument();
    await waitFor(() =>
      expect(
        server.callsTo(
          `POST ${b2bCompany(`/conversations/${conversationId}/messages/${theirs}/read`)}`,
        ),
      ).toHaveLength(1),
    );
    expect(
      server.callsTo(
        `POST ${b2bCompany(`/conversations/${conversationId}/messages/${mine}/read`)}`,
      ),
    ).toHaveLength(0);
    // Every private-message call stays under the participant Company path.
    expect(privateCalls().every((request) => request.path.startsWith(b2bCompany('')))).toBe(true);
  });

  it('proposes a meeting only with partner representatives the Backend disclosed', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: {
        connection: connection({ status: 'CONNECTED', requestedByCompanyId: company }),
        contexts: page([]),
      },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/history`)}`, () => ({
      status: 200,
      body: page([
        {
          connectionHistoryId: id,
          connectionId,
          fromStatus: 'PENDING',
          toStatus: 'CONNECTED',
          changedByAccountId: partnerAccount,
          reason: null,
          occurredAt: future(-2),
        },
      ]),
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () =>
      problem(404, 'CONVERSATION_NOT_FOUND'),
    );
    server.on(`POST ${b2bCompany(`/connections/${connectionId}/meetings`)}`, () => ({
      status: 201,
      body: { meetingId: id },
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('tab', { name: 'Lịch hẹn' }));
    expect(await screen.findByLabelText(/Đại diện …88888888/)).toBeChecked();
    await user.type(screen.getByLabelText(/^Tiêu đề/), 'Gặp trao đổi báo giá');
    await user.type(screen.getByLabelText('Đường dẫn họp'), 'https://meet.example.com/abc');
    const toLocal = (iso: string) => {
      const d = new Date(iso);
      const p = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    };
    await user.type(screen.getByLabelText('Bắt đầu'), toLocal(future(48)));
    await user.type(screen.getByLabelText('Kết thúc'), toLocal(future(49)));
    await user.click(screen.getByRole('button', { name: 'Gửi đề xuất lịch hẹn' }));
    await waitFor(() =>
      expect(
        server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/meetings`)}`),
      ).toHaveLength(1),
    );
    const body = server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/meetings`)}`)[0]
      ?.body as Record<string, unknown>;
    expect(body.invitedParticipants).toEqual([{ companyId: partner, accountId: partnerAccount }]);
    expect(body.meetingType).toBe('ONLINE');
    expect(body.locationText).toBeNull();
  });

  it('marks the meeting form as a contract gap when no partner representative is known', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: {
        connection: connection({ status: 'CONNECTED', requestedByCompanyId: company }),
        contexts: page([]),
      },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/history`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () =>
      problem(404, 'CONVERSATION_NOT_FOUND'),
    );
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('tab', { name: 'Lịch hẹn' }));
    expect(
      await screen.findByText('Chưa xác định được người đại diện của đối tác'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi đề xuất lịch hẹn' })).toBeDisabled();
  });

  it('requires association scopes for a scoped need and creates it as a draft', async () => {
    server.on(`POST ${b2bCompany('/needs')}`, (request) => ({
      status: 201,
      body: { ...(request.body as object), businessNeedId: id, status: 'DRAFT', version: 0 },
    }));
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({
      status: 200,
      body: {
        businessNeedId: id,
        companyId: company,
        createdByAccountId: me,
        title: 'Tìm nhà cung cấp thép',
        description: 'Cần thép tấm',
        needType: 'FIND_SUPPLIER',
        visibility: 'ASSOCIATION_SCOPED',
        status: 'DRAFT',
        validFrom: null,
        validUntil: null,
        createdAt: future(0),
        updatedAt: future(0),
        version: 0,
        associationScopeTenantIds: [tenant],
      },
    }));
    const { user } = open('/business/networking/my-needs/new', owner);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Tìm nhà cung cấp thép');
    await user.type(screen.getByLabelText(/^Mô tả/), 'Cần thép tấm');
    await user.selectOptions(screen.getByLabelText('Loại nhu cầu'), 'FIND_SUPPLIER');
    await user.click(screen.getByLabelText(/Hiệp hội Doanh nghiệp A/));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText('Chọn ít nhất một hiệp hội.')).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(0);
    await user.click(screen.getByLabelText(/Hiệp hội Doanh nghiệp A/));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByRole('button', { name: 'Công bố' })).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).toMatchObject({
      needType: 'FIND_SUPPLIER',
      visibility: 'ASSOCIATION_SCOPED',
      associationScopeTenantIds: [tenant],
    });
  });

  it('shows the business-card QR once at issuance and never requests it again', async () => {
    const card = {
      businessCardId: id,
      companyId: company,
      displayName: 'Nguyễn Văn An',
      positionTitle: 'Giám đốc',
      status: 'ACTIVE',
      issuedAt: future(0),
      expiresAt: null,
    };
    let listed: unknown[] = [];
    server.on(`GET ${b2bCompany('/business-cards')}`, () => ({ status: 200, body: page(listed) }));
    server.on(`POST ${b2bCompany('/business-cards')}`, () => {
      listed = [card];
      return { status: 201, body: { card, qrToken: 'card-token-secret' } };
    });
    const { user } = open('/business/networking/cards', owner);
    await user.type(await screen.findByLabelText(/^Tên hiển thị/), 'Nguyễn Văn An');
    await user.click(screen.getByRole('button', { name: 'Phát hành danh thiếp' }));
    expect(await screen.findByText(/Mã QR chỉ hiển thị một lần/)).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Mã QR danh thiếp' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đã lưu, đóng' }));
    expect(screen.queryByText(/Mã QR chỉ hiển thị một lần/)).not.toBeInTheDocument();
    expect(await screen.findByText('Đang hiệu lực')).toBeInTheDocument();
    expect(server.requests.some((request) => request.path.includes('card-token-secret'))).toBe(
      false,
    );
  });

  it('explains a Backend membership rejection instead of failing silently', async () => {
    server.on(`GET ${b2bTenant('/needs')}`, () =>
      problem(403, 'ELIGIBLE_TENANT_MEMBERSHIP_REQUIRED'),
    );
    open('/business/networking/needs', owner);
    expect(
      await screen.findByText(/Doanh nghiệp cần là hội viên đang hoạt động của hiệp hội này/),
    ).toBeInTheDocument();
  });
});

describe('Association B2B management', () => {
  beforeEach(() => clearCompanyNames());

  it('gates opportunity management on the live B2B_OPPORTUNITY_MANAGE permission', async () => {
    setupAdmin(['COMMUNITY_CONTENT_READ']);
    open('/association/trade/opportunities', admin);
    expect(await screen.findByText('Bạn chưa được cấp quyền cho mục này.')).toBeInTheDocument();
    expect(server.requests.some((request) => request.path.startsWith('/b2b-networking'))).toBe(
      false,
    );
  });

  it('creates an opportunity with criteria and opens it with confirmation', async () => {
    setupAdmin(['B2B_OPPORTUNITY_MANAGE']);
    const view = (status: string) => ({
      tradeOpportunityId: id,
      tenantId: tenant,
      createdByAccountId: me,
      title: 'Người mua Nhật Bản',
      description: 'Tìm nhà cung cấp gỗ',
      sourceType: 'EXTERNAL_BUYER',
      externalPartyName: null,
      visibility: 'MEMBERS_ONLY',
      status,
      validUntil: null,
      createdAt: future(0),
      updatedAt: future(0),
      requirements: [
        {
          requirementId: id,
          requirementType: 'CERTIFICATION',
          requirementText: 'FSC',
          isMandatory: true,
        },
      ],
    });
    server.on(`POST ${b2bTenant('/opportunities')}`, () => ({ status: 201, body: view('DRAFT') }));
    server.on(`GET ${b2bTenant(`/opportunities/management/${id}`)}`, () => ({
      status: 200,
      body: view('DRAFT'),
    }));
    server.on(`POST ${b2bTenant(`/opportunities/${id}/open`)}`, () => ({
      status: 200,
      body: view('OPEN'),
    }));
    const { user } = open('/association/trade/opportunities/new', admin);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Người mua Nhật Bản');
    await user.type(screen.getByLabelText(/^Mô tả/), 'Tìm nhà cung cấp gỗ');
    await user.click(screen.getByRole('button', { name: 'Thêm tiêu chí' }));
    await user.selectOptions(screen.getByLabelText('Loại tiêu chí'), 'CERTIFICATION');
    await user.type(screen.getByLabelText('Nội dung'), 'FSC');
    await user.click(screen.getByLabelText('Bắt buộc'));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await user.click(await screen.findByRole('button', { name: 'Mở cơ hội' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Mở cơ hội' }),
    );
    expect(await screen.findByText('Đang mở')).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bTenant('/opportunities')}`)[0]?.body).toMatchObject({
      sourceType: 'EXTERNAL_BUYER',
      visibility: 'MEMBERS_ONLY',
      requirements: [
        { requirementType: 'CERTIFICATION', requirementText: 'FSC', isMandatory: true },
      ],
    });
    // Association screens never touch company-to-company private messaging.
    expect(privateCalls()).toHaveLength(0);
  });

  it('invites a company found through the existing Company & Membership lookup', async () => {
    setupAdmin(['B2B_OPPORTUNITY_MANAGE']);
    server.on(`GET ${b2bTenant(`/opportunities/management/${id}`)}`, () => ({
      status: 200,
      body: {
        tradeOpportunityId: id,
        tenantId: tenant,
        createdByAccountId: me,
        title: 'Hội chợ Đà Nẵng',
        description: 'Gian hàng chung',
        sourceType: 'TRADE_FAIR',
        externalPartyName: null,
        visibility: 'INVITED_ONLY',
        status: 'OPEN',
        validUntil: null,
        createdAt: future(0),
        updatedAt: future(0),
        requirements: [],
      },
    }));
    server.on(`GET /company-membership/api/association/tenants/${tenant}/company-lookup`, () => ({
      status: 200,
      body: {
        items: [{ companyId: partner, displayName: 'Công ty Đối Tác' }],
        page: 1,
        pageSize: 20,
        total: 1,
      },
    }));
    let sent: unknown[] = [];
    server.on(`GET ${b2bTenant('/opportunities/invitations')}`, () => ({
      status: 200,
      body: page(sent),
    }));
    server.on(`POST ${b2bTenant(`/opportunities/${id}/invitations`)}`, () => {
      const invitation = {
        opportunityInvitationId: connectionId,
        tradeOpportunityId: id,
        companyId: partner,
        invitedByAccountId: me,
        status: 'PENDING',
        invitedAt: future(0),
        respondedAt: null,
      };
      sent = [invitation];
      return { status: 201, body: invitation };
    });
    const { user } = open(`/association/trade/opportunities/${id}`, admin);
    const search = await screen.findByRole('textbox', { name: /doanh nghiệp/i });
    await user.type(search, 'Đối');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    await user.click(await screen.findByRole('button', { name: /Công ty Đối Tác/ }));
    expect(await screen.findByText('Chờ phản hồi')).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${b2bTenant(`/opportunities/${id}/invitations`)}`)[0]?.body,
    ).toEqual({
      companyId: partner,
    });
  });
});

describe('Persisted Association sent records', () => {
  it('retrieves prior introductions again after remount without a create command', async () => {
    setupAdmin(['B2B_INTRODUCTION_MANAGE']);
    server.on(`GET ${b2bTenant('/introductions')}`, () => ({
      status: 200,
      body: page([
        {
          introductionId: id,
          introducerType: 'ASSOCIATION',
          introducerId: tenant,
          fromCompanyId: company,
          toCompanyId: partner,
          businessNeedId: null,
          tradeOpportunityId: null,
          message: 'Persisted introduction note',
          status: 'SENT',
          createdAt: future(-1),
        },
      ]),
    }));
    const first = open('/association/trade/introductions', admin);
    expect(await screen.findByText('Persisted introduction note')).toBeInTheDocument();
    first.unmount();
    open('/association/trade/introductions', admin);
    expect(await screen.findByText('Persisted introduction note')).toBeInTheDocument();
    expect(server.callsTo(`GET ${b2bTenant('/introductions')}`)).toHaveLength(2);
    expect(server.callsTo(`POST ${b2bTenant('/introductions')}`)).toHaveLength(0);
  });
});
