import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import * as api from '@/core/api';
import type { AccessContext } from '@/core/auth/types';
import { platformApi } from '@/features/platform/api/platformApi';
import { TenantFeatureSettingsPanel } from '@/features/platform/components/TenantFeatureSettingsPanel';
import { TenantDetailPage } from '@/features/platformAdmin/pages/TenantDetailPage';
import type {
  EffectiveEntitlements,
  EffectiveFeature,
  Subscription,
  TenantDetail,
} from '@/features/platform/model/contracts';
import { tenantChangeApi } from '@/features/platform/api/tenantChangeApi';
import { TenantSettingsPage } from '@/features/tenant/pages/SettingsPage';
import { staffCanOpen } from '@/features/tenant/model/staffAccess';

let context: AccessContext;
vi.mock('@/core/auth', () => ({ useAuth: () => ({ accessContext: context }) }));
vi.mock('@/features/aiKnowledge/components/KnowledgeDocumentsPanel', () => ({
  KnowledgeDocumentsPanel: () => <p>AI document manager</p>,
}));

const feature: EffectiveFeature = {
  featureId: 'f-ai',
  code: 'AI_ACCESS',
  name: 'Trợ lý AI',
  source: 'PLAN',
  isEnabled: true,
  platformEnabled: true,
  tenantEnabled: true,
  operationalEnabled: true,
};
const settings = (tenantId = 'tenant-a'): EffectiveEntitlements => ({
  tenantId,
  tenantOperational: true,
  evaluatedAt: '2026-11-04T03:00:00Z',
  features: [feature],
});
const term: Subscription = {
  subscriptionId: 'term-a',
  tenantId: 'tenant-a',
  planVersion: {
    planId: 'plan-a',
    planVersionId: 'v-a',
    versionNo: 1,
    priceAmount: 100000,
    billingPeriod: 'MONTHLY',
  },
  status: 'ACTIVE',
  startsAt: '2026-11-01T00:00:00Z',
  endsAt: '2026-12-01T00:00:00Z',
  billingInvoiceId: null,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  operation: 'INITIAL',
  cancelledAt: null,
  paymentVerified: true,
  tenantOperational: true,
};

beforeEach(() => {
  context = { status: 'resolved', role: 'SUPER_ADMIN', scopeType: 'PLATFORM', scopeId: null };
  vi.spyOn(platformApi, 'adminFeatureSettings').mockResolvedValue(settings());
  vi.spyOn(platformApi, 'featureSettings').mockResolvedValue(settings());
  vi.spyOn(platformApi, 'currentSubscription').mockResolvedValue(term);
  vi.spyOn(platformApi, 'quotasForTenant').mockResolvedValue({
    tenantId: 'tenant-a',
    tenantOperational: true,
    evaluatedAt: settings().evaluatedAt,
    quotas: [],
  });
  vi.spyOn(platformApi, 'adminPlanDetail').mockResolvedValue({
    planId: 'plan-a',
    code: 'BUSINESS',
    name: 'Business',
    description: null,
    status: 'ACTIVE',
    versions: [],
    createdAt: term.createdAt,
  });
});

function mount(manage = true, tenantId = 'tenant-a') {
  return render(
    <MemoryRouter>
      <TenantFeatureSettingsPanel key={tenantId} tenantId={tenantId} manage={manage} />
    </MemoryRouter>,
  );
}

test('WEB-TENANT-FEATURE-001 [N] SA updates the selected association through the admin endpoint', async () => {
  const write = vi
    .spyOn(api, 'apiRequest')
    .mockResolvedValue({ ...feature, tenantEnabled: false, operationalEnabled: false });
  mount();
  await userEvent.click(await screen.findByRole('switch', { name: 'Cho phép Trợ lý AI' }));
  await waitFor(() =>
    expect(write).toHaveBeenCalledWith(
      '/platform-tenant/api/admin/tenants/tenant-a/feature-settings/AI_ACCESS',
      expect.objectContaining({ method: 'PUT', body: { enabled: false }, authenticated: true }),
    ),
  );
  expect(await screen.findByText('Business · Phiên bản 1')).toBeVisible();
});

