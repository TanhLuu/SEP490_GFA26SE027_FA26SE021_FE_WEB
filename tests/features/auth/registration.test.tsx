import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/helpers/renderApp';
import { problem } from '@tests/mocks/iamFixtures';
import { installIamServer } from '@tests/mocks/iamServer';

const STRONG_PASSWORD = 'Sample#Pass2026';

async function fillRegistration(user: ReturnType<typeof renderApp>['user'], email: string) {
  await user.type(screen.getByLabelText(/Họ và tên/), '  Trần Thị Bình  ');
  await user.type(screen.getByLabelText(/^Email/), email);
  await user.type(screen.getByLabelText(/^Mật khẩu/), STRONG_PASSWORD);
  await user.type(screen.getByLabelText(/Nhập lại mật khẩu/), STRONG_PASSWORD);
}

describe('Account registration', () => {
  it('blocks submission and explains each invalid field without calling IAM', async () => {
    const server = installIamServer();
    const { user } = renderApp('/register');

    await user.type(await screen.findByLabelText(/^Mật khẩu/), 'short');
    await user.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'different');
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    expect(screen.getByText('Vui lòng nhập họ và tên.')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập email.')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu chưa đáp ứng đủ yêu cầu bên dưới.')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu nhập lại không khớp.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Họ và tên/)).toHaveAttribute('aria-invalid', 'true');
    expect(server.requests).toHaveLength(0);
  });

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

  it('resends the verification link for the registered email without asking for a code', async () => {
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
      'POST /iam/api/auth/resend-verification': () => ({ status: 202 }),
    });
    const { user } = renderApp('/register');
    await fillRegistration(user, 'binh@example.com');
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await user.click(await screen.findByRole('button', { name: 'Gửi lại email xác thực' }));
    expect(await screen.findByText(/Nếu tài khoản đủ điều kiện/)).toBeInTheDocument();
    expect(server.callsTo('POST /iam/api/auth/resend-verification')[0]?.body).toEqual({
      email: 'binh@example.com',
    });
    expect(server.callsTo('POST /iam/api/auth/verify-email')).toHaveLength(0);
    expect(screen.getByRole('link', { name: 'Đến trang đăng nhập' })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('maps an IAM conflict onto the email field and keeps the entered values', async () => {
    installIamServer({
      'POST /iam/api/auth/register': () => problem(409, 'EMAIL_ALREADY_REGISTERED'),
    });
    const { user } = renderApp('/register');

    await fillRegistration(user, 'taken@example.com');
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    expect(await screen.findByText('Email này đã được sử dụng để đăng ký.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveValue('taken@example.com');
    expect(screen.getByLabelText(/Họ và tên/)).toHaveValue('  Trần Thị Bình  ');
  });
});
