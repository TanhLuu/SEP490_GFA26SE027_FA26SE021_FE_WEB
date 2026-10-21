import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { b2bOwnerApi } from '@/features/networking/api/b2bApi';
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
  industries: [{ industryId: id, industryName: 'Cơ khí' }],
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
    tenantIds: [tenant],
    ...overrides,
  };
}

let server: ReturnType<typeof installIamServer>;

function setupOwner() {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /b2b-networking/api/b2b/post-display-policy': () => ({
      status: 200,
      body: { defaultLifetimeDays: 30, version: 0 },
    }),
    [`GET ${b2bCompany('/connections')}`]: () => ({ status: 200, body: page([]) }),
    [`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`]: () =>
      problem(404, 'CONVERSATION_NOT_FOUND'),
    [`GET ${b2bCompany('/recommended-posts')}`]: () => ({ status: 200, body: page([]) }),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: {
        items: [
          {
            membershipId: id,
            tenantId: tenant,
            companyId: company,
            packageId: id,
            status: 'ACTIVE',
          },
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

  it.each(['BUY', 'SELL'])('keeps the %s draft after a failed save', async (direction) => {
    server.on(`POST ${b2bCompany('/needs')}`, () => problem(422, 'INVALID_NEED_VALIDITY_WINDOW'));
    const { user } = open('/business/networking/my-needs/new', owner);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Bài đăng của doanh nghiệp');
    await user.type(screen.getByLabelText(/^Mô tả/), 'Giải pháp ERP cho nhà máy');
    await user.click(
      screen.getByRole('radio', { name: direction === 'BUY' ? 'Muốn mua' : 'Muốn bán' }),
    );
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(1));
    expect(screen.getByLabelText(/^Tiêu đề/)).toHaveValue('Bài đăng của doanh nghiệp');
    expect(
      screen.getByRole('radio', { name: direction === 'BUY' ? 'Muốn mua' : 'Muốn bán' }),
    ).toBeChecked();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).toMatchObject({
      needType: direction,
    });
  });

  it('allows SA to save a versioned default and confirms it without changing existing posts', async () => {
    server.on('GET /iam/api/accounts/me/permissions', () => ({
      status: 200,
      body: {
        scopeType: 'PLATFORM',
        scopeId: null,
        roles: [{ code: 'SUPER_ADMIN', type: 'SYSTEM' }],
        permissions: [],
        mfaVerified: true,
      },
    }));
    server.on('GET /b2b-networking/api/admin/business-post-policy', () => ({
      status: 200,
      body: { defaultLifetimeDays: 30, version: 2 },
    }));
    server.on('PUT /b2b-networking/api/admin/business-post-policy', () => ({
      status: 200,
      body: { defaultLifetimeDays: 7, version: 3 },
    }));
    const storage = createMemoryStore();
    persistedSession(storage);
    const { user } = renderApp('/admin/b2b-post-settings', {
      storage,
      accessContext: {
        status: 'resolved',
        role: 'SUPER_ADMIN',
        scopeType: 'PLATFORM',
        scopeId: null,
      },
    });
    const days = await screen.findByLabelText('Số ngày hiển thị mặc định');
    await user.clear(days);
    await user.type(days, '7');
    await user.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
    expect(await screen.findByText('Đã lưu thời hạn mặc định.')).toBeInTheDocument();
    expect(server.callsTo('PUT /b2b-networking/api/admin/business-post-policy')[0]?.body).toEqual({
      defaultLifetimeDays: 7,
      expectedVersion: 2,
    });
  });

  it('requires a future custom end while keeping the default independent from delivery dates', async () => {
    server.on(`POST ${b2bCompany('/needs')}`, () => problem(409, 'NEED_VERSION_CONFLICT'));
    const { user } = open('/business/networking/my-needs/new', owner);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Mua bao bì');
    await user.type(screen.getByLabelText(/^Mô tả/), 'Cần hộp giấy');
    await screen.findByRole('option', { name: 'Theo mặc định (30 ngày)' });
    await user.selectOptions(screen.getByLabelText('Bài đăng kết thúc khi nào?'), 'CUSTOM');
    fireEvent.change(screen.getByLabelText('Ngày và giờ kết thúc hiển thị'), {
      target: { value: '2020-01-01T10:00' },
    });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(
      await screen.findByText('Chọn ngày và giờ kết thúc trong tương lai.'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(0);
    const end = new Date(Date.now() + 48 * 3600_000);
    const local = new Date(end.getTime() - end.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    fireEvent.change(screen.getByLabelText('Ngày và giờ kết thúc hiển thị'), {
      target: { value: local },
    });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(1));
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).toMatchObject({
      expiresAt: new Date(local).toISOString(),
    });
  });

  it('reposts closed content as a new draft without reusing the old deadline or updating its ID', async () => {
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({
      status: 200,
      body: {
        businessNeedId: id,
        companyId: company,
        title: 'Bài cũ',
        description: 'Nội dung cũ',
        needType: 'SELL',
        status: 'CLOSED',
        version: 7,
        expiresAt: future(-2),
        associationScopeTenantIds: [tenant],
      },
    }));
    server.on(`POST ${b2bCompany('/needs')}`, () => problem(409, 'NEED_VERSION_CONFLICT'));
    const { user } = open(`/business/networking/my-needs/new?copyFrom=${id}`, owner);
    await screen.findByDisplayValue('Bài cũ');
    expect(screen.getByLabelText('Bài đăng kết thúc khi nào?')).toHaveValue('DEFAULT');
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await waitFor(() => expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(1));
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).toMatchObject({
      title: 'Bài cũ',
      needType: 'SELL',
      expiresAt: null,
    });
    expect(server.callsTo(`PUT ${b2bCompany(`/needs/${id}`)}`)).toHaveLength(0);
  });

  it('starts with a short form and preserves hidden trade details and precise dates on edit', async () => {
    const initial = {
      businessNeedId: id,
      companyId: company,
      createdByAccountId: me,
      title: 'Mua lon nhôm',
      description: 'Giao tại Hà Nội',
      needType: 'BUY',
      status: 'DRAFT',
      version: 4,

      associationScopeTenantIds: [tenant],
      unitName: 'Lon',
      trade: {
        industryId: null,

        priceBasis: 'PER_UNIT',
        price: 2500,

        quantity: 1000,
        unitId: partner,
        location: 'Hà Nội',
        requiredFrom: '2026-10-21T03:01:12.123Z',
        requiredUntil: '2026-10-22T03:01:12.123Z',
      },
    };
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: initial }));
    server.on(`PUT ${b2bCompany(`/needs/${id}`)}`, () => problem(409, 'NEED_VERSION_CONFLICT'));
    const { user } = open(`/business/networking/my-needs/${id}/edit`, owner);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), ' mới');
    await user.click(screen.getByRole('button', { name: 'Thu gọn' }));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() =>
      expect(server.callsTo(`PUT ${b2bCompany(`/needs/${id}`)}`)).toHaveLength(1),
    );
    expect(server.callsTo(`PUT ${b2bCompany(`/needs/${id}`)}`)[0]?.body).toMatchObject({
      expectedVersion: 4,

      trade: {
        price: 2500,
        quantity: 1000,
        unitId: partner,
        requiredFrom: initial.trade.requiredFrom,
        requiredUntil: initial.trade.requiredUntil,
      },
    });
    await screen.findByRole('button', { name: 'Tải lại phiên bản mới' });
    expect(screen.getByLabelText(/^Tiêu đề/)).toHaveValue('Mua lon nhôm mới');
    expect(server.callsTo(`GET ${b2bCompany(`/needs/${id}`)}`)).toHaveLength(1);
  });
  it('does not ask to select the only active association or repeat product name on the initial form', async () => {
    open('/business/networking/my-needs/new', owner);
    await screen.findByLabelText(/^Tiêu đề/);
    expect(screen.queryByRole('button', { name: 'Các hiệp hội của tôi' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Muốn mua' })).toBeChecked();
    expect(
      screen.queryByRole('checkbox', { name: /Hiệp hội Doanh nghiệp A/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Tên sản phẩm/dịch vụ cụ thể')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm thông tin' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByText('Tìm đơn vị khác')).not.toBeInTheDocument();
  });

  it('shows a matched post to the suggested business and links to its connection flow', async () => {
    server.on(`GET ${b2bCompany('/recommended-posts')}`, () => ({
      status: 200,
      body: page([
        {
          businessNeedId: id,
          companyId: partner,
          companyName: 'Công ty Đối Tác',
          title: 'Cung cấp ERP nhà máy',
          description: 'Quản lý tồn kho',
          needType: 'SELL',
          recommendedAt: future(-1),
        },
      ]),
    }));
    server.on(`GET ${b2bCompany('/recommendations')}`, () => ({ status: 200, body: page([]) }));
    const { router } = open('/business/networking/recommendations', owner);
    expect(await screen.findByRole('link', { name: 'Cung cấp ERP nhà máy' })).toHaveAttribute(
      'href',
      `/business/networking/needs/${id}`,
    );
    expect(screen.getByText('Công ty Đối Tác · Muốn bán')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/business/networking/needs/for-you');
    const navigation = screen.getByRole('navigation', { name: 'Bài đăng B2B' });
    expect(within(navigation).getByRole('link', { name: 'Dành cho bạn' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('link', { name: 'Gợi ý đối tác' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bài đăng B2B' })).toHaveClass('text-primary');
    expect(server.callsTo(`POST ${b2bCompany('/connections')}`)).toHaveLength(0);
  });

  it('loads and removes saved business posts using the canonical post contract', async () => {
    let saved = [
      { savedPostId: id, businessNeedId: connectionId, savedAt: future(-1), title: 'Cung cấp ERP' },
    ];
    server.on(`GET ${b2bCompany('/saved-posts')}`, () => ({ status: 200, body: page(saved) }));
    server.on(`DELETE ${b2bCompany(`/saved-posts/${id}`)}`, () => {
      saved = [];
      return { status: 204 };
    });
    const { user } = open('/business/networking/saved', owner);
    expect(await screen.findByRole('link', { name: 'Cung cấp ERP' })).toHaveAttribute(
      'href',
      `/business/networking/needs/${connectionId}`,
    );
    await user.click(screen.getByRole('button', { name: 'Bỏ lưu' }));
    expect(await screen.findByText('Chưa lưu bài đăng nào')).toBeInTheDocument();
    expect(server.callsTo(`DELETE ${b2bCompany(`/saved-posts/${id}`)}`)).toHaveLength(1);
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
      }),
    );
  });

  it('does not offer accept/decline to the company that sent the request', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ requestedByCompanyId: company }), contexts: page([]) },
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Thông tin kết nối' }));
    expect(await screen.findByRole('button', { name: 'Chặn' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chấp nhận kết nối' })).not.toBeInTheDocument();
  });

  it('withdraws the outgoing invitation with optimistic concurrency', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ requestedByCompanyId: company }), contexts: page([]) },
    }));
    server.on(`POST ${b2bCompany(`/connections/${connectionId}/withdraw`)}`, () => ({
      status: 200,
      body: connection({ status: 'CANCELLED', requestedByCompanyId: company, version: 5 }),
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Rút lời mời' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Rút lời mời' }),
    );
    await waitFor(() =>
      expect(
        server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/withdraw`)}`)[0]?.body,
      ).toMatchObject({ expectedVersion: 4 }),
    );
    expect(screen.queryByRole('button', { name: 'Chấp nhận kết nối' })).not.toBeInTheDocument();
  });

  it.each([company, partner])(
    'offers unblock only to the blocking company (%s)',
    async (blocker) => {
      server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
        status: 200,
        body: {
          connection: connection({
            status: blocker === company ? 'BLOCKED' : 'UNAVAILABLE',
            blockedByCompanyId: blocker === company ? blocker : undefined,
            companyAName: 'Doanh nghiệp của bạn',
            companyBName: 'Đối tác ngoài hiệp hội đang chọn',
          }),
          contexts: page([]),
        },
      }));
      open(`/business/networking/connections/${connectionId}`, owner);
      await screen.findByRole('heading', { name: 'Đối tác ngoài hiệp hội đang chọn' });
      expect(screen.queryByRole('button', { name: 'Bỏ chặn' }) !== null).toBe(blocker === company);
      if (blocker !== company) {
        expect(screen.queryByText('Bạn đã chặn')).not.toBeInTheDocument();
        expect(
          screen.getByText('Hiện không thể gửi tin nhắn cho doanh nghiệp này.'),
        ).toBeInTheDocument();
      }
      expect(screen.queryByRole('button', { name: 'Gửi lại lời mời' })).not.toBeInTheDocument();
    },
  );

  it.each([true, false])(
    'keeps blocked chats in messages and offers unblock only to their blocker (%s)',
    async (mine) => {
      let restored = false;
      let invited = false;
      const current = () =>
        connection({
          status: invited ? 'PENDING' : restored ? 'CLOSED' : mine ? 'BLOCKED' : 'UNAVAILABLE',
          requestedByCompanyId: company,
          blockedByCompanyId: !restored && mine ? company : null,
          version: invited ? 7 : restored ? 6 : 5,
        });
      server.on(`GET ${b2bCompany('/connections')}`, (request) => ({
        status: 200,
        body: page(request.query.get('messaging') === 'true' ? [current()] : []),
      }));
      server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
        status: 200,
        body: { connection: current(), contexts: page([]) },
      }));
      server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () => ({
        status: 200,
        body: {
          conversationId,
          connectionId,
          companyAId: company,
          companyBId: partner,
          status: 'CLOSED',
          createdAt: future(-1),
        },
      }));
      server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
        status: 200,
        body: page([
          {
            messageId: 'old',
            conversationId,
            senderAccountId: me,
            senderCompanyId: company,
            messageType: 'TEXT',
            content: 'Nội dung cuộc trò chuyện cũ',
            sentAt: future(-1),
            attachments: [],
            ownReceipt: null,
            partnerReceipt: null,
          },
        ]),
      }));
      server.on(`POST ${b2bCompany(`/connections/${connectionId}/unblock`)}`, () => {
        restored = true;
        return { status: 200, body: current() };
      });
      server.on(`POST ${b2bCompany('/connections')}`, () => {
        invited = true;
        return { status: 200, body: current() };
      });
      server.on(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
        status: 201,
        body: {},
      }));
      const { user } = open('/business/networking/connections', owner);
      await user.click(await screen.findByRole('link', { name: 'Mở tin nhắn' }));
      expect(await screen.findByText('Nội dung cuộc trò chuyện cũ')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Gửi' })).not.toBeInTheDocument();
      expect(screen.queryByText('Lịch sử trạng thái')).not.toBeInTheDocument();
      if (mine) {
        await user.click(screen.getByRole('button', { name: 'Bỏ chặn' }));
        await waitFor(() =>
          expect(screen.queryByRole('button', { name: 'Bỏ chặn' })).not.toBeInTheDocument(),
        );
        expect(screen.queryByRole('button', { name: 'Gửi' })).not.toBeInTheDocument();
        expect(screen.getByText('Nội dung cuộc trò chuyện cũ')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Gửi lại lời mời' }));
        await user.click(
          within(await screen.findByRole('dialog')).getByRole('button', { name: 'Gửi lời mời' }),
        );
        await screen.findByRole('button', { name: 'Rút lời mời' });
        expect(
          screen.getByText('Đã gửi lời mời. Bạn có thể nhắn tiếp sau khi đối tác chấp nhận.'),
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Gửi' })).not.toBeInTheDocument();
        expect(server.callsTo(`POST ${b2bCompany('/connections')}`)[0]?.body).toMatchObject({
          targetCompanyId: partner,
          tenantId: tenant,
          sourceType: 'DIRECT',
        });

        expect(
          server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
        ).toHaveLength(0);
        expect(
          server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/unblock`)}`)[0]?.body,
        ).toEqual({ expectedVersion: 5 });
      } else {
        expect(screen.queryByRole('button', { name: 'Bỏ chặn' })).not.toBeInTheDocument();
        expect(screen.queryByText('Bạn đã chặn')).not.toBeInTheDocument();
        expect(
          screen.getByText('Hiện không thể gửi tin nhắn cho doanh nghiệp này.'),
        ).toBeInTheDocument();
      }
    },
  );

  it('accepts a new invitation inside chat before enabling message sending', async () => {
    let accepted = false;
    const current = () =>
      connection({
        status: accepted ? 'CONNECTED' : 'PENDING',
        requestedByCompanyId: partner,
        version: accepted ? 5 : 4,
      });
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: current(), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () => ({
      status: 200,
      body: {
        conversationId,
        connectionId,
        companyAId: company,
        companyBId: partner,
        status: accepted ? 'ACTIVE' : 'CLOSED',
        createdAt: future(-1),
      },
    }));
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    server.on(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`, () => {
      accepted = true;
      return { status: 200, body: current() };
    });
    const { user } = open(`/business/networking/connections/${connectionId}?tab=messages`, owner);
    await user.click(await screen.findByRole('button', { name: 'Chấp nhận kết nối' }));
    await screen.findByRole('button', { name: 'Gửi' });
    expect(
      server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`)[0]?.body,
    ).toEqual({ expectedVersion: 4 });
    expect(screen.queryByRole('button', { name: 'Chấp nhận kết nối' })).not.toBeInTheDocument();
  });

  it('opens the inbox by default and searches on the server', async () => {
    server.on(`GET ${b2bCompany('/connections')}`, (request) => ({
      status: 200,
      body: page(
        request.query.get('messaging') === 'true'
          ? [connection({ status: 'CONNECTED', companyBName: partnerProfile.displayName })]
          : [],
      ),
    }));
    const { user } = open('/business/networking/connections', owner);
    expect(await screen.findByRole('link', { name: 'Mở tin nhắn' })).toHaveAttribute(
      'href',
      `/business/networking/connections/${connectionId}?tab=messages`,
    );
    expect(screen.getByRole('tab', { name: 'Tin nhắn' })).toHaveAttribute('aria-selected', 'true');
    await user.type(screen.getByLabelText('Tìm đối tác'), 'Bao bì');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));
    await waitFor(() =>
      expect(
        server
          .callsTo(`GET ${b2bCompany('/connections')}`)
          .some(
            (r) =>
              r.query.get('keyword') === 'Bao bì' &&
              r.query.get('page') === '1' &&
              r.query.get('messaging') === 'true',
          ),
      ).toBe(true),
    );
  });

  it('accepts from the invitation list and moves the partner to contacts', async () => {
    let accepted = false;
    server.on(`GET ${b2bCompany('/connections')}`, (request) => ({
      status: 200,
      body: page(
        request.query.get('status') === 'CONNECTED'
          ? accepted
            ? [connection({ status: 'CONNECTED', companyBName: partnerProfile.displayName })]
            : []
          : request.query.get('direction') === 'INCOMING' && !accepted
            ? [
                connection({
                  companyBName: partnerProfile.displayName,
                  requestMessage: 'Mong được hợp tác.',
                }),
              ]
            : [],
      ),
    }));
    server.on(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`, () => {
      accepted = true;
      return { status: 200, body: connection({ status: 'CONNECTED', version: 5 }) };
    });
    const { user } = open('/business/networking/connections', owner);
    await user.click(await screen.findByRole('tab', { name: 'Lời mời · 1' }));
    expect(await screen.findByText('Mong được hợp tác.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Chấp nhận' }));
    await screen.findByText('Đã thêm đối tác vào danh bạ. Bạn có thể nhắn tin ngay.');
    await user.click(screen.getByRole('tab', { name: 'Danh bạ' }));
    expect(await screen.findByRole('link', { name: 'Nhắn tin' })).toBeInTheDocument();
    expect(
      server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/accept`)}`)[0]?.body,
    ).toEqual({ expectedVersion: 4 });
  });

  it('keeps saved contacts readable when the company has no association memberships', async () => {
    server.on(`GET /company-membership/api/companies/${company}/memberships`, () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 100, total: 0 },
    }));
    server.on(`GET ${b2bCompany('/connections')}`, (request) => ({
      status: 200,
      body: page(
        request.query.get('status') === 'CONNECTED'
          ? [connection({ status: 'CONNECTED', companyBName: 'Đối tác trước đây' })]
          : [],
      ),
    }));
    const { user } = open('/business/networking/connections', owner);
    await user.click(await screen.findByRole('tab', { name: 'Danh bạ' }));
    expect(await screen.findByText('Đối tác trước đây')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem thông tin' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Nhắn tin' })).not.toBeInTheDocument();
  });

  it('shows an unavailable profile without disclosing a block or offering another invitation', async () => {
    server.on(`GET ${b2bTenant(`/companies/${partner}`)}`, () => ({
      status: 200,
      body: {
        ...partnerProfile,
        connection: { connectionId, status: 'UNAVAILABLE', isIncoming: false },
      },
    }));
    open(`/business/networking/companies/${partner}`, owner);
    expect(
      await screen.findByText('Hiện không thể tiếp tục trao đổi với doanh nghiệp này.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi lời mời kết nối' })).not.toBeInTheDocument();
    expect(screen.queryByText('Bạn đã chặn')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bỏ chặn' })).not.toBeInTheDocument();
  });

  it('does not offer another invitation for an already connected company profile', async () => {
    server.on(`GET ${b2bTenant(`/companies/${partner}`)}`, () => ({
      status: 200,
      body: {
        ...partnerProfile,
        connection: {
          connectionId,
          status: 'CONNECTED',
          isIncoming: false,
          version: 4,
          blockedByCompanyId: null,
        },
      },
    }));
    open(`/business/networking/companies/${partner}`, owner);
    expect(await screen.findByRole('link', { name: 'Nhắn tin' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi lời mời kết nối' })).not.toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/connections')}`)).toHaveLength(0);
  });

  it('filters incoming invitations on the server before pagination', async () => {
    server.on(`GET ${b2bCompany('/connections')}`, () => ({ status: 200, body: page([]) }));
    const { user } = open('/business/networking/connections', owner);
    await user.click(await screen.findByRole('tab', { name: 'Lời mời' }));
    await waitFor(() =>
      expect(
        server
          .callsTo(`GET ${b2bCompany('/connections')}`)
          .some(
            (request) =>
              request.query.get('direction') === 'INCOMING' &&
              request.query.get('status') === 'PENDING' &&
              request.query.get('page') === '1',
          ),
      ).toBe(true),
    );
  });

  it('shows the private conversation to participants and marks only the partner messages read', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED', version: 5 }), contexts: page([]) },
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
    open(`/business/networking/connections/${connectionId}`, owner);
    expect(screen.queryByRole('tab', { name: 'Kết quả' })).not.toBeInTheDocument();
    await screen.findByRole('button', { name: 'Thông tin kết nối' });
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

  it('discovers a conversation the partner opens after this page was loaded', async () => {
    let openedByPartner = false;
    const intervals = vi.spyOn(window, 'setInterval');
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED' }), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () =>
      openedByPartner
        ? {
            status: 200,
            body: {
              conversationId,
              connectionId,
              companyAId: company,
              companyBId: partner,
              status: 'ACTIVE',
              createdAt: future(0),
            },
          }
        : { status: 404, body: problem(404, 'CONVERSATION_NOT_FOUND') },
    );
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    open(`/business/networking/connections/${connectionId}`, owner);
    expect(screen.queryByRole('tab', { name: 'Kết quả' })).not.toBeInTheDocument();
    await screen.findByRole('button', { name: 'Thông tin kết nối' });
    expect(await screen.findByRole('button', { name: 'Bắt đầu trao đổi' })).toBeInTheDocument();
    const polls = intervals.mock.calls
      .filter(([, interval]) => interval === 10_000)
      .map(([poll]) => poll);
    expect(polls.length).toBeGreaterThan(0);
    openedByPartner = true;
    act(() => polls.forEach((poll) => (poll as () => void)()));
    expect(await screen.findByText('Chưa có tin nhắn.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bắt đầu trao đổi' })).not.toBeInTheDocument();
    expect(
      server.callsTo(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(1);
  });

  it('sends on Enter, keeps Shift+Enter and composition, and retains a failed draft', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED' }), contexts: page([]) },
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
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    let fail = true;
    server.on(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () =>
      fail ? problem(503, 'SERVICE_UNAVAILABLE') : { status: 201, body: { messageId: id } },
    );
    const { user } = open(`/business/networking/connections/${connectionId}?tab=messages`, owner);
    const input = await screen.findByRole('textbox', { name: 'Tin nhắn' });
    expect(screen.queryByRole('tablist', { name: 'Kết nối' })).not.toBeInTheDocument();
    await user.click(input);
    await user.keyboard('{Enter}');
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(0);
    await user.type(input, 'Xin chào');
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', isComposing: true });
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(0);
    await user.keyboard('{Shift>}{Enter}{/Shift}Dòng thứ hai');
    expect(input).toHaveValue('Xin chào\nDòng thứ hai');
    await user.keyboard('{Enter}');
    await screen.findByRole('alert');
    expect(input).toHaveValue('Xin chào\nDòng thứ hai');
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(1);
    fail = false;
    await user.keyboard('{Enter}');
    await waitFor(() => expect(input).toHaveValue(''));
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(2);
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`)[1]?.body,
    ).toMatchObject({ content: 'Xin chào\nDòng thứ hai' });
  });

  it('does not send twice while pending or erase text typed during a send', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED' }), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () => ({
      status: 200,
      body: { conversationId, connectionId, status: 'ACTIVE' },
    }));
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page([]),
    }));
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.on(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`, async () => {
      await pending;
      return { status: 201, body: { messageId: id } };
    });
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    const input = await screen.findByRole('textbox', { name: 'Tin nhắn' });
    await user.type(input, 'Tin thứ nhất{Enter}{Enter}');
    await waitFor(() =>
      expect(
        server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
      ).toHaveLength(1),
    );
    await user.clear(input);
    await user.type(input, 'Bản nháp tiếp theo');
    await act(async () => {
      release();
      await pending;
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Gửi' })).toBeEnabled());
    expect(input).toHaveValue('Bản nháp tiếp theo');
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}`),
    ).toHaveLength(1);
  });

  it('switches the conversation from the inbox without carrying a draft to another partner', async () => {
    const second = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const secondChat = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    for (const [key, chat, name] of [
      [connectionId, conversationId, 'Đối tác A'],
      [second, secondChat, 'Đối tác B'],
    ]) {
      server.on(`GET ${b2bCompany(`/connections/${key}`)}`, () => ({
        status: 200,
        body: {
          connection: connection({ connectionId: key, status: 'CONNECTED', companyBName: name }),
          contexts: page([]),
        },
      }));
      server.on(`GET ${b2bCompany(`/connections/${key}/conversation`)}`, () => ({
        status: 200,
        body: { conversationId: chat, connectionId: key, status: 'ACTIVE' },
      }));
      server.on(`GET ${b2bCompany(`/conversations/${chat}/messages`)}`, () => ({
        status: 200,
        body: page([]),
      }));
    }
    server.on(`GET ${b2bCompany('/connections')}`, () => ({
      status: 200,
      body: page([
        connection({ connectionId: second, companyBName: 'Đối tác B', status: 'CONNECTED' }),
      ]),
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.type(await screen.findByRole('textbox', { name: 'Tin nhắn' }), 'Bản nháp cho A');
    await user.click(await screen.findByRole('link', { name: 'Mở tin nhắn' }));
    expect(await screen.findByRole('heading', { name: 'Đối tác B' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Tin nhắn' })).toHaveValue(''));
    expect(server.callsTo(`GET ${b2bCompany('/connections')}`)[0]?.query.get('messaging')).toBe(
      'true',
    );
  });

  function chatForAttachments(items: unknown[] = []) {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: { connection: connection({ status: 'CONNECTED' }), contexts: page([]) },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () => ({
      status: 200,
      body: { conversationId, connectionId, status: 'ACTIVE' },
    }));
    server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () => ({
      status: 200,
      body: page(items),
    }));
  }

  it('sends Word/PDF as multipart and preserves files/caption on failure', async () => {
    chatForAttachments();
    let fail = true;
    const path = `${b2bCompany(`/conversations/${conversationId}/messages`)}/files`;
    server.on(`POST ${path}`, () =>
      fail
        ? problem(503, 'MESSAGE_ATTACHMENT_STORAGE_UNAVAILABLE')
        : { status: 201, body: { messageId: id } },
    );
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    const picker = await screen.findByLabelText('Chọn Word hoặc PDF gửi');
    const file = new File(['%PDF-1.4\n%%EOF'], 'Báo giá.pdf', { type: 'application/pdf' });
    await user.upload(picker, file);
    expect(
      within(screen.getByRole('list', { name: 'Tệp chờ gửi' })).getByText('Báo giá.pdf'),
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Tin nhắn' }), 'Gửi anh báo giá{Enter}');
    expect(
      await screen.findByText('Chưa thể truy cập tệp. Vui lòng thử lại sau.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tin nhắn' })).toHaveValue('Gửi anh báo giá');
    expect(screen.getByText('Báo giá.pdf')).toBeInTheDocument();
    const init = vi
      .mocked(fetch)
      .mock.calls.find(
        ([url, request]) => String(url).includes(path) && request?.method === 'POST',
      )?.[1];
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get('content')).toBe('Gửi anh báo giá');
    expect(((init?.body as FormData).get('files') as File).name).toBe('Báo giá.pdf');
    expect(new Headers(init?.headers).has('Authorization')).toBe(true);
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Gửi' }));
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Tệp chờ gửi' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('textbox', { name: 'Tin nhắn' })).toHaveValue('');
    expect(server.callsTo(`POST ${path}`)).toHaveLength(2);
  });

  it('rejects unsupported, empty, too-large files and lets a draft file be removed', async () => {
    chatForAttachments();
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    const input = await screen.findByLabelText('Chọn Word hoặc PDF gửi');
    fireEvent.change(input, { target: { files: [new File(['x'], 'sheet.xlsx')] } });
    expect(
      await screen.findByText('Chỉ gửi ảnh PNG/JPEG/WebP, Word (.doc/.docx) hoặc PDF.'),
    ).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [new File([], 'empty.pdf')] } });
    expect(await screen.findByText('Không thể gửi tệp rỗng.')).toBeInTheDocument();
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.pdf')] },
    });
    expect(await screen.findByText('Mỗi tệp tối đa 10 MB.')).toBeInTheDocument();
    fireEvent.change(input, {
      target: {
        files: [
          new File(['word'], 'quote.docx', {
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          }),
        ],
      },
    });
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Bỏ tệp quote.docx' }));
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeDisabled();
    expect(
      server.callsTo(`POST ${b2bCompany(`/conversations/${conversationId}/messages`)}/files`),
    ).toHaveLength(0);
  });

  it('opens a private received image and revokes its local preview URL', async () => {
    const fileId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const OriginalURL = URL;
    const revoke = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends OriginalURL {
        static createObjectURL = vi.fn(() => 'blob:private-image');
        static revokeObjectURL = revoke;
      },
    );
    const getFile = vi
      .spyOn(b2bOwnerApi, 'attachment')
      .mockResolvedValue({ blob: new Blob(['image'], { type: 'image/png' }), fileName: 'anh.png' });
    chatForAttachments([
      {
        messageId: id,
        conversationId,
        senderCompanyId: company,
        senderAccountId: me,
        messageType: 'FILE',
        content: null,
        sentAt: future(-1),
        deletedAt: null,
        attachments: [
          {
            messageAttachmentId: fileId,
            fileName: 'anh.png',
            contentType: 'image/png',
            fileSizeBytes: 200,
            checksumSha256: 'abc',
          },
        ],
        ownReceipt: null,
      },
    ]);
    const { user, unmount } = open(`/business/networking/connections/${connectionId}`, owner);
    const photo = await screen.findByRole('img', { name: 'anh.png' });
    await waitFor(() => expect(photo).toHaveAttribute('src', 'blob:private-image'));
    expect(getFile).toHaveBeenCalledWith(company, fileId, expect.any(AbortSignal));
    await user.click(screen.getByRole('button', { name: 'Xem ảnh anh.png' }));
    expect(await screen.findByRole('dialog', { name: 'anh.png' })).toBeInTheDocument();
    unmount();
    expect(revoke).toHaveBeenCalledWith('blob:private-image');
    getFile.mockRestore();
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
          changedByAccountName: 'Trần Văn Bình',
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
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/participants`)}`, () => ({
      status: 200,
      body: [{ companyId: partner, accountId: partnerAccount, displayName: 'Trần Văn Bình' }],
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Đặt lịch hẹn' }));
    expect(await screen.findByLabelText(/Trần Văn Bình/)).toBeChecked();
    expect(screen.queryByText(/…88888888/)).not.toBeInTheDocument();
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
    expect(
      server.callsTo(`GET ${b2bCompany(`/connections/${connectionId}/participants`)}`),
    ).toHaveLength(1);
  });

  it('disables the meeting form when no eligible partner representative is available', async () => {
    server.on(`GET ${b2bCompany(`/connections/${connectionId}`)}`, () => ({
      status: 200,
      body: {
        connection: connection({ status: 'CONNECTED', requestedByCompanyId: company }),
        contexts: page([]),
      },
    }));
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/conversation`)}`, () =>
      problem(404, 'CONVERSATION_NOT_FOUND'),
    );
    server.on(`GET ${b2bCompany(`/connections/${connectionId}/participants`)}`, () => ({
      status: 200,
      body: [],
    }));
    const { user } = open(`/business/networking/connections/${connectionId}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Đặt lịch hẹn' }));
    expect(
      await screen.findByText('Chưa xác định được người đại diện của đối tác'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi đề xuất lịch hẹn' })).toBeDisabled();
  });

  it('requires association scopes for a scoped need and creates it as a draft', async () => {
    const secondTenant = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    server.on(`GET /company-membership/api/companies/${company}/memberships`, () => ({
      status: 200,
      body: {
        items: [tenant, secondTenant].map((tenantId) => ({
          membershipId: tenantId,
          tenantId,
          companyId: company,
          packageId: id,
          status: 'ACTIVE',
        })),
        page: 1,
        pageSize: 100,
        total: 2,
      },
    }));
    server.on('GET /platform-tenant/api/associations', () => ({
      status: 200,
      body: {
        items: [
          { tenantId: tenant, displayName: 'Hiệp hội Doanh nghiệp A', shortName: 'HHA' },
          { tenantId: secondTenant, displayName: 'Hiệp hội B', shortName: null },
        ],
        totalPages: 1,
      },
    }));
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
        needType: 'BUY',
        status: 'DRAFT',

        createdAt: future(0),
        updatedAt: future(0),
        version: 0,
        associationScopeTenantIds: [tenant],
      },
    }));
    const { user } = open('/business/networking/my-needs/new', owner);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Tìm nhà cung cấp thép');
    await user.type(screen.getByLabelText(/^Mô tả/), 'Cần thép tấm');
    await user.click(screen.getByRole('radio', { name: 'Muốn mua' }));
    for (const checkbox of screen.getAllByRole('checkbox')) {
      if ((checkbox as HTMLInputElement).checked) await user.click(checkbox);
    }
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText('Chọn ít nhất một hiệp hội.')).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)).toHaveLength(0);
    await user.click(screen.getByLabelText(/Hiệp hội Doanh nghiệp A/));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByRole('button', { name: 'Công bố' })).toBeInTheDocument();
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).toMatchObject({
      needType: 'BUY',
      associationScopeTenantIds: [tenant],
    });
    expect(server.callsTo(`POST ${b2bCompany('/needs')}`)[0]?.body).not.toHaveProperty(
      'visibility',
    );
  });

  it('opens the default card without entering a name and can reopen and rotate the QR', async () => {
    const card = {
      businessCardId: id,
      companyId: company,
      displayName: 'Nguyễn Văn An',
      positionTitle: null,
      status: 'ACTIVE',
      issuedAt: future(0),
      expiresAt: null,
    };
    let qrToken = 'protected-personal-card';
    server.on(`POST ${b2bCompany('/business-cards/personal')}`, () => ({
      status: 200,
      body: { card, companyDisplayName: 'Công ty của An', qrToken },
    }));
    server.on(`POST ${b2bCompany('/business-cards/personal/rotate')}`, () => {
      qrToken = 'new-protected-card';
      return { status: 200, body: { card, companyDisplayName: 'Công ty của An', qrToken } };
    });
    const { user, router } = open('/business/networking/cards', owner);
    expect(await screen.findByRole('img', { name: 'Mã QR danh thiếp' })).toBeInTheDocument();
    expect(screen.getByText('Công ty của An')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Lưu ảnh QR' })).toHaveAttribute(
      'download',
      'danh-thiep-qr.png',
    );
    expect(screen.queryByRole('button', { name: /Sao chép|Đã sao chép/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Tên hiển thị/)).not.toBeInTheDocument();
    await act(async () => {
      await router.navigate('/business');
    });
    await router.navigate('/business/networking/cards');
    expect(await screen.findByRole('img', { name: 'Mã QR danh thiếp' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đổi mã QR' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mã QR' }));
    await waitFor(() =>
      expect(server.callsTo(`POST ${b2bCompany('/business-cards/personal/rotate')}`)).toHaveLength(
        1,
      ),
    );
    expect(
      server.callsTo(`POST ${b2bCompany('/business-cards/personal')}`).length,
    ).toBeGreaterThanOrEqual(2);
    expect(server.requests.some((request) => request.path.includes('protected-card'))).toBe(false);
  });

  it('shows the personal card in account settings without an association membership', async () => {
    server.on(`GET /company-membership/api/companies/${company}/memberships`, () => ({
      status: 200,
      body: { items: [], total: 0, page: 1, pageSize: 100 },
    }));
    server.on(`POST ${b2bCompany('/business-cards/personal')}`, () => ({
      status: 200,
      body: {
        card: {
          businessCardId: id,
          companyId: company,
          displayName: 'Đại diện công ty',
          positionTitle: null,
          status: 'ACTIVE',
          issuedAt: future(0),
          expiresAt: null,
        },
        companyDisplayName: 'Công ty mới',
        qrToken: 'profile-card',
      },
    }));
    open('/account', owner);
    expect(await screen.findByRole('img', { name: 'Mã QR danh thiếp' })).toBeInTheDocument();
    expect(screen.getByText('Công ty mới')).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Tìm hiệp hội để tham gia' }),
    ).toBeInTheDocument();
  });

  it('keeps the selected association across sections and leaves another association detail on switch', async () => {
    const second = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    server.on(`GET /company-membership/api/companies/${company}/memberships`, () => ({
      status: 200,
      body: {
        items: [tenant, second].map((tenantId) => ({
          membershipId: tenantId,
          tenantId,
          companyId: company,
          status: 'ACTIVE',
        })),
        total: 2,
        page: 1,
        pageSize: 100,
      },
    }));
    server.on('GET /platform-tenant/api/associations', () => ({
      status: 200,
      body: {
        items: [
          { tenantId: tenant, displayName: 'Hiệp hội A', shortName: null },
          { tenantId: second, displayName: 'Hiệp hội B', shortName: null },
        ],
        totalPages: 1,
      },
    }));
    server.on(`GET /b2b-networking/api/tenants/${second}/b2b/companies`, () => ({
      status: 200,
      body: page([]),
    }));
    const { user, router, session } = open(`/business/networking/companies/${partner}`, owner);
    const toggle = await screen.findByRole('button', { name: 'Các hiệp hội của tôi' });
    const initialPath = router.state.location.pathname;
    await user.click(toggle);
    expect(router.state.location.pathname).toBe(initialPath);
    const choices = screen.getByRole('group', { name: 'Chuyển nhanh hiệp hội' });
    expect(
      within(choices).getByRole('button', { name: /Hiệp hội A/, pressed: true }),
    ).toBeInTheDocument();
    await user.click(within(choices).getByRole('button', { name: /Hiệp hội B/ }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/business/networking/companies'),
    );
    await waitFor(() =>
      expect(
        server.callsTo(`GET /b2b-networking/api/tenants/${second}/b2b/companies`).length,
      ).toBeGreaterThan(0),
    );
    await act(async () => {
      await router.navigate('/business');
    });
    await user.click(await screen.findByRole('button', { name: 'Các hiệp hội của tôi' }));
    expect(screen.getByRole('button', { name: /Hiệp hội B/, pressed: true })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Chuyển nhanh hiệp hội' })).not.toBeInTheDocument();
    expect(session.getSnapshot().accessContext).toMatchObject(owner);
    expect(
      server.requests.filter((r) => r.method === 'POST' && /membership|payment/.test(r.path)),
    ).toHaveLength(0);
  });

  it('opens a single-association chooser in place and closes outside without navigating', async () => {
    const { user, router } = open('/business', owner);
    const toggle = await screen.findByRole('button', { name: 'Các hiệp hội của tôi' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const choices = screen.getByRole('group', { name: 'Chuyển nhanh hiệp hội' });
    const current = within(choices).getByRole('button', { pressed: true });
    expect(current).toHaveFocus();
    await user.click(current);
    expect(router.state.location.pathname).toBe('/business');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    await user.click(screen.getByRole('navigation', { name: 'Điều hướng Doanh nghiệp' }));
    expect(screen.queryByRole('group', { name: 'Chuyển nhanh hiệp hội' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/business');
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

describe('Retired association B2B management', () => {
  it.each(['/association/trade/opportunities', '/association/trade/introductions'])(
    'does not expose the retired route %s even with former permissions',
    async (route) => {
      setupAdmin(['B2B_OPPORTUNITY_MANAGE', 'B2B_INTRODUCTION_MANAGE']);
      open(route, admin);
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(server.requests.filter((request) => request.path.includes('/b2b/'))).toHaveLength(0);
    },
  );
});

describe('AI partner recommendations', () => {
  beforeEach(() => clearCompanyNames());

  const items = (isNew = false) => [
    {
      ...partnerProfile,
      description: 'Nhà cung cấp linh kiện',
      rank: 1,
      lexicalScore: 0.9,
      firstRecommendedAt: future(-1),
      isNew,
    },
    {
      companyId: connectionId,
      displayName: 'Công ty Vận Tải',
      description: 'Kho bãi',
      industries: [],
      rank: 2,
      lexicalScore: 0.3,
      firstRecommendedAt: future(-1),
      isNew,
    },
  ];

  const stored = (subjectType: 'NEED', overrides: Record<string, unknown> = {}, isNew = false) => ({
    tenantId: tenant,
    subjectType,
    subjectId: id,
    rankingMethod: 'DETERMINISTIC_LEXICAL',
    explanationStatus: 'DEFERRED',
    status: 'READY',
    generatedAt: future(-1),
    refreshing: false,
    lastErrorCode: null,
    items: items(isNew),
    ...overrides,
  });

  const need = (status: string, visibility = 'ASSOCIATION_SCOPED') => ({
    businessNeedId: id,
    companyId: company,
    createdByAccountId: me,
    title: 'Tìm nhà cung cấp linh kiện',
    description: 'Linh kiện cơ khí chính xác',
    needType: 'BUY',
    visibility,
    status,

    createdAt: future(-1),
    updatedAt: future(-1),
    version: 2,
    associationScopeTenantIds: [tenant],
  });

  const recommendations = `/needs/${id}/recommendations`;

  it('shows the stored suggestions of an active need, marks new ones seen and refreshes on demand', async () => {
    setupOwner();
    let view = stored('NEED', {}, true);
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: view }));
    server.on(`POST ${b2bCompany(`${recommendations}/seen`)}`, () => ({ status: 204 }));
    server.on(`POST ${b2bCompany(recommendations)}`, () => ({
      status: 200,
      body: { ...view, items: view.items },
    }));
    const { user } = open(`/business/networking/my-needs/${id}`, owner);
    const list = await screen.findByRole('list', { name: 'Doanh nghiệp được gợi ý' });
    expect(within(list).getByRole('link', { name: 'Công ty Đối Tác' })).toHaveAttribute(
      'href',
      `/business/networking/companies/${partner}`,
    );
    expect(within(list).getByText('Thứ hạng: 1')).toBeInTheDocument();
    expect(within(list).getByText('Thứ hạng: 2')).toBeInTheDocument();
    expect(within(list).getAllByText('Mới')).toHaveLength(2);
    await waitFor(() =>
      expect(server.callsTo(`POST ${b2bCompany(`${recommendations}/seen`)}`)).toHaveLength(1),
    );
    expect(server.callsTo(`POST ${b2bCompany(`${recommendations}/seen`)}`)[0]?.body).toEqual({
      tenantId: tenant,
      companyIds: view.items.map((item) => item.companyId),
    });
    expect(server.callsTo(`POST ${b2bCompany(recommendations)}`)).toHaveLength(0);

    view = stored('NEED', { items: items().slice(0, 1) });
    await user.click(screen.getByRole('button', { name: 'Làm mới gợi ý' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Công ty Vận Tải' })).not.toBeInTheDocument(),
    );
    expect(server.callsTo(`POST ${b2bCompany(recommendations)}`)[0]?.body).toEqual({
      tenantId: tenant,
    });
  });

  it.each(['needs', 'my-needs'])(
    'shows owner management and AI together when opened through %s',
    async (entry) => {
      setupOwner();
      const resource = entry === 'needs' ? b2bTenant(`/needs/${id}`) : b2bCompany(`/needs/${id}`);
      server.on(`GET ${resource}`, () => ({ status: 200, body: need('ACTIVE') }));
      server.on(`GET ${b2bCompany(recommendations)}`, () => ({
        status: 200,
        body: stored('NEED'),
      }));
      open(`/business/networking/${entry}/${id}`, owner);
      expect(await screen.findByRole('heading', { name: 'Đối tác phù hợp' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Chỉnh sửa' })).toHaveAttribute(
        'href',
        `/business/networking/my-needs/${id}/edit`,
      );
      expect(screen.getByRole('button', { name: 'Tạm dừng' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Quản lý bài đăng này' })).not.toBeInTheDocument();
      expect(
        within(screen.getByRole('navigation', { name: 'Bài đăng B2B' })).getByRole('link', {
          name: 'Bài của tôi',
        }),
      ).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('link', { name: 'Xem đối tác phù hợp' })).toHaveAttribute(
        'href',
        '#partners',
      );
      expect(
        await screen.findByRole('list', { name: 'Doanh nghiệp được gợi ý' }),
      ).toBeInTheDocument();
      expect(server.callsTo(`POST ${b2bCompany(recommendations)}`)).toHaveLength(0);
      expect(server.callsTo(`GET ${resource}`)).toHaveLength(1);
    },
  );

  it('does not load private matching or management controls for another business post', async () => {
    setupOwner();
    server.on(`GET ${b2bTenant(`/needs/${id}`)}`, () => ({
      status: 200,
      body: { ...need('ACTIVE'), companyId: partner },
    }));
    open(`/business/networking/needs/${id}`, owner);
    expect(
      await screen.findByRole('heading', { name: 'Kết nối với doanh nghiệp đăng bài' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Đối tác phù hợp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Chỉnh sửa' })).not.toBeInTheDocument();
    expect(server.callsTo(`GET ${b2bCompany(recommendations)}`)).toHaveLength(0);
    expect(server.callsTo(`GET ${b2bCompany(`/needs/${id}`)}`)).toHaveLength(0);
  });

  it('updates lifecycle and matching availability in place on the discovery detail', async () => {
    setupOwner();
    server.on(`GET ${b2bTenant(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: stored('NEED') }));
    server.on(`POST ${b2bCompany(`/needs/${id}/pause`)}`, () => ({
      status: 200,
      body: { ...need('PAUSED'), version: 3 },
    }));
    const { user, router } = open(`/business/networking/needs/${id}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Tạm dừng' }));
    expect(await screen.findByRole('button', { name: 'Hiển thị lại' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Doanh nghiệp được gợi ý' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/business/networking/needs/${id}`);
    expect(server.callsTo(`POST ${b2bCompany(`/needs/${id}/pause`)}`)[0]?.body).toEqual({
      expectedVersion: 2,
    });
  });

  it('automatically shows raw matching scores and AI comments without an explain button', async () => {
    setupOwner();
    const view = stored('NEED', {
      items: [
        { ...items()[0], scoreKind: 'EMBEDDING_COSINE', lexicalScore: 0.9 },
        { ...items()[1], scoreKind: 'LEXICAL_FTS', lexicalScore: 2.35 },
      ],
    });
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: view }));
    const explain = `${recommendations}/${partner}/explanation`;
    server.on(`POST ${b2bCompany(explain)}`, () => ({
      status: 200,
      body: {
        explanationText:
          'Doanh nghiệp cung cấp linh kiện cơ khí phù hợp với nhu cầu tìm nhà cung cấp của bạn.',
        duplicate: false,
      },
    }));
    server.on(`POST ${b2bCompany(`${recommendations}/${connectionId}/explanation`)}`, () => ({
      status: 200,
      body: {
        explanationText:
          'Dịch vụ kho bãi hỗ trợ nhu cầu vận chuyển, cần trao đổi thêm về sản phẩm.',
        duplicate: false,
      },
    }));
    open(`/business/networking/my-needs/${id}`, owner);
    expect(await screen.findByText('Độ liên quan nội dung: 0,900 / 1')).toBeInTheDocument();
    expect(screen.getByText('Điểm liên quan từ khóa: 2,350')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Doanh nghiệp cung cấp linh kiện cơ khí phù hợp với nhu cầu tìm nhà cung cấp của bạn.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'AI giải thích mức phù hợp' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/90%/)).not.toBeInTheDocument();
    const request = server.callsTo(`POST ${b2bCompany(explain)}`);
    expect(request).toHaveLength(1);
    expect(request[0]?.authorization).toBeTruthy();
    expect(request[0]?.body).toMatchObject({
      tenantId: tenant,
      clientRequestId: expect.any(String),
    });
  });

  it('keeps the list available and limits automatic explanation requests to two at once', async () => {
    setupOwner();
    const third = '99999999-9999-4999-8999-999999999999';
    const view = stored('NEED', {
      items: [
        ...items(),
        { ...items()[1], companyId: third, rank: 3, displayName: 'Đối tác thứ ba' },
      ],
    });
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: view }));
    const complete: Array<() => void> = [];
    for (const companyId of [partner, connectionId, third]) {
      server.on(`POST ${b2bCompany(`${recommendations}/${companyId}/explanation`)}`, async () => {
        await new Promise<void>((resolve) => {
          complete.push(resolve);
        });
        return {
          status: 200,
          body: { explanationText: `Nhận xét cho ${companyId}`, duplicate: false },
        };
      });
    }
    open(`/business/networking/my-needs/${id}`, owner);
    expect(await screen.findByRole('link', { name: 'Đối tác thứ ba' })).toBeInTheDocument();
    await waitFor(() => expect(complete).toHaveLength(2));
    expect(
      server.callsTo(`POST ${b2bCompany(`${recommendations}/${third}/explanation`)}`),
    ).toHaveLength(0);
    await act(async () => {
      complete[0]?.();
    });
    await waitFor(() => expect(complete).toHaveLength(3));
    await act(async () => {
      complete[1]?.();
      complete[2]?.();
    });
    expect(await screen.findByText(`Nhận xét cho ${third}`)).toBeInTheDocument();
  });

  it('keeps a matching assessment on an empty AI answer and retries with the same request identity', async () => {
    setupOwner();
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({
      status: 200,
      body: stored('NEED', { items: [items()[0]] }),
    }));
    const endpoint = `POST ${b2bCompany(`${recommendations}/${partner}/explanation`)}`;
    let answer = '   ';
    server.on(endpoint, () => ({
      status: 200,
      body: { explanationText: answer, duplicate: false },
    }));
    const { user } = open(`/business/networking/my-needs/${id}`, owner);
    await screen.findByRole('button', { name: 'Thử lại nhận xét' });
    expect(
      screen.getByText(/Hồ sơ doanh nghiệp có nội dung liên quan đến từ khóa/),
    ).toBeInTheDocument();
    expect(server.callsTo(endpoint)).toHaveLength(1);
    answer = 'Có nội dung về linh kiện cơ khí phù hợp với bài đăng.';
    await user.click(screen.getByRole('button', { name: 'Thử lại nhận xét' }));
    expect(await screen.findByText(answer)).toBeInTheDocument();
    expect(server.callsTo(endpoint)).toHaveLength(2);
    expect(server.callsTo(endpoint)[1]?.body).toEqual(server.callsTo(endpoint)[0]?.body);
  });

  it('automatically comments in For You and reuses the same snapshot when opening its post', async () => {
    setupOwner();
    const view = stored('NEED', { items: [items()[0]] });
    server.on(`GET ${b2bCompany('/recommendations')}`, () => ({
      status: 200,
      body: page([
        {
          businessNeedId: id,
          title: need('ACTIVE').title,
          needType: 'BUY',
          newCount: 0,
          recommendations: view,
        },
      ]),
    }));
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: view }));
    const endpoint = `POST ${b2bCompany(`${recommendations}/${partner}/explanation`)}`;
    server.on(endpoint, () => ({
      status: 200,
      body: {
        explanationText: 'Linh kiện cơ khí là nội dung chính trong hồ sơ đối tác.',
        duplicate: false,
      },
    }));
    const { user } = open('/business/networking/needs/for-you', owner);
    expect(
      await screen.findByText('Linh kiện cơ khí là nội dung chính trong hồ sơ đối tác.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Điểm liên quan từ khóa: 0,900')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Xem đối tác phù hợp' }));
    expect(await screen.findByRole('heading', { name: 'Đối tác phù hợp' })).toBeInTheDocument();
    expect(
      await screen.findByText('Linh kiện cơ khí là nội dung chính trong hồ sơ đối tác.'),
    ).toBeInTheDocument();
    expect(server.callsTo(endpoint)).toHaveLength(1);
  });

  it('hides a suggested partner and can undo it', async () => {
    setupOwner();
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: stored('NEED') }));
    const dismissal = `${recommendations}/${connectionId}/dismissal`;
    server.on(`PUT ${b2bCompany(dismissal)}`, () => ({ status: 204 }));
    server.on(`DELETE ${b2bCompany(dismissal)}`, () => ({ status: 204 }));
    const { user } = open(`/business/networking/my-needs/${id}`, owner);
    await user.click(await screen.findByRole('button', { name: 'Ẩn Công ty Vận Tải' }));
    expect(
      await screen.findByText('Đã ẩn Công ty Vận Tải khỏi gợi ý của bài đăng này.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Công ty Vận Tải' })).not.toBeInTheDocument();
    expect(server.callsTo(`PUT ${b2bCompany(dismissal)}`)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(await screen.findByRole('link', { name: 'Công ty Vận Tải' })).toBeInTheDocument();
    expect(server.callsTo(`DELETE ${b2bCompany(dismissal)}`)).toHaveLength(1);
  });

  it('explains unavailable, pending and failed-refresh states', async () => {
    setupOwner();
    let current = need('DRAFT');
    let view: Record<string, unknown> = stored('NEED', {
      status: 'PENDING',
      generatedAt: null,
      refreshing: true,
      items: [],
    });
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: current }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({ status: 200, body: view }));
    const first = open(`/business/networking/my-needs/${id}`, owner);
    expect(await screen.findByText('Công bố bài đăng để nhận gợi ý đối tác.')).toBeInTheDocument();
    expect(server.callsTo(`GET ${b2bCompany(recommendations)}`)).toHaveLength(0);
    first.unmount();

    current = need('ACTIVE');
    const second = open(`/business/networking/my-needs/${id}`, owner);
    expect(
      await screen.findByText(/Hệ thống đang chuẩn bị gợi ý đối tác cho nội dung này/),
    ).toBeInTheDocument();
    second.unmount();

    view = stored('NEED', { refreshing: true, lastErrorCode: 'AI_MATCHING_UNAVAILABLE' });
    open(`/business/networking/my-needs/${id}`, owner);
    expect(
      await screen.findByText(
        'Không kết nối được dịch vụ AI. Vui lòng thử lại sau. Đang hiển thị gợi ý gần nhất còn hợp lệ.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Công ty Đối Tác' })).toBeInTheDocument();
  });

  it('does not mistake an incomplete matching index for an empty completed search', async () => {
    setupOwner();
    server.on(`GET ${b2bCompany(`/needs/${id}`)}`, () => ({ status: 200, body: need('ACTIVE') }));
    server.on(`GET ${b2bCompany(recommendations)}`, () => ({
      status: 200,
      body: stored('NEED', {
        refreshing: true,
        lastErrorCode: 'AI_MATCHING_INDEXING_IN_PROGRESS',
        items: [],
      }),
    }));
    open(`/business/networking/my-needs/${id}`, owner);
    expect(
      await screen.findByText(/Đang chuẩn bị dữ liệu bài đăng để ghép đối tác/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Chưa tìm thấy bài đăng mua\/bán đối ứng/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Đang hiển thị gợi ý gần nhất/)).not.toBeInTheDocument();
  });

  it('lists new suggestions per need from the recommendations workspace', async () => {
    setupOwner();
    server.on(`GET ${b2bCompany('/messages/unread-count')}`, () => ({
      status: 200,
      body: { count: 0 },
    }));
    server.on(`GET ${b2bCompany('/recommendations/new-count')}`, () => ({
      status: 200,
      body: { tenantId: tenant, newCount: 2, needCount: 1 },
    }));
    server.on(`GET ${b2bCompany('/recommendations')}`, () => ({
      status: 200,
      body: page([
        {
          businessNeedId: id,
          title: 'Tìm nhà cung cấp linh kiện',
          needType: 'BUY',
          newCount: 2,
          recommendations: stored('NEED', {}, true),
        },
      ]),
    }));
    open('/business/networking/recommendations', owner);
    const list = await screen.findByRole('list', { name: 'Gợi ý cho Tìm nhà cung cấp linh kiện' });
    expect(within(list).getByRole('link', { name: 'Công ty Đối Tác' })).toBeInTheDocument();
    expect(screen.getByText('2 đối tác mới')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem đối tác phù hợp' })).toHaveAttribute(
      'href',
      `/business/networking/my-needs/${id}#partners`,
    );
    expect(server.callsTo(`GET ${b2bCompany('/recommendations')}`)).toHaveLength(1);
  });
});
