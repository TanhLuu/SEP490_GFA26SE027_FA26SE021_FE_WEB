import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';

const mock = vi.hoisted(() => ({
  request: vi.fn(),
  download: vi.fn(),
  signedIn: false,
  business: false,
}));
vi.mock('@/core/api', () => ({
  apiRequest: mock.request,
  apiDownload: mock.download,
  platformTenantPath: (path: string) => '/platform-tenant' + path,
}));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    status: mock.signedIn ? 'authenticated' : 'unauthenticated',
    accessContext: mock.business
      ? { status: 'resolved', role: 'BUSINESS_OWNER', scopeType: 'COMPANY' }
      : { status: 'unresolved' },
  }),
}));

import type { TenantSite } from '@/core/tenantSite';
import { AssociationLandingPage } from '@/features/landing/pages/AssociationLandingPage';
import { LandingSettingsPanel } from '@/features/tenant/components/LandingSettingsPanel';
import type { PackagePromotionOffer } from '@/features/membership/model/promotionContracts';

const tenant = '22222222-2222-4222-8222-222222222222';
beforeEach(() => {
  mock.signedIn = false;
  mock.business = false;
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL() {
        return 'blob:public-news-image';
      }
      static revokeObjectURL() {}
    },
  );
  mock.download.mockResolvedValue({
    blob: new Blob(['png'], { type: 'image/png' }),
    fileName: 'cover.png',
  });
});
afterEach(() => {
  mock.request.mockReset();
  mock.download.mockReset();
  vi.unstubAllGlobals();
});

