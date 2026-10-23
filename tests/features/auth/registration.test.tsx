import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/helpers/renderApp';
import { installIamServer } from '@tests/mocks/iamServer';

const STRONG_PASSWORD = 'Sample#Pass2026';

async function fillRegistration(user: ReturnType<typeof renderApp>['user'], email: string) {
  await user.type(screen.getByLabelText(/Họ và tên/), '  Trần Thị Bình  ');
  await user.type(screen.getByLabelText(/^Email/), email);
  await user.type(screen.getByLabelText(/^Mật khẩu/), STRONG_PASSWORD);
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu/), STRONG_PASSWORD);
}

describe('Account registration', () => {
  it.each([false, true])(
    'registers Business without association fields on a portal=%s',
    async (portal) => {
      const server = installIamServer({
        'POST /iam/api/auth/register': () => ({
          status: 201,
          body: {
            accountId: 'a1',
            email: 'binh@example.com',
            displayName: 'Trần Thị Bình',
            status: 'PENDING_VERIFICATION',
          },
        }),
      });
      const { user } = renderApp('/register', {
        tenantSite: portal
          ? {
              status: 'resolved',
              site: {
                tenantId: '22222222-2222-4222-8222-222222222222',
                subdomain: 'hoabinh',
                displayName: 'Hiệp hội Hòa Bình',
                shortName: null,
                primaryColor: null,
                secondaryColor: null,
              },
            }
          : { status: 'none' },
      });

      await fillRegistration(user, '  Binh@Example.COM ');
      await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

      expect(await screen.findByText('Tài khoản đã được tạo')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Tôi đã có mã xác thực' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/^Mã xác thực/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Gửi lại email xác thực' })).toBeInTheDocument();
      const [request] = server.callsTo('POST /iam/api/auth/register');
      // confirmPassword is client-only: IAM rejects unknown JSON members.
      expect(request?.body).toEqual({
        email: 'binh@example.com',
        password: STRONG_PASSWORD,
        displayName: 'Trần Thị Bình',
        phone: null,
      });
    },
  );
});
