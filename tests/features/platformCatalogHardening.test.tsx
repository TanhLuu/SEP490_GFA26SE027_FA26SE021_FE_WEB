import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/core/storage';
import type { AccessContext } from '@/core/auth';
import { persistedSession, renderApp } from '@tests/helpers/renderApp';
import { installIamServer, signedInHandlers } from '@tests/mocks/iamServer';
import { TENANT_ID } from '@tests/mocks/platformFixtures';

const prefix = '/platform-tenant/api/admin/platform';
const planId = 'ac424a63-b1ba-432f-b4a8-f449b6164e90';
const versionId = 'e924df1b-f167-4c55-b99b-247ac38c41a0';
const catalog = {
  features: [
    {
      code: 'MEMBERSHIP_ACTIVATION',
      name: 'Quản lý hội viên cơ bản',
      isCore: true,
      description: 'Duyệt hội viên',
      unit: null,
      consumer: 'Company',
    },
    {
      code: 'EVENT_CREATION',
      name: 'Tạo sự kiện',
      description: 'Tạo sự kiện',
      unit: null,
      consumer: 'Community',
    },
    {
      code: 'AI_ACCESS',
      name: 'Trợ lý AI',
      description: 'Thực thi AI',
      unit: null,
      consumer: 'AI',
    },
    {
      code: 'B2B_NETWORKING',
      name: 'Xúc tiến và kết nối B2B',
      description: 'B2B',
      unit: null,
      consumer: 'B2B',
    },
    ...[
      ['SURVEYS', 'Khảo sát hội viên', 'Community'],
      ['VOTING', 'Biểu quyết', 'Community'],
      ['ADVANCED_ANALYTICS', 'Phân tích nâng cao', 'Insights'],
      ['REPORT_EXPORT', 'Xuất báo cáo', 'Insights'],
    ].map(([code, name, consumer]) => ({ code, name, consumer, description: name, unit: null })),
  ],
  quotas: [
    {
      code: 'ACTIVE_MEMBERS',
      name: 'Số hội viên tối đa',
      description: 'ACTIVE và PENDING_FEE',
      unit: 'hội viên',
      consumer: 'Company',
      featureCode: 'MEMBERSHIP_ACTIVATION',
    },
    {
      code: 'EVENTS_PER_MONTH',
      name: 'Sự kiện mỗi tháng',
      description: 'Tháng UTC',
      unit: 'sự kiện',
      consumer: 'Community',
      featureCode: 'EVENT_CREATION',
    },
    {
      code: 'AI_OUTPUT_TOKENS',
      name: 'Token đầu ra mỗi yêu cầu',
      unit: 'token/request',
      description: 'Giới hạn phản hồi mỗi yêu cầu; vẫn áp dụng giới hạn model.',
      consumer: 'AI Service',
      featureCode: 'AI_ACCESS',
    },
    {
      code: 'AI_TOKENS_PER_DAY',
      name: 'Token mỗi ngày (UTC)',
      unit: 'token/day',
      description:
        'Tổng input + output theo ngày UTC; bao gồm giữ chỗ và ước tính lần gọi lỗi không rõ usage.',
      consumer: 'AI Service',
      featureCode: 'AI_ACCESS',
    },
    {
      code: 'AI_TOKENS_PER_MONTH',
      name: 'Token mỗi tháng (UTC)',
      unit: 'token/month',
      description: 'Tổng input + output theo tháng UTC; không reset usage khi thay gói.',
      consumer: 'AI Service',
      featureCode: 'AI_ACCESS',
    },
  ],
  billingPeriods: [
    { code: 'MONTHLY', name: 'Theo tháng' },
    { code: 'YEARLY', name: 'Theo năm từ Backend' },
  ],
};
function start(
  path: string,
  handlers: Parameters<typeof installIamServer>[0],
  role: 'SUPER_ADMIN' | 'ASSOCIATION_ADMIN' = 'SUPER_ADMIN',
) {
  const server = installIamServer({ ...signedInHandlers(), ...handlers });
  const storage = createMemoryStore();
  persistedSession(storage);
  const accessContext: AccessContext =
    role === 'SUPER_ADMIN'
      ? { status: 'resolved', role, scopeType: 'PLATFORM', scopeId: null }
      : { status: 'resolved', role, scopeType: 'TENANT', scopeId: TENANT_ID };
  return { server, ...renderApp(path, { storage, accessContext }) };
}
describe('Unified association package configuration', () => {
  it('creates price, period and nested feature limits in one save, without a code or separate definitions', async () => {
    const { user, server } = start('/admin/platform/plans', {
      [`GET ${prefix}/ai/providers`]: () => ({
        status: 200,
        body: [{ id: 'provider1', code: 'local', displayName: 'Local', isEnabled: true }],
      }),
      [`GET ${prefix}/ai/models`]: () => ({
        status: 200,
        body: [
          {
            id: 'model1',
            providerId: 'provider1',
            code: 'chat1',
            displayName: 'First',
            modelKind: 'CHAT',
            isEnabled: true,
          },
          {
            id: 'model2',
            providerId: 'provider1',
            code: 'chat2',
            displayName: 'Second',
            modelKind: 'CHAT',
            isEnabled: true,
          },
          {
            id: 'model3',
            providerId: 'provider1',
            code: 'embed',
            displayName: 'Embedding',
            modelKind: 'EMBEDDING',
            isEnabled: true,
          },
        ],
      }),
      [`GET ${prefix}/plans`]: () => ({ status: 200, body: [] }),
      [`GET ${prefix}/catalog-capabilities`]: () => ({ status: 200, body: catalog }),
      [`POST ${prefix}/plans`]: () => ({ status: 400, body: { code: 'VALIDATION_ERROR' } }),
    });
    const add = await screen.findByRole('button', { name: 'Thêm gói mới' });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/Mã gói/)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Số phiên bản/)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Tiền tệ/)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /Quản lý hội viên cơ bản/ })).toBeChecked();
    expect(
      within(dialog).getByRole('checkbox', { name: /Quản lý hội viên cơ bản/ }),
    ).toBeDisabled();
    expect(within(dialog).getAllByRole('checkbox')).toHaveLength(8);
    await user.type(within(dialog).getByLabelText(/Tên gói/), 'Gói doanh nghiệp');
    await user.type(within(dialog).getByLabelText(/^Giá/), '120000');
    expect(within(dialog).getByLabelText('Chu kỳ sử dụng')).toBeEnabled();
    await user.selectOptions(within(dialog).getByLabelText('Chu kỳ sử dụng'), 'YEARLY');
    await user.type(within(dialog).getByLabelText('Số hội viên tối đa'), '3');
    await user.click(within(dialog).getByRole('checkbox', { name: /Trợ lý AI/ }));
    await user.type(within(dialog).getByLabelText('Token đầu ra mỗi yêu cầu'), '256');
    await user.type(within(dialog).getByLabelText('Token mỗi ngày (UTC)'), '1000');
    await user.type(within(dialog).getByLabelText('Token mỗi tháng (UTC)'), '10000');
    const choices = await within(dialog).findByLabelText('Chọn model hội thoại hoặc embedding');
    await waitFor(() =>
      expect(
        within(choices).getByRole('option', { name: 'Local · First · Hội thoại' }),
      ).toBeInTheDocument(),
    );
    expect(within(choices).getByRole('option', { name: /Embedding/ })).toBeInTheDocument();
    await user.selectOptions(choices, 'model1');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm model vào gói' }));
    await user.selectOptions(choices, 'model2');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm model vào gói' }));
    const moveUp = within(dialog).getAllByRole('button', { name: 'Lên' })[1];
    if (!moveUp) throw new Error('Second model priority control is missing');
    await user.click(moveUp);

    await user.click(within(dialog).getByRole('checkbox', { name: /Xúc tiến và kết nối B2B/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Lưu gói' }));
    await waitFor(() => expect(server.callsTo(`POST ${prefix}/plans`)).toHaveLength(1));
    const body = server.callsTo(`POST ${prefix}/plans`)[0]?.body;
    expect(body).toMatchObject({
      name: 'Gói doanh nghiệp',
      configuration: {
        aiModels: [
          { providerCode: 'local', modelCode: 'chat2' },
          { providerCode: 'local', modelCode: 'chat1' },
        ],
        priceAmount: 120000,
        billingPeriod: 'YEARLY',
        features: [
          { code: 'MEMBERSHIP_ACTIVATION', quotas: [{ code: 'ACTIVE_MEMBERS', limitValue: 3 }] },
          {
            code: 'AI_ACCESS',
            quotas: [
              { code: 'AI_OUTPUT_TOKENS', limitValue: 256 },
              { code: 'AI_TOKENS_PER_DAY', limitValue: 1000 },
              { code: 'AI_TOKENS_PER_MONTH', limitValue: 10000 },
            ],
          },
          { code: 'B2B_NETWORKING', quotas: [] },
        ],
      },
    });
    expect(body).not.toHaveProperty('code');
    expect(JSON.stringify(body)).not.toMatch(/currency|versionNo|isEnabled/);
    expect(within(dialog).getByLabelText(/^Giá/)).toHaveValue(120000);
    expect(within(dialog).getByLabelText('Số hội viên tối đa')).toHaveValue(3);
    expect(server.callsTo(`GET ${prefix}/features`)).toHaveLength(0);
    expect(server.callsTo(`GET ${prefix}/quotas`)).toHaveLength(0);
  });
  it('edits all existing settings, preserves the yearly period and removes a deselected feature limit', async () => {
    const version = {
      planVersionId: versionId,
      planId,
      versionNo: 2,
      priceAmount: 240000,
      billingPeriod: 'YEARLY',
      effectiveFrom: '2026-01-01T00:00:00Z',
      effectiveTo: null,
      createdAt: '2026-01-01T00:00:00Z',
      features: [
        { featureId: 'f1', code: 'MEMBERSHIP_ACTIVATION', name: 'Hội viên', status: 'ACTIVE' },
        { featureId: 'f2', code: 'EVENT_CREATION', name: 'Sự kiện', status: 'ACTIVE' },
      ],
      quotas: [
        {
          quotaId: 'q1',
          code: 'ACTIVE_MEMBERS',
          name: 'Hội viên',
          unit: 'hội viên',
          limitValue: 10,
        },
        {
          quotaId: 'q2',
          code: 'EVENTS_PER_MONTH',
          name: 'Sự kiện',
          unit: 'sự kiện',
          limitValue: 4,
        },
      ],
    };
    const plan = {
      planId,
      code: 'PLAN',
      name: 'Gói năm',
      description: null,
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00Z',
      versions: [version],
    };
    const { user, server } = start(`/admin/platform/plans/${planId}`, {
      [`GET ${prefix}/plans/${planId}`]: () => ({ status: 200, body: plan }),
      [`GET ${prefix}/catalog-capabilities`]: () => ({ status: 200, body: catalog }),
      [`PUT ${prefix}/plans/${planId}`]: () => ({
        status: 200,
        body: { ...plan, configuration: version },
      }),
    });
    const edit = await screen.findByRole('button', { name: 'Sửa gói' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Chu kỳ sử dụng')).toHaveValue('YEARLY');
    expect(within(dialog).getByLabelText('Chu kỳ sử dụng')).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText('Chu kỳ sử dụng'), 'MONTHLY');
    expect(within(dialog).getByLabelText('Chu kỳ sử dụng')).toHaveValue('YEARLY');
    expect(within(dialog).getByLabelText(/^Giá/)).toHaveValue(240000);
    expect(within(dialog).getByLabelText('Số hội viên tối đa')).toHaveValue(10);
    expect(within(dialog).getByLabelText('Sự kiện mỗi tháng')).toHaveValue(4);
    await user.clear(within(dialog).getByLabelText(/^Giá/));
    await user.type(within(dialog).getByLabelText(/^Giá/), '300000');
    await user.click(within(dialog).getByRole('checkbox', { name: /Tạo sự kiện/ }));
    await user.selectOptions(within(dialog).getByLabelText('Trạng thái gói'), 'INACTIVE');
    await user.click(within(dialog).getByRole('button', { name: 'Lưu gói' }));
    await waitFor(() => expect(server.callsTo(`PUT ${prefix}/plans/${planId}`)).toHaveLength(1));
    expect(server.callsTo(`PUT ${prefix}/plans/${planId}`)[0]?.body).toMatchObject({
      status: 'INACTIVE',
      configuration: {
        priceAmount: 300000,
        billingPeriod: 'YEARLY',
        expectedPlanVersionId: versionId,
        features: [
          { code: 'MEMBERSHIP_ACTIVATION', quotas: [{ code: 'ACTIVE_MEMBERS', limitValue: 10 }] },
        ],
      },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('redirects old standalone feature and quota URLs to packages', async () => {
    start('/admin/platform/quotas', {
      [`GET ${prefix}/plans`]: () => ({ status: 200, body: [] }),
      [`GET ${prefix}/catalog-capabilities`]: () => ({ status: 200, body: catalog }),
    });
    await screen.findByRole('button', { name: 'Thêm gói mới' });
    expect(screen.queryByRole('button', { name: 'Thêm hạn mức' })).not.toBeInTheDocument();
  });
  it('shows authoritative occupied memberships and UTC-month events independently of old snapshots', async () => {
    start(
      '/association/usage',
      {
        [`GET /platform-tenant/api/tenants/${TENANT_ID}/quotas`]: () => ({
          status: 200,
          body: { quotas: [] },
        }),
        [`GET /platform-tenant/api/tenants/${TENANT_ID}/usage`]: () => ({ status: 200, body: [] }),
        [`GET /company-membership/api/association/tenants/${TENANT_ID}/memberships/quota-usage`]:
          () => ({
            status: 200,
            body: {
              tenantId: TENANT_ID,
              code: 'ACTIVE_MEMBERS',
              active: 2,
              reserved: 1,
              usageValue: 3,
              limitValue: 5,
            },
          }),
        [`GET /community-event/api/tenants/${TENANT_ID}/events/quota-usage`]: () => ({
          status: 200,
          body: {
            tenantId: TENANT_ID,
            code: 'EVENTS_PER_MONTH',
            usageValue: 4,
            limitValue: 6,
            periodStart: '2026-10-01T00:00:00Z',
            periodEnd: '2026-11-01T00:00:00Z',
          },
        }),
      },
      'ASSOCIATION_ADMIN',
    );
    expect(await screen.findByText(/2 ACTIVE.*1 chờ thanh toán.*3 \/ 5/)).toBeInTheDocument();
    expect(await screen.findByText(/Sự kiện tháng UTC: 4 \/ 6/)).toBeInTheDocument();
  });
});