const site = (landing: Partial<NonNullable<TenantSite['landing']>>): TenantSite => ({
  tenantId: tenant,
  subdomain: 'hoabinh',
  displayName: 'Hiệp hội Doanh nghiệp Hòa Bình',
  shortName: 'HHDN Hòa Bình',
  primaryColor: '#0055AA',
  secondaryColor: null,
  description: 'Kết nối doanh nghiệp tỉnh Hòa Bình.',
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
  featuredMembers: [{ companyId: 'c1', displayName: 'Công ty An Phát' }],
  packages: [
    {
      packageId: 'p1',
      name: 'Gói Vàng',
      description: 'Dành cho doanh nghiệp vừa',
      price: 5000000,
      billingCycle: 'YEARLY',
      limits: [
        { name: 'Yêu cầu kết nối B2B', unit: 'lượt', limit: 10, resetPeriod: 'MONTH' },
        { name: 'Câu hỏi trợ lý AI', unit: 'câu', limit: null, resetPeriod: 'MONTH' },
      ],
    },
  ],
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
  it.each([false, true])(
    'routes authenticated visitors by Business access=%s without choosing an association',
    async (business) => {
      mock.signedIn = true;
      mock.business = business;
      render(
        <MemoryRouter>
          <AssociationLandingPage
            site={site({
              showPackages: false,
              showMemberCount: false,
              showFeaturedMembers: false,
              showNews: false,
              showEvents: false,
            })}
          />
        </MemoryRouter>,
      );
      const label = business ? 'Tìm hiệp hội để tham gia' : 'Vào ứng dụng';
      const links = screen.getAllByRole('link', { name: label });
      for (const link of links) {
        expect(link).toHaveAttribute(
          'href',
          business ? '/business/membership-applications/new' : '/app',
        );
      }
      expect(screen.queryByRole('link', { name: 'Đăng ký doanh nghiệp' })).not.toBeInTheDocument();
      await waitFor(() => expect(mock.request).not.toHaveBeenCalled());
    },
  );

  it('uses general Business signup without promising automatic association membership', async () => {
    render(
      <MemoryRouter>
        <AssociationLandingPage
          site={site({
            showPackages: false,
            showMemberCount: false,
            showFeaturedMembers: false,
            showNews: false,
            showEvents: false,
          })}
        />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole('link', { name: 'Đăng ký doanh nghiệp' });
    expect(links).toHaveLength(3);
    for (const link of links) expect(link).toHaveAttribute('href', '/register');
    expect(
      screen.queryByRole('link', { name: /Nộp hồ sơ Gia nhập|Đăng ký Gia nhập/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Tài khoản chưa gắn với hiệp hội nào/)).toBeInTheDocument();
    expect(screen.getByText(/quản trị nền tảng xét duyệt/)).toBeInTheDocument();
    expect(screen.getByText(/tự chọn hiệp hội trong danh sách/)).toBeInTheDocument();
    await waitFor(() => expect(mock.request).not.toHaveBeenCalled());
  });
  it.each([
    {
      label: 'mua mới',
      newPurchase: 1_000_000,
      renewal: null,
      expected: '4.000.000',
      condition: 'Chỉ áp dụng mua mới',
    },
    {
      label: 'gia hạn',
      newPurchase: null,
      renewal: 1_000_000,
      expected: '5.000.000',
      condition: 'Chỉ áp dụng gia hạn',
    },
    {
      label: 'cả hai',
      newPurchase: 1_000_000,
      renewal: 1_000_000,
      expected: '4.000.000',
      condition: 'Áp dụng mua mới và gia hạn',
    },
  ])(
    'shows the correct public price and conditions for $label',
    async ({ newPurchase, renewal, expected, condition }) => {
      const promotion: PackagePromotionOffer = {
        promotionId: 'offer',
        name: 'Ưu đãi chào mừng',
        discountType: 'PERCENT',
        discountValue: 20,
        maxDiscountAmount: null,
        endsAt: '2099-11-01T00:00:00Z',
        remainingRedemptions: 5,
        newPurchaseDiscount: newPurchase,
        renewalDiscount: renewal,
      };
      mock.request.mockResolvedValue({
        ...membershipData,
        packages: membershipData.packages.map((p) => ({ ...p, promotion })),
      });
      render(
        <MemoryRouter>
          <AssociationLandingPage site={site({ showNews: false, showEvents: false })} />
        </MemoryRouter>,
      );
      const packages = screen.getByRole('region', { name: 'Gói hội viên & quyền lợi' });
      expect(await within(packages).findByText('Ưu đãi chào mừng')).toBeInTheDocument();
      expect(
        within(packages).getByText(new RegExp(`${expected.replaceAll('.', '\\.')} đ`), {
          selector: 'p.text-h2',
        }),
      ).toBeInTheDocument();
      expect(within(packages).getByText(new RegExp(condition))).toBeInTheDocument();
      expect(within(packages).getByText(/Còn 5 lượt/)).toBeInTheDocument();
      if (newPurchase)
        expect(within(packages).getByText('5.000.000 đ', { selector: 's' })).toBeInTheDocument();
      else {
        expect(
          within(packages).queryByText('5.000.000 đ', { selector: 's' }),
        ).not.toBeInTheDocument();
        expect(
          within(packages).getByText('4.000.000 đ', { selector: 'strong' }),
        ).toBeInTheDocument();
      }
      const user = userEvent.setup();
      await user.click(
        within(packages).getByRole('button', { name: 'Xem chi tiết gói: Gói Vàng' }),
      );
      const dialog = screen.getByRole('dialog', { name: 'Chi tiết gói: Gói Vàng' });
      expect(
        within(dialog).getByText(new RegExp(`${expected.replaceAll('.', '\\.')} đ`), {
          selector: 'p.text-h2',
        }),
      ).toBeInTheDocument();
      expect(within(dialog).getByText(new RegExp(condition))).toBeInTheDocument();
      expect(within(dialog).getByText(/Còn 5 lượt/)).toBeInTheDocument();
      expect(mock.request.mock.calls[0]?.[1]).not.toHaveProperty('authenticated', true);
    },
  );

  it('opens all public package details without another request and restores focus on close', async () => {
    const first = membershipData.packages.at(0);
    if (!first) throw new Error('Expected public package fixture');
    const extra = [
      { name: 'Bài đăng B2B', unit: 'bài', limit: 5, resetPeriod: 'MONTH' },
      { name: 'Tham gia sự kiện', unit: 'sự kiện', limit: 2, resetPeriod: 'TERM' },
    ];
    mock.request.mockResolvedValue({
      ...membershipData,
      packages: [
        { ...first, limits: [...first.limits, ...extra] },
        {
          packageId: 'p2',
          name: 'Gói Tháng',
          description: null,
          price: null,
          billingCycle: 'MONTHLY',
          limits: [],
        },
      ],
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AssociationLandingPage site={site({ showNews: false, showEvents: false })} />
      </MemoryRouter>,
    );
    const open = await screen.findByRole('button', { name: 'Xem chi tiết gói: Gói Vàng' });
    expect(screen.queryByText('Tham gia sự kiện: 2 sự kiện/kỳ')).not.toBeInTheDocument();
    const reads = mock.request.mock.calls.length;
    await user.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Chi tiết gói: Gói Vàng' });
    expect(within(dialog).getByText('Dành cho doanh nghiệp vừa')).toBeInTheDocument();
    expect(within(dialog).getByText('Chu kỳ: Theo năm')).toBeInTheDocument();
    expect(within(dialog).getByText('Tham gia sự kiện: 2 sự kiện/kỳ')).toBeInTheDocument();
    expect(within(dialog).getByText('Câu hỏi trợ lý AI: không giới hạn')).toBeInTheDocument();
    expect(mock.request).toHaveBeenCalledTimes(reads);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(open).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết gói: Gói Tháng' }));
    const second = screen.getByRole('dialog', { name: 'Chi tiết gói: Gói Tháng' });
    expect(within(second).getByText('Chu kỳ: Theo tháng')).toBeInTheDocument();
    expect(within(second).getByText('Hiệp hội chưa công bố giá gói.')).toBeInTheDocument();
    expect(
      within(second).getByText('Hiệp hội chưa công bố quyền lợi và hạn mức của gói.'),
    ).toBeInTheDocument();
    expect(within(second).queryByText('Tham gia sự kiện: 2 sự kiện/kỳ')).not.toBeInTheDocument();
    await user.click(within(second).getByRole('button', { name: 'Đóng chi tiết' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the base price for old responses and explicit null promotions', async () => {
    mock.request.mockResolvedValue(membershipData);
    const { unmount } = render(
      <MemoryRouter>
        <AssociationLandingPage site={site({ showNews: false, showEvents: false })} />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/5\.000\.000 đ/, { selector: 'p.text-h2' })).toBeInTheDocument();
    expect(screen.queryByText(/Giá gốc/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kết thúc lúc/)).not.toBeInTheDocument();
    unmount();
    mock.request.mockResolvedValue({
      ...membershipData,
      packages: membershipData.packages.map((p) => ({ ...p, promotion: null })),
    });
    render(
      <MemoryRouter>
        <AssociationLandingPage site={site({ showNews: false, showEvents: false })} />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/5\.000\.000 đ/, { selector: 'p.text-h2' })).toBeInTheDocument();
    expect(screen.queryByText(/Giá gốc/)).not.toBeInTheDocument();
  });

  it('shows a cover and opens the full public article with its inline image without authentication', async () => {
    const cover = '11111111-1111-4111-8111-111111111111';
    const inline = '33333333-3333-4333-8333-333333333333';
    const publicRoot = `/community-event/api/public/tenants/${tenant}/articles/a1`;
    mock.request.mockImplementation(async (path: string) => {
      if (path === publicRoot)
        return {
          articleId: 'a1',
          tenantId: tenant,
          title: 'Bản tin tháng 10',
          summary: 'Tổng hợp hoạt động',
          body: `Nội dung đầy đủ của bản tin.\n![Ảnh trong bài](file:${inline})`,
          bodyFormat: 'MARKDOWN',
          coverObjectKey: cover,
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          category: null,
          media: [cover, inline].map((key) => ({
            articleMediaId: key,
            mediaType: 'IMAGE',
            fileName: 'Ảnh bản tin',
            objectKey: key,
            externalUrl: null,
            sortOrder: 0,
          })),
          publishedAt: '2026-10-10T00:00:00Z',
        };
      return {
        ...communityData,
        articles: communityData.articles.map((a) => ({ ...a, coverObjectKey: cover })),
      };
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AssociationLandingPage
          site={site({
            showPackages: false,
            showMemberCount: false,
            showFeaturedMembers: false,
            showEvents: false,
          })}
        />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('img', { name: 'Ảnh bìa: Bản tin tháng 10' }),
    ).toBeInTheDocument();
    expect(mock.download).toHaveBeenCalledWith(
      `${publicRoot}/files/${cover}`,
      expect.objectContaining({ authenticated: false }),
    );
    await user.click(screen.getByRole('button', { name: 'Đọc bài viết: Bản tin tháng 10' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bản tin tháng 10' });
    expect(await within(dialog).findByText('Nội dung đầy đủ của bản tin.')).toBeInTheDocument();
    expect(await within(dialog).findByRole('img', { name: 'Ảnh trong bài' })).toBeInTheDocument();
    expect(mock.request).toHaveBeenCalledWith(
      publicRoot,
      expect.objectContaining({ authenticated: false }),
    );
    expect(mock.download).toHaveBeenCalledWith(
      `${publicRoot}/files/${inline}`,
      expect.objectContaining({ authenticated: false }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bản tin tháng 10' }));
    expect(await screen.findByRole('dialog', { name: 'Bản tin tháng 10' })).toBeInTheDocument();
  });

  it('shows a retry when public news cannot be loaded instead of an empty section', async () => {
    let failed = true;
    mock.request.mockImplementation(async () => {
      if (failed) throw new AppError({ category: 'server', status: 503 });
      return communityData;
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AssociationLandingPage
          site={site({
            showPackages: false,
            showMemberCount: false,
            showFeaturedMembers: false,
            showEvents: false,
          })}
        />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Chưa tải được tin tức. Vui lòng thử lại.')).toBeInTheDocument();
    failed = false;
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(
      await screen.findByRole('button', { name: 'Đọc bài viết: Bản tin tháng 10' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Chưa tải được tin tức. Vui lòng thử lại.')).not.toBeInTheDocument();
  });

  it('explains when a listed article is no longer publicly readable', async () => {
    mock.request.mockImplementation(async (path: string) => {
      if (path.endsWith('/articles/a1')) throw new AppError({ category: 'not_found', status: 404 });
      return communityData;
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AssociationLandingPage
          site={site({
            showPackages: false,
            showMemberCount: false,
            showFeaturedMembers: false,
            showEvents: false,
          })}
        />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: 'Đọc bài viết: Bản tin tháng 10' }));
    expect(
      await screen.findByText('Bài viết không còn công khai hoặc đã được gỡ.'),
    ).toBeInTheDocument();
  });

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
