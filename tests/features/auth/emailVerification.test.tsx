import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/helpers/renderApp';
import { problem } from '@tests/mocks/iamFixtures';
import { installIamServer } from '@tests/mocks/iamServer';

const token = 'A'.repeat(43);
const verify = 'POST /iam/api/auth/verify-email';
const resend = 'POST /iam/api/auth/resend-verification';

describe('Email verification by link', () => {
  it('removes the token from the address bar and verifies only after explicit confirmation', async () => {
    const server = installIamServer({ [verify]: () => ({ status: 204 }) });
    const { user, router } = renderApp('/verify-email?token=' + token + '&source=email');
    const button = await screen.findByRole('button', { name: 'Xác thực email' });
    await waitFor(() => expect(router.state.location.search).toBe('?source=email'));
    expect(screen.queryByLabelText(/^Mã xác thực/)).not.toBeInTheDocument();
    expect(server.callsTo(verify)).toHaveLength(0);
    expect(
      screen.queryByRole('button', { name: 'Gửi lại email xác thực' }),
    ).not.toBeInTheDocument();
    await user.click(button);
    expect(
      await screen.findByRole('heading', { name: 'Email đã được xác thực' }),
    ).toBeInTheDocument();
    expect(server.callsTo(verify)[0]?.body).toEqual({ token });
    expect(server.callsTo(verify)[0]?.authorization).toBeNull();
    expect(screen.getByRole('link', { name: 'Đăng nhập ngay' })).toHaveAttribute('href', '/login');
    expect(
      screen.queryByRole('button', { name: 'Gửi lại email xác thực' }),
    ).not.toBeInTheDocument();
  });

  it.each(['/verify-email', '/verify-email?token=invalid'])(
    'offers a new email without manual token entry at %s',
    async (path) => {
      const server = installIamServer({ [resend]: () => ({ status: 202 }) });
      const { user } = renderApp(path);
      await screen.findByRole('heading', { name: 'Xác thực email' });
      expect(screen.queryByLabelText(/^Mã xác thực/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xác thực email' })).not.toBeInTheDocument();
      await user.type(screen.getByLabelText(/^Email đăng ký/), 'Business@Example.test');
      await user.click(screen.getByRole('button', { name: 'Gửi lại email xác thực' }));
      expect(await screen.findByText(/Nếu tài khoản đủ điều kiện/)).toBeInTheDocument();
      expect(server.callsTo(resend)[0]?.body).toEqual({ email: 'business@example.test' });
      expect(server.callsTo(verify)).toHaveLength(0);
    },
  );

  it('handles an expired, consumed or rejected link without exposing token entry or replaying verification', async () => {
    const server = installIamServer({
      [verify]: () => problem(400, 'INVALID_ACTION_TOKEN'),
      [resend]: () => ({ status: 202 }),
    });
    const { user } = renderApp('/verify-email?token=' + token);
    await user.click(await screen.findByRole('button', { name: 'Xác thực email' }));
    expect(await screen.findByText('Liên kết xác thực không còn hợp lệ')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác thực email' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Mã xác thực/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Email đăng ký/), 'business@example.test');
    await user.click(screen.getByRole('button', { name: 'Gửi lại email xác thực' }));
    expect(await screen.findByText(/Nếu tài khoản đủ điều kiện/)).toBeInTheDocument();
    expect(server.callsTo(verify)).toHaveLength(1);
    expect(server.callsTo(resend)).toHaveLength(1);
  });

  it('keeps a temporary verification failure recoverable without automatic replay', async () => {
    const server = installIamServer({ [verify]: () => problem(503, 'DEPENDENCY_UNAVAILABLE') });
    const { user } = renderApp('/verify-email?token=' + token);
    await user.click(await screen.findByRole('button', { name: 'Xác thực email' }));
    expect(await screen.findByText('Chưa thể xác thực email')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác thực email' })).toBeEnabled();
    expect(server.callsTo(verify)).toHaveLength(1);
    server.on(verify, () => ({ status: 204 }));
    await user.click(screen.getByRole('button', { name: 'Xác thực email' }));
    expect(
      await screen.findByRole('heading', { name: 'Email đã được xác thực' }),
    ).toBeInTheDocument();
    expect(server.callsTo(verify)).toHaveLength(2);
  });
});
