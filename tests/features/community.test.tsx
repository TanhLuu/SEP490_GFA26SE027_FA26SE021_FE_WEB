import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { problem } from '../mocks/iamFixtures';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

const tenant = '22222222-2222-4222-8222-222222222222';
const tenantB = '44444444-4444-4444-8444-444444444444';
const company = '11111111-1111-4111-8111-111111111111';
const id = '33333333-3333-4333-8333-333333333333';
const packageId = '55555555-5555-4555-8555-555555555555';
const option1 = '66666666-6666-4666-8666-666666666661';
const option2 = '66666666-6666-4666-8666-666666666662';
const ce = (path: string, tenantId = tenant) => `/community-event/api/tenants/${tenantId}${path}`;

const owner = {
  status: 'resolved',
  role: 'BUSINESS_OWNER',
  scopeType: 'COMPANY',
  scopeId: company,
} as const;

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

function setupOwner() {
  server = installIamServer({
    ...signedInHandlers(),
    [`GET /company-membership/api/companies/${company}/memberships`]: () => ({
      status: 200,
      body: {
        items: [
          { membershipId: id, tenantId: tenant, companyId: company, packageId, status: 'ACTIVE' },
          {
            membershipId: option1,
            tenantId: tenantB,
            companyId: company,
            packageId,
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

function open(path: string, context: typeof owner) {
  const storage = createMemoryStore();
  persistedSession(storage);
  return renderApp(path, { storage, accessContext: context });
}

describe('Business Owner participation', () => {
  beforeEach(() => setupOwner());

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
              { optionId: packageId, optionText: 'Xuất khẩu', sortOrder: 0 },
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
        { questionId: option1, optionIds: [packageId] },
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

  it.each([null, option2])(
    'registers a paid event and uses the returned invoice immediately (%s)',
    async (invoiceId) => {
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
          billingInvoiceId: invoiceId,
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
      if (invoiceId) {
        expect(await screen.findByRole('button', { name: 'Thanh toán phí tham dự' })).toBeEnabled();
        expect(server.callsTo(`GET ${ce(`/events/${id}/registrations/me`)}`)).toHaveLength(1);
      }
    },
  );
});
