import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@tests/helpers/renderApp';
import { installIamServer } from '@tests/mocks/iamServer';

const token = 'A'.repeat(43);
const verify = 'POST /iam/api/auth/verify-email';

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
});
