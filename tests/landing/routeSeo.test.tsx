import { render, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { expect, test } from 'vitest';
import { PageSeo } from '@/core/seo/PageSeo';
import { RouteMetadata } from '@/app/router/RouteMetadata';
import { authGuestRoutes, authPublicRoutes } from '@/features/auth/routes';
import { paymentReturnRoutes } from '@/features/payment/routes';
import { companyPublicRoutes } from '@/features/company/routes';

/** The real route handles, with placeholder pages: only the metadata wiring is under test. */
const stub = (route: RouteObject, element = <p>{route.path}</p>): RouteObject => ({
  path: route.path,
  handle: route.handle,
  element,
});

function open(path: string) {
  const companyRoute = companyPublicRoutes.find((route) => route.path === '/public/companies/:id');
  if (!companyRoute) throw new Error('Public company route is missing');
  const router = createMemoryRouter(
    [
      {
        element: <RouteMetadata />,
        children: [
          ...[...authGuestRoutes, ...authPublicRoutes, ...paymentReturnRoutes].map((route) =>
            stub(route),
          ),
          stub(
            companyRoute,
            <PageSeo title="Công ty A | BizConnect" description="Giới thiệu công ty A" />,
          ),
          { path: 'association/*', element: <p>Khu vực hiệp hội</p> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');

test.each([
  ['/register', 'Đăng ký doanh nghiệp | BizConnect'],
  ['/login', 'Đăng nhập | BizConnect'],
  ['/login/mfa', 'Xác thực hai lớp | BizConnect'],
  ['/forgot-password', 'Quên mật khẩu | BizConnect'],
  ['/reset-password', 'Đặt lại mật khẩu | BizConnect'],
  ['/verify-email', 'Xác minh email | BizConnect'],
  ['/payment/return', 'Kết quả thanh toán | BizConnect'],
])('guest page %s has its own title and is never indexed', async (path, title) => {
  open(path);
  await waitFor(() => expect(document.title).toBe(title));
  expect(robots()).toBe('noindex, follow');
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${window.location.origin}${path}`,
  );
});

test('signed-in areas keep a neutral, unindexed title', async () => {
  open('/association/dashboard');
  await waitFor(() => expect(document.title).toBe('BizConnect'));
  expect(robots()).toBe('noindex, follow');
});

test('a public company page keeps the metadata it sets itself', async () => {
  open('/public/companies/company-a');
  await waitFor(() => expect(document.title).toBe('Công ty A | BizConnect'));
  expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute(
    'content',
    'Giới thiệu công ty A',
  );
});
