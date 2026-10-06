import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/helpers/renderApp';
import { installIamServer } from '@tests/mocks/iamServer';

const RESET_TOKEN = 'A'.repeat(40) + '_-9';
const NEW_PASSWORD = 'Another#Pass2026';

describe('Password recovery', () => {
  it('confirms a forgot-password request with the same neutral message for any email', async () => {
    const server = installIamServer({
      'POST /iam/api/auth/forgot-password': () => ({ status: 202, body: { message: 'accepted' } }),
    });
    const { user } = renderApp('/forgot-password');

    await user.type(await screen.findByLabelText(/^Email/), 'Someone@Example.com');
    await user.click(screen.getByRole('button', { name: 'Gửi hướng dẫn' }));

    expect(await screen.findByText(/thuộc một tài khoản đủ điều kiện/)).toBeInTheDocument();
    expect(server.callsTo('POST /iam/api/auth/forgot-password')[0]?.body).toEqual({
      email: 'someone@example.com',
    });
  });

  it('takes the token from the email link, removes it from the URL and resets the password', async () => {
    const server = installIamServer({
      'POST /iam/api/auth/reset-password': () => ({ status: 204 }),
    });
    const { user, router } = renderApp(`/reset-password?token=${RESET_TOKEN}`);

    const passwordInput = await screen.findByLabelText(/^Mật khẩu mới/);
    expect(router.state.location.search).toBe('');
    expect(screen.queryByLabelText(/Mã đặt lại mật khẩu/)).not.toBeInTheDocument();

    await user.type(passwordInput, NEW_PASSWORD);
    await user.type(screen.getByLabelText(/Nhập lại mật khẩu mới/), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Đặt lại mật khẩu' }));

    expect(
      await screen.findByText('Mật khẩu đã được đặt lại. Vui lòng đăng nhập bằng mật khẩu mới.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(server.callsTo('POST /iam/api/auth/reset-password')[0]?.body).toEqual({
      token: RESET_TOKEN,
      newPassword: NEW_PASSWORD,
    });
  });
});
