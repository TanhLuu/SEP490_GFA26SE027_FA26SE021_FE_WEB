import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EffectivePermissionsDto } from '@/core/auth';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { problem, tokenPair } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const tenantB = '44444444-4444-4444-8444-444444444444';
const company = '11111111-1111-4111-8111-111111111111';
const id = '33333333-3333-4333-8333-333333333333';
const tierId = '55555555-5555-4555-8555-555555555555';
const option1 = '66666666-6666-4666-8666-666666666661';
const option2 = '66666666-6666-4666-8666-666666666662';
const ce = (path: string, tenantId = tenant) => `/community-event/api/tenants/${tenantId}${path}`;

const admin = {
  status: 'resolved',
  role: 'ASSOCIATION_ADMIN',
  scopeType: 'TENANT',
  scopeId: tenant,
} as const;
const owner = {
  status: 'resolved',
  role: 'BUSINESS_OWNER',
  scopeType: 'COMPANY',
  scopeId: company,
} as const;

const ALL_ADMIN = [
  'COMMUNITY_CONTENT_READ',
  'COMMUNITY_CONTENT_MANAGE',
  'COMMUNITY_SURVEY_READ',
  'COMMUNITY_SURVEY_MANAGE',
  'COMMUNITY_VOTING_READ',
  'COMMUNITY_VOTING_MANAGE',
  'COMMUNITY_EVENT_READ',
  'COMMUNITY_EVENT_MANAGE',
  'COMMUNITY_EVENT_CHECKIN',
  'COMMUNITY_EVENT_ATTENDANCE_READ',
  'COMMUNITY_EVENT_AI_PLAN',
];

function tenantAuthority(permissions: string[]): EffectivePermissionsDto {
  return {
    scopeType: 'TENANT',
    scopeId: tenant,
    roles: [{ code: 'ASSOCIATION_ADMIN', type: 'SYSTEM' }],
    permissions,
    mfaVerified: true,
  };
}

const page = <T,>(items: T[], extra: Partial<{ page: number; pageSize: number }> = {}) => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 20,
  ...extra,
});
const future = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

function eventDto(overrides: Record<string, unknown> = {}) {
  return {
    eventId: id,
    tenantId: tenant,
    title: 'Gặp mặt hội viên',
    description: null,
    visibility: 'MEMBERS_ONLY',
    status: 'DRAFT',
    venueName: null,
    addressText: null,
    onlineUrl: null,
    capacity: null,
    registrationOpensAt: null,
    registrationClosesAt: null,
    startsAt: future(3),
    endsAt: future(3.1),
    paymentRequired: false,
    createdByAccountId: id,
    createdAt: future(-1),
    updatedAt: future(-1),
    version: 3,
    schedule: [],
    ...overrides,
  };
}

let server: ReturnType<typeof installIamServer>;

function setupAdmin(permissions = ALL_ADMIN) {
  server = installIamServer({
    ...signedInHandlers(),
    'GET /iam/api/accounts/me/permissions': () => ({
      status: 200,
      body: tenantAuthority(permissions),
    }),
    [`GET /company-membership/api/association/tenants/${tenant}/membership-tiers`]: () => ({
      status: 200,
      body: {
        items: [{ tierId, code: 'GOLD', name: 'Hạng Vàng', status: 'ACTIVE' }],
        page: 1,
        pageSize: 100,
        total: 1,
      },
    }),
    [`GET /company-membership/api/association/tenants/${tenant}/units`]: () => ({
      status: 200,
      body: { items: [], page: 1, pageSize: 100, total: 0 },
    }),
  });
}

function setupOwner() {
  server = installIamServer({
    ...signedInHandlers(),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: {
        items: [
          { membershipId: id, tenantId: tenant, companyId: company, tierId, status: 'ACTIVE' },
          {
            membershipId: option1,
            tenantId: tenantB,
            companyId: company,
            tierId,
            status: 'EXPIRED',
          },
        ],
        page: 1,
        pageSize: 100,
        total: 2,
      },
    }),
    'GET /platform-tenant/api/associations': () => ({
      status: 200,
      body: {
        items: [
          { tenantId: tenant, displayName: 'Hiệp hội Doanh nghiệp A', shortName: 'HHA' },
          { tenantId: tenantB, displayName: 'Hiệp hội B', shortName: null },
        ],
        page: 1,
        pageSize: 100,
        totalCount: 2,
        totalPages: 1,
      },
    }),
  });
}

function open(path: string, context: typeof admin | typeof owner) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

