import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import { persistedSession, renderApp } from '../helpers/renderApp';
import { installIamServer, signedInHandlers } from '../mocks/iamServer';

it('synchronizes chat selection with the real sidebar in both directions and sends only to the selected tenant', async () => {
  const company = '11111111-1111-4111-8111-111111111111';
  const tenantA = '22222222-2222-4222-8222-222222222222';
  const tenantB = '44444444-4444-4444-8444-444444444444';
  const companyPath = `/company-membership/api/companies/${company}`;
  const server = installIamServer({
    ...signedInHandlers(),
    ['GET ' + companyPath]: () => ({
      status: 200,
      body: {
        company: { companyId: company, status: 'ACTIVE', displayName: 'Doanh nghiệp thử nghiệm' },
        industries: [],
      },
    }),
    ['GET ' + companyPath + '/memberships']: () => ({
      status: 200,
      body: {
        items: [tenantA, tenantB].map((tenantId) => ({
          membershipId: tenantId,
          companyId: company,
          tenantId,
          status: 'ACTIVE',
        })),
        total: 2,
      },
    }),
    'GET /platform-tenant/api/associations': () => ({
      status: 200,
      body: {
        items: [
          { tenantId: tenantA, displayName: 'Hiệp hội A', shortName: 'HHA' },
          { tenantId: tenantB, displayName: 'Hiệp hội B', shortName: 'HHB' },
        ],
        totalCount: 2,
        totalPages: 1,
      },
    }),
  });
  for (const tenant of [tenantA, tenantB]) {
    const base = companyPath + `/tenants/${tenant}`;
    server.on('GET ' + base + '/membership-allowances', () => ({
      status: 200,
      body: {
        maxQuestionChars: 1000,
        allowances: [{ fieldName: 'aiQuestionsPerMonth', limit: 10, remaining: 10 }],
      },
    }));
    server.on('GET ' + base + '/ai/policy', () => ({
      status: 200,
      body: { disclaimer: 'Thông tin chỉ để tham khảo', inherited: true, version: null },
    }));
    server.on(`GET /platform-tenant/api/associations/${tenant}/colors`, () => ({
      status: 200,
      body: {
        tenantId: tenant,
        displayName: tenant === tenantA ? 'Hiệp hội A' : 'Hiệp hội B',
        primaryColor: '#224466',
        secondaryColor: '#667788',
      },
    }));
    server.on('POST ' + base + '/ai/conversations', () => ({
      status: 200,
      body: { conversationId: tenant },
    }));
    server.on('POST ' + base + `/ai/conversations/${tenant}/messages/stream`, () => ({
      status: 200,
      body: { status: 'SUCCEEDED', content: 'Đáp án của hiệp hội B', citations: [] },
    }));
  }
  const storage = createMemoryStore();
  persistedSession(storage);
  const { user } = renderApp('/business/ai-assistant', {
    storage,
    accessContext: {
      status: 'resolved',
      role: 'BUSINESS_OWNER',
      scopeType: 'COMPANY',
      scopeId: company,
    },
  });
  const chatSelect = await screen.findByRole('combobox', { name: 'Đang hỏi về' });
  expect(chatSelect).toHaveValue(tenantA);
  await user.selectOptions(chatSelect, tenantB);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Các hiệp hội của tôi' })).toHaveTextContent('HHB'),
  );
  await waitFor(() => expect(screen.getByLabelText('Câu hỏi')).toBeEnabled());
  await user.type(screen.getByLabelText('Câu hỏi'), 'Quy định của hiệp hội là gì?');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Đáp án của hiệp hội B')).toBeInTheDocument();
  expect(
    server.callsTo('POST ' + companyPath + `/tenants/${tenantA}/ai/conversations`),
  ).toHaveLength(0);
  expect(
    server.callsTo('POST ' + companyPath + `/tenants/${tenantB}/ai/conversations`),
  ).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Các hiệp hội của tôi' }));
  await user.click(
    screen.getByRole('button', { name: 'Hiệp hội A (HHA) — Hội viên đang hoạt động' }),
  );
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Đang hỏi về' })).toHaveValue(tenantA),
  );
  expect(screen.queryByText('Đáp án của hiệp hội B')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('');
});
