import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AuthExperience } from '@/features/auth/components/AuthExperience';
import { RegistrationGuidePage } from '@/features/auth/pages/RegistrationGuidePage';

test('registration explains the mobile flow and downloads the real APK without creating an account', () => {
  const request = vi.spyOn(globalThis, 'fetch');
  const { container } = render(
    <MemoryRouter>
      <AuthExperience>
        <RegistrationGuidePage />
      </AuthExperience>
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Đăng ký doanh nghiệp' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Tải ứng dụng Android' })).toHaveAttribute(
    'href',
    '/download/BizConnect.apk',
  );
  expect(screen.getByRole('link', { name: 'Đăng nhập trên Web' })).toHaveAttribute(
    'href',
    '/login',
  );
  expect(container.querySelector('form,input')).toBeNull();
  expect(request).not.toHaveBeenCalled();
  request.mockRestore();
});