describe('Association Community management', () => {
  beforeEach(() => setupAdmin());

  it('offers only the sections the live IAM permissions allow and gates management routes', async () => {
    setupAdmin(['COMMUNITY_CONTENT_READ', 'COMMUNITY_EVENT_READ']);
    const { user } = open('/association/community', admin);
    expect(await screen.findByText('Tin tức & bài viết')).toBeInTheDocument();
    expect(screen.getByText('Sự kiện', { selector: 'span' })).toBeInTheDocument();
    expect(
      screen.queryByText('Phiên biểu quyết doanh nghiệp được tham gia.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Thiết kế bảng hỏi/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Cộng đồng' }).length).toBeGreaterThan(0);

    await user.click(screen.getByText('Tin tức & bài viết'));
    await screen.findByRole('heading', { name: 'Tin tức & bài viết' });
    expect(screen.queryByRole('link', { name: 'Viết bài mới' })).not.toBeInTheDocument();
  });

  it('shows a 403 explanation instead of a management form the account cannot use', async () => {
    setupAdmin(['COMMUNITY_SURVEY_READ']);
    open('/association/community/surveys/new', admin);
    expect(await screen.findByText('Bạn chưa được cấp quyền cho mục này.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tên khảo sát/)).not.toBeInTheDocument();
  });

  it('requires a targeted audience and sends only IDs chosen from the tier lookup', async () => {
    server.on(`GET ${ce('/content/categories')}`, () => ({ status: 200, body: page([]) }));
    let body: Record<string, unknown> | undefined;
    server.on(`POST ${ce('/articles')}`, (request) => {
      body = request.body as Record<string, unknown>;
      return { status: 201, body: { ...(request.body as object), articleId: id, status: 'DRAFT' } };
    });
    server.on(`GET ${ce(`/articles/${id}`)}`, () => ({
      status: 200,
      body: {
        articleId: id,
        tenantId: tenant,
        category: null,
        title: 'Tin hạng Vàng',
        summary: null,
        body: 'Nội dung',
        status: 'DRAFT',
        visibility: 'TARGETED',
        audiences: [
          { articleAudienceId: option1, audienceType: 'MEMBERSHIP_TIER', audienceId: tierId },
        ],
        media: [],
        authorAccountId: id,
        publishedAt: null,
        createdAt: future(-1),
        updatedAt: future(-1),
        version: 1,
      },
    }));
    const { user } = open('/association/community/content/new', admin);
    await user.type(await screen.findByLabelText(/^Tiêu đề/), 'Tin hạng Vàng');
    await user.type(screen.getByRole('textbox', { name: /^Nội dung/ }), 'Nội dung');
    await user.click(screen.getByRole('radio', { name: /Nhóm mục tiêu/ }));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText(/Chọn ít nhất một đối tượng nhận/)).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce('/articles')}`)).toHaveLength(0);

    await user.selectOptions(await screen.findByLabelText('Hạng hội viên'), 'Hạng Vàng (GOLD)');
    await user.click(screen.getByRole('button', { name: 'Thêm' }));
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    await screen.findByText('Hạng hội viên: Hạng Vàng (GOLD)');
    expect(body?.audiences).toEqual([{ audienceType: 'MEMBERSHIP_TIER', audienceId: tierId }]);
    expect(body?.visibility).toBe('TARGETED');
  });

  it('shows Voting as unavailable when Platform has not enabled it (403)', async () => {
    server.on(`GET ${ce('/voting-sessions')}`, () => problem(403, 'FORBIDDEN'));
    open('/association/community/voting', admin);
    expect(await screen.findByText('Biểu quyết chưa được bật cho hiệp hội')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo phiên biểu quyết' })).not.toBeInTheDocument();
  });

  it('offers only legal lifecycle commands and publishes with the current version', async () => {
    server.on(`GET ${ce(`/events/${id}`)}`, () => ({ status: 200, body: eventDto() }));
    server.on(`POST ${ce(`/events/${id}/publish`)}`, () => ({
      status: 200,
      body: eventDto({ status: 'PUBLISHED', version: 4 }),
    }));
    const { user } = open(`/association/community/events/${id}`, admin);
    const publish = await screen.findByRole('button', { name: 'Công bố' });
    expect(screen.queryByRole('button', { name: 'Mở đăng ký' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kết thúc sự kiện' })).not.toBeInTheDocument();
    await user.click(publish);
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Công bố' }),
    );
    expect(await screen.findByText('Đã công bố')).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce(`/events/${id}/publish`)}`)[0]?.body).toEqual({ version: 3 });
    expect(screen.getByRole('button', { name: 'Mở đăng ký' })).toBeInTheDocument();
  });

  it('validates event dates before calling the Backend', async () => {
    const { user } = open('/association/community/events/new', admin);
    await user.type(await screen.findByLabelText(/^Tên sự kiện/), 'Sự kiện lỗi ngày');
    fireEvent.change(screen.getByLabelText(/^Bắt đầu\s*\*?$/), {
      target: { value: '2030-05-02T10:00' },
    });
    fireEvent.change(screen.getByLabelText(/^Kết thúc\s*\*?$/), {
      target: { value: '2030-05-01T10:00' },
    });
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }));
    expect(await screen.findByText('Kết thúc phải sau bắt đầu.')).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce('/events')}`)).toHaveLength(0);
  });
});

describe('AI event planning', () => {
  const proposal = {
    title: 'Hội thảo xuất khẩu',
    description: 'Gặp gỡ nhà phân phối.',
    topics: ['Thị trường EU'],
    agenda: [{ title: 'Khai mạc', description: '(15 minutes)', startsAt: null, endsAt: null }],
    targetAudience: ['Doanh nghiệp xuất khẩu'],
    checklist: ['Đặt hội trường'],
    risks: ['Ít người tham dự'],
  };
  beforeEach(() => setupAdmin());

  it('shows the proposal without creating any Event', async () => {
    server.on(`POST ${ce('/event-planning/proposals')}`, () => ({ status: 200, body: proposal }));
    const { user } = open('/association/community/events/plan', admin);
    await user.type(await screen.findByLabelText(/^Mục tiêu \/ chủ đề/), 'Kết nối xuất khẩu');
    await user.selectOptions(screen.getByLabelText('Hình thức'), 'HYBRID');
    await user.click(screen.getByRole('button', { name: 'Tạo đề xuất' }));
    expect(
      await screen.findByText('Đây là đề xuất từ AI — chưa có gì được lưu'),
    ).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce('/event-planning/proposals')}`)[0]?.body).toMatchObject({
      goal: 'Kết nối xuất khẩu',
      format: 'HYBRID',
      constraints: [],
    });
    expect(server.callsTo(`POST ${ce('/event-planning/confirm')}`)).toHaveLength(0);
    expect(server.callsTo(`POST ${ce('/events')}`)).toHaveLength(0);
  });

  it('creates a DRAFT only after explicit confirmation and opens it', async () => {
    server.on(`POST ${ce('/event-planning/proposals')}`, () => ({ status: 200, body: proposal }));
    server.on(`POST ${ce('/event-planning/confirm')}`, () => ({
      status: 201,
      body: eventDto({ title: 'Hội thảo xuất khẩu' }),
    }));
    server.on(`GET ${ce(`/events/${id}`)}`, () => ({
      status: 200,
      body: eventDto({ title: 'Hội thảo xuất khẩu' }),
    }));
    const { user, router } = open('/association/community/events/plan', admin);
    await user.type(await screen.findByLabelText(/^Mục tiêu \/ chủ đề/), 'Kết nối xuất khẩu');
    await user.click(screen.getByRole('button', { name: 'Tạo đề xuất' }));
    await user.click(await screen.findByRole('button', { name: 'Dùng đề xuất này' }));
    expect(screen.getByLabelText(/^Tên sự kiện/)).toHaveValue('Hội thảo xuất khẩu');
    fireEvent.change(screen.getByLabelText(/^Bắt đầu\s*\*?$/), {
      target: { value: '2030-05-01T09:00' },
    });
    fireEvent.change(screen.getByLabelText(/^Kết thúc\s*\*?$/), {
      target: { value: '2030-05-01T12:00' },
    });
    await user.click(screen.getByRole('button', { name: 'Xác nhận tạo sự kiện nháp' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/association/community/events/${id}`),
    );
    expect(await screen.findByText('Bản nháp')).toBeInTheDocument();
    const confirm = server.callsTo(`POST ${ce('/event-planning/confirm')}`);
    expect(confirm).toHaveLength(1);
    expect(confirm[0]?.body).toMatchObject({
      event: { title: 'Hội thảo xuất khẩu', visibility: 'MEMBERS_ONLY' },
    });
  });

  it('explains an AI outage, keeps the request and offers retry', async () => {
    server.on(`POST ${ce('/event-planning/proposals')}`, () => ({
      status: 503,
      body: { status: 503 },
    }));
    const { user } = open('/association/community/events/plan', admin);
    const goal = await screen.findByLabelText(/^Mục tiêu \/ chủ đề/);
    await user.type(goal, 'Kết nối xuất khẩu');
    await user.click(screen.getByRole('button', { name: 'Tạo đề xuất' }));
    expect(await screen.findByText(/Không có sự kiện nào được tạo/)).toBeInTheDocument();
    expect(goal).toHaveValue('Kết nối xuất khẩu');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });
});

describe('Business Owner participation', () => {
  beforeEach(() => setupOwner());

  it('lists only the Company’s own associations by name and reads the selected feed', async () => {
    server.on(`GET ${ce('/content/feed')}`, () => ({
      status: 200,
      body: page([
        {
          articleId: id,
          tenantId: tenant,
          categoryId: null,
          categoryName: null,
          title: 'Bản tin tháng',
          summary: 'Tóm tắt',
          status: 'PUBLISHED',
          visibility: 'MEMBERS_ONLY',
          publishedAt: future(-1),
          createdAt: future(-2),
          version: 2,
        },
      ]),
    }));
    open('/business/community/news', owner);
    expect(await screen.findByText('Bản tin tháng')).toBeInTheDocument();
    const select = screen.getByLabelText('Hiệp hội');
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Hiệp hội Doanh nghiệp A (HHA) — Hội viên đang hoạt động', 'Hiệp hội B — Hết hạn']);
    expect(screen.queryByRole('button', { name: /Xuất bản|Lưu trữ/ })).not.toBeInTheDocument();
  });

  it('validates required survey answers and submits typed answers', async () => {
    server.on(`GET ${ce(`/surveys/${id}/participation`)}`, () => ({
      status: 200,
      body: {
        surveyId: id,
        title: 'Khảo sát nhu cầu',
        description: null,
        anonymousResponse: true,
        opensAt: null,
        closesAt: future(2),
        questions: [
          {
            questionId: option1,
            questionText: 'Chủ đề quan tâm',
            questionType: 'SINGLE_CHOICE',
            isRequired: true,
            sortOrder: 0,
            options: [
              { optionId: tierId, optionText: 'Xuất khẩu', sortOrder: 0 },
              { optionId: company, optionText: 'Chuyển đổi số', sortOrder: 1 },
            ],
          },
          {
            questionId: option2,
            questionText: 'Mức hài lòng',
            questionType: 'RATING',
            isRequired: true,
            sortOrder: 1,
            options: [],
          },
          {
            questionId: id,
            questionText: 'Góp ý',
            questionType: 'TEXT',
            isRequired: false,
            sortOrder: 2,
            options: [],
          },
        ],
      },
    }));
    server.on(`POST ${ce(`/surveys/${id}/responses`)}`, () => ({
      status: 200,
      body: { responseId: id, submittedAt: new Date().toISOString() },
    }));
    const { user } = open(`/business/community/surveys/${id}`, owner);
    expect(
      await screen.findByText(/hệ thống không lưu tài khoản hay doanh nghiệp/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gửi câu trả lời' }));
    expect(await screen.findAllByText('Câu hỏi này bắt buộc.')).toHaveLength(2);
    expect(server.callsTo(`POST ${ce(`/surveys/${id}/responses`)}`)).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: 'Xuất khẩu' }));
    await user.click(screen.getByRole('radio', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Gửi câu trả lời' }));
    expect(await screen.findByText('Đã gửi câu trả lời')).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce(`/surveys/${id}/responses`)}`)[0]?.body).toEqual({
      answers: [
        { questionId: option1, optionIds: [tierId] },
        { questionId: option2, numberValue: 4 },
      ],
    });
  });

  function ballot(hasVoted = false) {
    return {
      votingSessionId: id,
      title: 'Biểu quyết kế hoạch',
      status: 'OPEN',
      eligible: true,
      hasVoted,
      opensAt: future(-1),
      closesAt: future(1),
      options: [
        { votingOptionId: option1, optionText: 'Đồng ý', sortOrder: 0 },
        { votingOptionId: option2, optionText: 'Không đồng ý', sortOrder: 1 },
      ],
    };
  }

  async function castVote(reply: () => { status: number; body?: unknown }) {
    server.on(`GET ${ce(`/voting-sessions/${id}/participation`)}`, () => ({
      status: 200,
      body: ballot(),
    }));
    server.on(`POST ${ce(`/voting-sessions/${id}/votes`)}`, reply);
    const { user } = open(`/business/community/voting/${id}`, owner);
    await user.click(await screen.findByRole('radio', { name: 'Đồng ý' }));
    await user.click(screen.getByRole('button', { name: 'Bỏ phiếu' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Bỏ phiếu' }),
    );
  }

  it('casts one vote with the chosen option only and shows the voted state', async () => {
    await castVote(() => ({
      status: 200,
      body: { accepted: true, votedAt: new Date().toISOString() },
    }));
    expect(await screen.findByText('Doanh nghiệp đã bỏ phiếu')).toBeInTheDocument();
    expect(server.callsTo(`POST ${ce(`/voting-sessions/${id}/votes`)}`)[0]?.body).toEqual({
      votingOptionId: option1,
    });
    expect(screen.getByRole('radio', { name: 'Không đồng ý' })).toBeDisabled();
  });

  it('treats a duplicate vote (409) as already voted', async () => {
    await castVote(() => problem(409, 'CONFLICT'));
    expect(await screen.findByText(/Doanh nghiệp đã bỏ phiếu trong phiên này/)).toBeInTheDocument();
    expect(screen.getByText('Doanh nghiệp đã bỏ phiếu')).toBeInTheDocument();
  });

  it('registers for a paid members-only event and shows the factual pending-payment state', async () => {
    server.on(`GET ${ce(`/events/${id}`)}`, () => ({
      status: 200,
      body: eventDto({ status: 'OPEN', paymentRequired: true }),
    }));
    server.on(`GET ${ce(`/events/${id}/registrations/me`)}`, () => problem(404, 'NOT_FOUND'));
    server.on(`POST ${ce(`/events/${id}/registrations`)}`, () => ({
      status: 200,
      body: {
        registrationId: option1,
        eventId: id,
        accountId: id,
        companyId: company,
        membershipId: id,
        status: 'PENDING_PAYMENT',
        registeredAt: new Date().toISOString(),
        cancelledAt: null,
        billingInvoiceId: null,
        version: 1,
      },
    }));
    const { user } = open(`/business/community/events/${id}`, owner);
    expect(await screen.findByText('Doanh nghiệp chưa đăng ký sự kiện này.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đăng ký tham gia' }));
    expect(await screen.findAllByText('Chờ thanh toán')).not.toHaveLength(0);
    expect(screen.queryByText('Đã xác nhận')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Hiển thị mã QR điểm danh' }),
    ).not.toBeInTheDocument();
  });

  it('shows a temporary-availability state when a dependency is down (503)', async () => {
    server.on(`GET ${ce('/events/available')}`, () => ({ status: 503, body: { status: 503 } }));
    open('/business/community/events', owner);
    expect(await screen.findByText(/dịch vụ liên quan đang gián đoạn/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('refreshes once on a Community 401 and retries the request', async () => {
    let feedCalls = 0;
    server.on('POST /iam/api/auth/refresh', () => ({
      status: 200,
      body: tokenPair({ accessToken: 'rotated' }),
    }));
    server.on(`GET ${ce('/content/feed')}`, () => {
      feedCalls += 1;
      return feedCalls === 1 ? { status: 401 } : { status: 200, body: page([]) };
    });
    open('/business/community/news', owner);
    expect(await screen.findByText('Chưa có tin tức')).toBeInTheDocument();
    expect(feedCalls).toBe(2);
    expect(server.callsTo(`GET ${ce('/content/feed')}`)[1]?.authorization).toBe('Bearer rotated');
  });

  it('does not render Association Community administration for a Business Owner', async () => {
    open('/association/community', owner);
    expect(await screen.findByText('Bạn không có quyền truy cập trang này.')).toBeInTheDocument();
  });
});

it('applies the selected association colors to Business community and removes them when leaving that association area', async () => {
  setupOwner();
  for (const [tenantId, color] of [
    [tenant, '#123456'],
    [tenantB, '#661122'],
  ]) {
    server.on(`GET /platform-tenant/api/associations/${tenantId}/colors`, () => ({
      status: 200,
      body: { tenantId, primaryColor: color, secondaryColor: null },
    }));
  }
  const app = open('/business/community', owner);
  const scope = () => app.container.querySelector('[data-tenant-colors]') as HTMLElement | null;
  await waitFor(() =>
    expect(scope()?.style.getPropertyValue('--bc-color-action-primary')).toBe('#123456'),
  );
  await app.user.selectOptions(await screen.findByRole('combobox'), tenantB);
  await waitFor(() =>
    expect(scope()?.style.getPropertyValue('--bc-color-action-primary')).toBe('#661122'),
  );
  expect(server.callsTo(`GET /platform-tenant/api/tenants/${tenantB}/branding`)).toHaveLength(0);
  expect(document.documentElement.style.length).toBe(0);
  await app.router.navigate('/business/memberships');
  await waitFor(() => expect(scope()).toBeNull());
});
