import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { clearCompanyNames } from '@/features/networking/model/ownerScope';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { accountProfile, problem } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,cXI=') },
}));

const tenant = '22222222-2222-4222-8222-222222222222';
const company = '11111111-1111-4111-8111-111111111111';
const partner = '55555555-5555-4555-8555-555555555555';
const connectionId = '66666666-6666-4666-8666-666666666666';
const conversationId = '77777777-7777-4777-8777-777777777777';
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

function open(path: string, context: typeof owner) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

describe('Business Owner B2B', () => {
  beforeEach(() => {
    clearCompanyNames();
    setupOwner();
  });

  it('opens the personal card only from its button without manual-code or rotation controls', async () => {
    const route = `GET ${b2bCompany('/business-cards/personal')}`;
    server.on(route, () => ({
      status: 200,
      body: {
        details: {
          companyId: company,
          representativeName: 'Đại diện của tôi',
          companyDisplayName: 'Doanh nghiệp của tôi',
          legalName: 'Công ty pháp lý',
          taxId: '1234567890',
          email: 'contact@example.test',
          phone: '0901234567',
          address: 'Địa chỉ doanh nghiệp',
          foundedDate: '2020-01-02',
          description: 'Giới thiệu doanh nghiệp',
          verified: true,
          industries: [{ industryId: id, name: 'Cơ khí' }],
        },
        qrData: `bizconnect:company:v1:${company}`,
      },
    }));
    const { user } = open('/business/networking/cards', owner);
    const button = await screen.findByRole('button', { name: 'Danh thiếp của tôi' });
    expect(server.callsTo(route)).toHaveLength(0);
    expect(screen.queryByLabelText('Mã danh thiếp')).not.toBeInTheDocument();
    await user.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Danh thiếp của tôi' });
    expect(await within(dialog).findByText('Đại diện của tôi')).toBeInTheDocument();
    expect(within(dialog).getByText('Doanh nghiệp của tôi')).toBeInTheDocument();
    expect(within(dialog).getByText('contact@example.test')).toBeInTheDocument();
    expect(within(dialog).getByText('0901234567')).toBeInTheDocument();
    expect(within(dialog).getByText('Cơ khí')).toBeInTheDocument();
    expect(
      await within(dialog).findByRole('img', { name: 'Mã QR danh thiếp' }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Đổi mã QR' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText('bc1.synthetic-share')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    await user.click(button);
    await within(await screen.findByRole('dialog')).findByText('Đại diện của tôi');
    expect(server.callsTo(route)).toHaveLength(2);
  });

  it('can close a failed personal-card detail and open it again to retry', async () => {
    const route = `GET ${b2bCompany('/business-cards/personal')}`;
    server.on(route, () => problem(503, 'BUSINESS_CARD_PROFILE_UNAVAILABLE'));
    const { user } = open('/business/networking/cards', owner);
    await user.click(await screen.findByRole('button', { name: 'Danh thiếp của tôi' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('alert');
    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    server.on(route, () => ({
      status: 200,
      body: {
        details: {
          companyId: company,
          representativeName: 'Đại diện đã tải lại',
          companyDisplayName: 'Doanh nghiệp',
          industries: [],
          verified: false,
        },
        qrData: `bizconnect:company:v1:${company}`,
      },
    }));
    await user.click(screen.getByRole('button', { name: 'Danh thiếp của tôi' }));
    expect(
      await within(await screen.findByRole('dialog')).findByText('Đại diện đã tải lại'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Đổi mã QR/)).not.toBeInTheDocument();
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
    // The first route imports its page lazily; allow cold transforms on a busy test worker.
    await user.click(await screen.findByRole('link', { name: 'Xem hồ sơ' }, { timeout: 5000 }));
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

  it.each([false, true])(
    'confirms a personal clear and hides old messages even if refresh fails (%s)',
    async (refreshFails) => {
      const old = {
        messageId: id,
        conversationId,
        senderAccountId: me,
        senderCompanyId: company,
        messageType: 'TEXT',
        content: 'Lịch sử riêng cần xóa',
        sentAt: future(-1),
        attachments: [],
        ownReceipt: null,
      };
      chatForAttachments([old]);
      const clearPath = b2bCompany(`/conversations/${conversationId}/clear-history`);
      server.on(`POST ${clearPath}`, () => {
        server.on(`GET ${b2bCompany(`/conversations/${conversationId}/messages`)}`, () =>
          refreshFails ? problem(503, 'SERVICE_UNAVAILABLE') : { status: 200, body: page([]) },
        );
        return { status: 200, body: { conversationId, clearedAt: future(0) } };
      });
      const { user } = open(`/business/networking/connections/${connectionId}?tab=messages`, owner);
      await screen.findByText('Lịch sử riêng cần xóa');
      await user.click(screen.getByRole('button', { name: 'Xóa lịch sử trò chuyện' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/Đối tác vẫn giữ lịch sử/)).toBeInTheDocument();
      expect(server.callsTo(`POST ${clearPath}`)).toHaveLength(0);
      await user.click(within(dialog).getByRole('button', { name: 'Xóa lịch sử' }));
      await waitFor(() =>
        expect(screen.queryByText('Lịch sử riêng cần xóa')).not.toBeInTheDocument(),
      );
      expect(server.callsTo(`POST ${clearPath}`)).toHaveLength(1);
      expect(server.callsTo(`POST ${clearPath}`)[0]?.body).toMatchObject({
        clientRequestId: expect.any(String),
      });
      if (refreshFails) {
        await screen.findByRole('alert');
        expect(screen.queryByText('Lịch sử riêng cần xóa')).not.toBeInTheDocument();
      }
      expect(screen.getByRole('textbox', { name: 'Tin nhắn' })).toBeEnabled();
      expect(
        server.callsTo(`POST ${b2bCompany(`/connections/${connectionId}/close`)}`),
      ).toHaveLength(0);
    },
  );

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
});
