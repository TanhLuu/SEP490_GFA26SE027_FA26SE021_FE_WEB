import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));
vi.mock('@/core/auth', () => ({ useAuth: () => ({ status: 'unauthenticated' }) }));

import type { TenantSite } from '@/core/tenantSite';
import { AssociationLandingPage } from '@/features/landing/pages/AssociationLandingPage';
import { LandingSettingsPanel } from '@/features/tenant/components/LandingSettingsPanel';

const tenant = '22222222-2222-4222-8222-222222222222';
afterEach(() => mock.request.mockReset());

const site = (landing: Partial<NonNullable<TenantSite['landing']>>): TenantSite => ({
  tenantId: tenant,
  subdomain: 'hoabinh',
  displayName: 'Hiệp hội Doanh nghiệp Hòa Bình',
  shortName: 'HHDN Hòa Bình',
  primaryColor: '#0055AA',
  secondaryColor: null,
  description: 'Kết nối doanh nghiệp tỉnh Hòa Bình.',
  websiteUrl: 'https://hhdn.example',
  contactEmail: 'lienhe@hhdn.example',
  contactPhone: '0218 000 000',
  addressText: 'TP Hòa Bình',
  landing: {
    tagline: 'Cùng nhau phát triển',
    showMemberCount: true,
    showPackages: true,
    showEvents: true,
    showNews: true,
    showFeaturedMembers: true,
    version: 1,
    isDefault: false,
    ...landing,
  },
});

const membershipData = {
  tenantId: tenant,
  activeMemberCount: 42,
  packages: [
    {
      packageId: 'p1',
      name: 'Gói Vàng',
      description: 'Dành cho doanh nghiệp vừa',
      price: 5000000,
      billingCycle: 'YEARLY',
      benefits: 'Ưu tiên sự kiện',
      limits: [
        { name: 'Yêu cầu kết nối B2B', unit: 'lượt', limit: 10, resetPeriod: 'MONTH' },
        { name: 'Câu hỏi trợ lý AI', unit: 'câu', limit: null, resetPeriod: 'MONTH' },
      ],
    },
  ],
  featuredMembers: [{ companyId: 'c1', displayName: 'Công ty An Phát', websiteUrl: null }],
};

const communityData = {
  tenantId: tenant,
  events: [
    {
      eventId: 'e1',
      title: 'Hội nghị xúc tiến',
      description: null,
      startsAt: '2026-11-01T02:00:00Z',
      endsAt: '2026-11-01T05:00:00Z',
      venueName: 'Trung tâm hội nghị',
      addressText: null,
      online: false,
      paymentRequired: true,
      registrationOpen: true,
    },
  ],
  articles: [
    {
      articleId: 'a1',
      title: 'Bản tin tháng 10',
      summary: 'Tổng hợp hoạt động',
      publishedAt: '2026-10-10T00:00:00Z',
    },
  ],
};

describe('association landing page', () => {
  it('renders every section from the association data and its own settings', async () => {
    mock.request.mockImplementation(async (path: string) =>
      path.startsWith('/company-membership') ? membershipData : communityData,
    );
    render(
      <MemoryRouter>
        <AssociationLandingPage site={site({})} />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Hiệp hội Doanh nghiệp Hòa Bình (HHDN Hòa Bình)',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Cùng nhau phát triển')).toBeInTheDocument();
    expect(await screen.findByText('42 doanh nghiệp hội viên đang hoạt động')).toBeInTheDocument();
    const packages = screen.getByRole('region', { name: 'Gói hội viên & quyền lợi' });
    expect(within(packages).getByText('Gói Vàng')).toBeInTheDocument();
    expect(within(packages).getByText('Yêu cầu kết nối B2B: 10 lượt/tháng')).toBeInTheDocument();
    expect(within(packages).getByText('Câu hỏi trợ lý AI: không giới hạn')).toBeInTheDocument();
    expect(await screen.findByText('Hội nghị xúc tiến')).toBeInTheDocument();
    expect(screen.getByText(/Có thu phí · Đang mở đăng ký/)).toBeInTheDocument();
    expect(screen.getByText('Bản tin tháng 10')).toBeInTheDocument();
    expect(screen.getByText('Công ty An Phát')).toBeInTheDocument();
    expect(screen.getByText('lienhe@hhdn.example')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Đăng ký gia nhập' })[0]).toHaveAttribute(
      'href',
      '/register',
    );
    const call = mock.request.mock.calls.find(([p]) => String(p).startsWith('/company-membership'));
    expect(call?.[0]).toBe(`/company-membership/api/public/tenants/${tenant}/landing`);
    expect(call?.[1]).toMatchObject({ query: { featuredLimit: 12 } });
    expect(call?.[1]).not.toHaveProperty('authenticated', true);
  });

  it('asks owner services only for the sections the association turned on', async () => {
    mock.request.mockResolvedValue({ tenantId: tenant, events: [], articles: [] });
    render(
      <MemoryRouter>
        <AssociationLandingPage
          site={site({
            showPackages: false,
            showMemberCount: false,
            showFeaturedMembers: false,
            showNews: false,
          })}
        />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Chưa có sự kiện công khai sắp diễn ra.')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Gói hội viên & quyền lợi' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Tin tức' })).not.toBeInTheDocument();
    expect(mock.request.mock.calls.some(([p]) => String(p).startsWith('/company-membership'))).toBe(
      false,
    );
    expect(mock.request.mock.calls[0]?.[1]).toMatchObject({ query: { events: 6, articles: 0 } });
  });
});

describe('association landing settings', () => {
  it('creates the association settings from the defaults, then saves with the current version', async () => {
    let saved = false;
    const defaults = {
      tagline: null,
      showMemberCount: false,
      showPackages: true,
      showEvents: true,
      showNews: true,
      showFeaturedMembers: true,
      version: 0,
      isDefault: true,
    };
    mock.request.mockImplementation(
      async (_path: string, options?: { method?: string; body?: Record<string, unknown> }) => {
        if (options?.method === 'PUT') {
          saved = true;
          return { ...options.body, version: 1, isDefault: false };
        }
        return saved
          ? { ...defaults, tagline: 'Mới', showMemberCount: true, version: 1, isDefault: false }
          : defaults;
      },
    );
    const user = userEvent.setup();
    render(<LandingSettingsPanel tenantId={tenant} />);
    expect(await screen.findByText(/Đang dùng cài đặt mặc định của nền tảng/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Câu giới thiệu ngắn/), 'Mới');
    await user.click(screen.getByRole('checkbox', { name: /Số hội viên đang hoạt động/ }));
    await user.click(screen.getByRole('button', { name: 'Lưu cài đặt' }));
    expect(await screen.findByText('Đã lưu cài đặt trang giới thiệu.')).toBeInTheDocument();
    await waitFor(() =>
      expect(mock.request.mock.calls.find(([, o]) => o?.method === 'PUT')?.[1]).toMatchObject({
        body: { tagline: 'Mới', showMemberCount: true, showPackages: true, expectedVersion: null },
      }),
    );
  });
});
