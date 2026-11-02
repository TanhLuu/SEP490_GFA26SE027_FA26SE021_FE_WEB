import { StrictMode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '@/app/App';
import { registerAuthBridge } from '@/core/api/httpClient';
import { tenantHomeHref } from '@/core/tenantSite/tenantSite';

const mainModule = vi.hoisted(() => vi.fn());
vi.mock('@/app/ApplicationApp', () => {
  mainModule();
  return { default: () => <div>Main application</div> };
});

const bridge = {
  getAccessToken: vi.fn(() => null),
  refreshAccessToken: vi.fn(async () => null),
  onAuthenticationLost: vi.fn(),
};
const site = {
  tenantId: 'association-a',
  subdomain: '123',
  displayName: 'Hiệp hội Hòa Bình',
  shortName: 'HBBA',
  primaryColor: '#94C133',
  secondaryColor: '#BA3636',
  landing: {
    tagline: 'Kết nối doanh nghiệp',
    showMemberCount: true,
    showPackages: true,
    showEvents: true,
    showNews: true,
    showFeaturedMembers: true,
    version: 1,
    isDefault: false,
  },
};
const requests: { url: string; options?: RequestInit }[] = [];
const originalScrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
const scrolledSections: string[] = [];
beforeEach(() => {
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', vi.fn());
  requests.length = 0;
  scrolledSections.length = 0;
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(function (this: Element) {
      scrolledSections.push(this.id);
    }),
  });
  registerAuthBridge(bridge);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, options?: RequestInit) => {
      const url = String(input);
      requests.push({ url, options });
      let data: unknown;
      if (url.includes('/tenant-sites/123')) data = site;
      else if (url.includes('/legal-badge')) data = { verified: false };
      else if (url.includes('/company-membership/') && url.includes('/landing'))
        data = {
          tenantId: site.tenantId,
          activeMemberCount: 12,
          featuredMembers: [],
          packages: [
            {
              packageId: 'basic',
              name: 'Gói Cơ bản',
              description: 'Quyền lợi hội viên',
              price: 100000,
              billingCycle: 'MONTHLY',
              limits: [],
            },
          ],
        };
      else if (url.includes('/community-event/') && url.includes('/landing'))
        data = {
          tenantId: site.tenantId,
          articles: [],
          events: [],
        };
      else if (url.includes('/articles/article-a'))
        data = {
          articleId: 'article-a',
          tenantId: site.tenantId,
          title: 'Bản tin doanh nghiệp',
          body: 'Nội dung công khai của hiệp hội.',
          summary: null,
          media: [],
          bodyFormat: 'TEXT',
          status: 'PUBLISHED',
          visibility: 'PUBLIC',
          publishedAt: '2026-11-01T00:00:00Z',
        };
      else if (url.includes('/articles'))
        data = { items: [], page: 1, pageSize: 12, totalCount: 0 };
      else throw new Error(`Unexpected public request: ${url}`);
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
});
afterEach(() => {
  registerAuthBridge(null);
  vi.unstubAllGlobals();
  if (originalScrollIntoView)
    Object.defineProperty(Element.prototype, 'scrollIntoView', originalScrollIntoView);
  else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

function mount() {
  return render(
    <StrictMode>
      <App hostname="123.localhost" baseDomains={['localhost']} />
    </StrictMode>,
  );
}
function anonymousOnly() {
  expect(mainModule).not.toHaveBeenCalled();
  expect(bridge.getAccessToken).not.toHaveBeenCalled();
  expect(bridge.refreshAccessToken).not.toHaveBeenCalled();
  expect(bridge.onAuthenticationLost).not.toHaveBeenCalled();
  for (const { url, options } of requests) {
    expect(url).toContain('/api/public/');
    expect(new Headers(options?.headers).has('Authorization')).toBe(false);
    expect(options?.credentials).toBe('omit');
  }
}

test('WEB-PORTAL-001 public entry never initializes the application/session and reads each resource once in StrictMode', async () => {
  mount();
  // The first render also imports the lazy public application graph.
  await screen.findByRole('heading', { name: 'Gói Cơ bản' }, { timeout: 5000 });
  await waitFor(() => expect(requests).toHaveLength(4));
  expect(requests.filter(({ url }) => url.includes('/tenant-sites/'))).toHaveLength(1);
  expect(new Set(requests.map(({ url }) => url)).size).toBe(4);
  anonymousOnly();
  expect(screen.queryByRole('link', { name: /Đăng nhập|Đăng ký/ })).not.toBeInTheDocument();
  for (const link of screen.getAllByRole('link', { name: 'Về trang chính BizConnect' })) {
    expect(link).toHaveAttribute('href', '/');
  }
  expect(
    document.querySelector('a[href*="login"],a[href*="register"],a[href*="apply"]'),
  ).toBeNull();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Xem chi tiết gói: Gói Cơ bản' }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Chi tiết gói: Gói Cơ bản');
  await user.click(screen.getByRole('button', { name: 'Đóng chi tiết' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  anonymousOnly();
});

test.each(['/login', '/register', '/app', '/admin/users'])(
  'WEB-PORTAL-002 private path %s cannot mount authentication or workspace',
  async (path) => {
    window.history.replaceState(null, '', path);
    mount();
    expect(await screen.findByRole('link', { name: 'Về trang chính BizConnect' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await waitFor(() => expect(requests).toHaveLength(1));
    anonymousOnly();
  },
);

test('WEB-PORTAL-003 news keeps public navigation and a main-home action without authentication', async () => {
  window.history.replaceState(null, '', '/tin-tuc');
  mount();
  expect(await screen.findByRole('link', { name: 'Về trang chính BizConnect' })).toHaveAttribute(
    'href',
    '/',
  );
  await waitFor(() => expect(requests.some(({ url }) => url.includes('/articles'))).toBe(true));
  anonymousOnly();
  expect(screen.queryByRole('link', { name: /Đăng nhập|Đăng ký/ })).not.toBeInTheDocument();
});

test('WEB-PORTAL-004 unknown association never falls back to the main authentication page', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 404 }));
  mount();
  expect(await screen.findByText('Không tìm thấy trang hiệp hội')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Về trang chính BizConnect' })).toBeInTheDocument();
  anonymousOnly();
});

test('WEB-PORTAL-010 article detail reads public content and related news without authentication', async () => {
  window.history.replaceState(null, '', '/tin-tuc/article-a');
  mount();
  expect(await screen.findByRole('heading', { name: 'Bản tin doanh nghiệp' })).toBeInTheDocument();
  expect(screen.getByText('Nội dung công khai của hiệp hội.')).toBeInTheDocument();
  await waitFor(() => expect(requests).toHaveLength(3));
  anonymousOnly();
  expect(screen.getByRole('link', { name: 'Về trang chính BizConnect' })).toHaveAttribute(
    'href',
    '/',
  );
});

test.each(['/tin-tuc', '/tin-tuc/article-a'])(
  'WEB-PORTAL-011 %s retains the full association menu and navigates back to its public sections',
  async (path) => {
    window.history.replaceState(null, '', path);
    mount();
    const nav = within(await screen.findByRole('navigation', { name: 'Mục trang' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Giới thiệu',
      'Gói hội viên',
      'Sự kiện',
      'Tin tức',
      'Quy trình gia nhập',
      'Liên hệ',
    ]);
    expect(nav.getByRole('link', { name: 'Tin tức' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTitle(site.displayName)).toHaveTextContent(site.displayName);
    const user = userEvent.setup();
    for (const [name, id] of [
      ['Tin tức', 'news'],
      ['Gói hội viên', 'packages'],
      ['Sự kiện', 'events'],
      ['Quy trình gia nhập', 'join'],
      ['Liên hệ', 'contact'],
      ['Giới thiệu', 'about'],
    ]) {
      const link = within(screen.getByRole('navigation', { name: 'Mục trang' })).getByRole('link', {
        name,
      });
      expect(link).toHaveAttribute('href', `/#${id}`);
      await user.click(link);
      await waitFor(() => expect(scrolledSections).toContain(id));
      expect(window.location.pathname).toBe('/');
      expect(window.location.hash).toBe(`#${id}`);
      expect(
        within(screen.getByRole('navigation', { name: 'Mục trang' })).getByRole('link', { name }),
      ).toHaveAttribute('aria-current', 'location');
    }
    await user.click(
      within(screen.getByRole('navigation', { name: 'Mục trang' })).getByRole('link', {
        name: 'Tin tức',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Tin tức' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
    expect(window.location.hash).toBe('#news');
    expect(
      within(screen.getByRole('navigation', { name: 'Mục trang' })).getAllByRole('link'),
    ).toHaveLength(6);
    anonymousOnly();
  },
);

test('WEB-PORTAL-012 shared news menu respects association section visibility settings', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        ...site,
        landing: { ...site.landing, showPackages: false, showEvents: false, showNews: false },
      }),
      { status: 200 },
    ),
  );
  window.history.replaceState(null, '', '/tin-tuc');
  mount();
  const nav = within(await screen.findByRole('navigation', { name: 'Mục trang' }));
  expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Giới thiệu',
    'Quy trình gia nhập',
    'Liên hệ',
  ]);
  anonymousOnly();
});

test.each([
  ['http://123.localhost:5173/path?ignored=1#ignored', 'http://localhost:5173/'],
  ['https://hoabinh.bizconnect.vn:8443/login', 'https://bizconnect.vn:8443/'],
])(
  'WEB-PORTAL-005 central-home link preserves the base host, scheme and port for %s',
  (url, expected) => {
    expect(tenantHomeHref(null, ['localhost', 'bizconnect.vn'], new URL(url))).toBe(expected);
  },
);

test('WEB-PORTAL-006 main host retains its own application entry', async () => {
  render(<App hostname="localhost" baseDomains={['localhost']} />);
  expect(await screen.findByText('Main application')).toBeInTheDocument();
  expect(mainModule).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});