test('WEB-TENANT-FEATURE-002 [A] core and unpurchased features have no switch', async () => {
  vi.mocked(platformApi.adminFeatureSettings).mockResolvedValue({
    ...settings(),
    features: [
      {
        ...feature,
        featureId: 'core',
        code: 'MEMBERSHIP_ACTIVATION',
        name: 'Hội viên',
        source: 'BASIC',
      },
      { ...feature, platformEnabled: false, operationalEnabled: false },
    ],
  });
  mount();
  expect(await screen.findByText('Bắt buộc')).toBeVisible();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

test('WEB-TENANT-FEATURE-003 [A] inactive associations cannot be toggled', async () => {
  vi.mocked(platformApi.adminFeatureSettings).mockResolvedValue({
    ...settings(),
    tenantOperational: false,
  });
  mount();
  expect(await screen.findByRole('switch')).toBeDisabled();
  expect(platformApi.currentSubscription).not.toHaveBeenCalled();
});

test('WEB-TENANT-FEATURE-004 [N] AA sees own rights without controls or admin reads', async () => {
  context = {
    status: 'resolved',
    role: 'ASSOCIATION_ADMIN',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
  };
  mount(false);
  expect(await screen.findByText('Trợ lý AI')).toBeVisible();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  expect(platformApi.featureSettings).toHaveBeenCalledWith('tenant-a', expect.any(AbortSignal));
  expect(platformApi.adminFeatureSettings).not.toHaveBeenCalled();
});

test('WEB-TENANT-FEATURE-005 [A] stale configure grants do not give custom staff an admin screen', async () => {
  context = {
    status: 'resolved',
    role: 'CUSTOM',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
    permissions: ['TENANT_FEATURE_CONFIGURE'],
  };
  mount();
  expect(screen.getByText('Bạn không có quyền truy cập phần này.')).toBeVisible();
  await act(async () => {});
  expect(platformApi.adminFeatureSettings).not.toHaveBeenCalled();
  expect(staffCanOpen('/association/settings', ['TENANT_FEATURE_CONFIGURE'])).toBe(false);
  expect(staffCanOpen('/association/settings', ['TENANT_FEATURE_READ'])).toBe(true);
});

test('WEB-TENANT-FEATURE-006 [A] tenant selector cannot read another association', async () => {
  context = {
    status: 'resolved',
    role: 'ASSOCIATION_ADMIN',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
  };
  mount(false, 'tenant-b');
  await act(async () => {});
  expect(platformApi.featureSettings).not.toHaveBeenCalled();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

test('WEB-TENANT-FEATURE-007 [A] pending writes disable repeat clicks', async () => {
  let complete!: (value: EffectiveFeature) => void;
  const write = vi.spyOn(platformApi, 'setAdminFeatureSetting').mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  mount();
  const control = await screen.findByRole('switch');
  await userEvent.click(control);
  expect(control).toBeDisabled();
  await userEvent.click(control);
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => {
    complete({ ...feature, tenantEnabled: false, operationalEnabled: false });
  });
});

test('WEB-TENANT-FEATURE-008 [N] AA document management remains available', async () => {
  context = {
    status: 'resolved',
    role: 'ASSOCIATION_ADMIN',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
  };
  render(
    <MemoryRouter initialEntries={['/association/settings?tab=documents']}>
      <TenantSettingsPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('AI document manager')).toBeVisible();
  expect(platformApi.adminFeatureSettings).not.toHaveBeenCalled();
  // The assistant works, so there is nothing to warn about.
  await waitFor(() => expect(platformApi.featureSettings).toHaveBeenCalledOnce());
  expect(screen.queryByText(/Hội viên chưa hỏi được trợ lý AI/)).toBeNull();
});

test('WEB-TENANT-FEATURE-009 [N] SA association detail mounts the feature tab for its route tenant', async () => {
  const tenant: TenantDetail = {
    tenantId: 'tenant-a',
    tenantCode: 'A',
    legalName: 'Association A',
    status: 'ACTIVE',
    createdAt: term.createdAt,
    updatedAt: term.updatedAt,
    version: 0,
    currentSubscription: null,
    provisionedAt: null,
    activatedAt: null,
    closedAt: null,
    profile: null,
    branding: null,
    sourceAssociationRegistrationId: null,
    statusHistory: [],
  };
  vi.spyOn(platformApi, 'adminTenant').mockResolvedValue(tenant);
  vi.spyOn(tenantChangeApi, 'queue').mockResolvedValue([]);
  render(
    <MemoryRouter initialEntries={['/admin/tenants/tenant-a?tab=features']}>
      <Routes>
        <Route path="/admin/tenants/:tenantId" element={<TenantDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('tab', { name: 'Quyền tính năng' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(await screen.findByRole('switch')).toBeVisible();
  expect(platformApi.adminFeatureSettings).toHaveBeenCalledWith(
    'tenant-a',
    expect.any(AbortSignal),
  );
});

test('WEB-TENANT-FEATURE-010 [N] AA opens a feature detail with its quota and current usage', async () => {
  context = {
    status: 'resolved',
    role: 'ASSOCIATION_ADMIN',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
  };
  vi.mocked(platformApi.featureSettings).mockResolvedValue({
    ...settings(),
    features: [
      { ...feature, featureId: 'f-event', code: 'EVENT_CREATION', name: 'Sự kiện và điểm danh' },
    ],
  });
  vi.mocked(platformApi.quotasForTenant).mockResolvedValue({
    tenantId: 'tenant-a',
    tenantOperational: true,
    evaluatedAt: settings().evaluatedAt,
    quotas: [
      {
        quotaId: 'q-ev',
        code: 'EVENTS_PER_MONTH',
        name: 'Sự kiện mỗi tháng',
        unit: 'sự kiện/tháng',
        limitValue: 5,
        source: 'PLAN',
      },
      {
        quotaId: 'q-mem',
        code: 'ACTIVE_MEMBERS',
        name: 'Số hội viên tối đa',
        unit: 'hội viên',
        limitValue: 50,
        source: 'PLAN',
      },
    ],
  });
  const read = vi.spyOn(api, 'apiRequest').mockResolvedValue({
    tenantId: 'tenant-a',
    code: 'EVENTS_PER_MONTH',
    usageValue: 3,
    limitValue: 5,
    periodStart: '2026-10-31T17:00:00Z',
    periodEnd: '2026-11-30T17:00:00Z',
  });
  render(
    <MemoryRouter initialEntries={['/association/settings']}>
      <TenantSettingsPage />
    </MemoryRouter>,
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Xem chi tiết Sự kiện và điểm danh' }),
  );
  const sheet = await screen.findByRole('dialog');
  expect(within(sheet).getByRole('region', { name: 'Hạn mức hiệu lực' })).toBeVisible();
  expect(await within(sheet).findByText('Sự kiện mỗi tháng')).toBeVisible();
  expect(within(sheet).getByText('5 sự kiện/tháng')).toBeVisible();
  // Only the quota that belongs to this feature is listed.
  expect(within(sheet).queryByText('Số hội viên tối đa')).toBeNull();
  expect(within(sheet).getByRole('region', { name: 'Mức sử dụng hiện tại' })).toBeVisible();
  expect(await within(sheet).findByText('3 / 5 sự kiện tháng này')).toBeVisible();
  expect(read).toHaveBeenCalledWith(
    expect.stringContaining('/events/quota-usage'),
    expect.objectContaining({ authenticated: true }),
  );
});

test('WEB-TENANT-FEATURE-011 [A] a feature without its own quota has no detail to open', async () => {
  context = {
    status: 'resolved',
    role: 'ASSOCIATION_ADMIN',
    scopeType: 'TENANT',
    scopeId: 'tenant-a',
  };
  vi.mocked(platformApi.featureSettings).mockResolvedValue({
    ...settings(),
    features: [{ ...feature, featureId: 'f-vote', code: 'VOTING', name: 'Biểu quyết' }],
  });
  render(
    <MemoryRouter initialEntries={['/association/settings']}>
      <TenantSettingsPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Biểu quyết')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Xem chi tiết Biểu quyết' })).toBeNull();
});
