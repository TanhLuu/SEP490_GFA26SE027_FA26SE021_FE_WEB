import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { LoginPage } from '@/features/auth/pages/LoginPage';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  establish: vi.fn(),
  beginChallenge: vi.fn(),
}));
vi.mock('@/core/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/auth')>()),
  useAuth: () => ({ signedOutReason: null }),
  useAuthSession: () => ({ establish: mocks.establish, beginChallenge: mocks.beginChallenge }),
}));
vi.mock('@/core/tenantSite', () => ({ useTenantSite: () => ({ status: 'platform' }) }));
vi.mock('@/features/auth/api/authApi', () => ({ authApi: { login: mocks.login } }));

beforeEach(() => vi.resetAllMocks());
function mount() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );
}
async function fill() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^Email/), 'Owner@Example.com');
  await user.type(screen.getByLabelText(/^Mật khẩu/), 'sample-login');
  return user;
}

test('WEB-AUTH-001 [A] empty login shows errors without calling IAM', async () => {
  mount();
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(screen.getByText('Vui lòng nhập email.')).toBeVisible();
  expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeVisible();
  expect(mocks.login).not.toHaveBeenCalled();
});
test('WEB-AUTH-002 [N] successful login normalizes email and establishes returned session', async () => {
  const pair = { sessionId: 'session-fixture' };
  mocks.login.mockResolvedValue({ kind: 'session', pair });
  mount();
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() => expect(mocks.establish).toHaveBeenCalledWith(pair));
  expect(mocks.login.mock.calls[0]?.[0]).toMatchObject({
    email: 'owner@example.com',
    password: 'sample-login',
  });
});
test('WEB-AUTH-003 [A] rejected credentials clear password and allow another attempt', async () => {
  mocks.login.mockRejectedValue(
    new AppError({ category: 'unauthorized', code: 'INVALID_CREDENTIALS' }),
  );
  mount();
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() => expect(screen.getByLabelText(/^Mật khẩu/)).toHaveValue(''));
  expect(screen.getByRole('alert')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();
  expect(mocks.establish).not.toHaveBeenCalled();
});
test('WEB-AUTH-004 [A] repeated submit while pending sends only one request', async () => {
  mocks.login.mockReturnValue(new Promise(() => {}));
  mount();
  await fill();
  const form = screen.getByRole('button', { name: 'Đăng nhập' }).closest('form');
  if (!form) throw new Error('Login form is missing');
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(mocks.login).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: /Đang đăng nhập/ })).toBeDisabled();
});
test('WEB-AUTH-005 [N] MFA challenge is handed off without establishing a session', async () => {
  const challenge = { kind: 'verify', challengeToken: 'test-challenge' };
  mocks.login.mockResolvedValue({ kind: 'challenge', challenge });
  mount();
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  await waitFor(() => expect(mocks.beginChallenge).toHaveBeenCalledWith(challenge));
  expect(mocks.establish).not.toHaveBeenCalled();
});
