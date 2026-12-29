import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { errorText as invitationError } from '@/features/membership/model/invitationForm';
import { errorText as promotionError } from '@/features/membership/model/promotionForm';
import { ApplicationDetailPage } from '@/features/membership/pages/ApplicationDetailPage';

const mocks = vi.hoisted(() => ({ get: vi.fn(), act: vi.fn() }));
vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      role: 'ASSOCIATION_ADMIN',
      scopeType: 'TENANT',
      scopeId: 'tenant-a',
      permissions: [],
    },
  }),
}));
vi.mock('@/features/membership/api/membershipApi', () => ({ applicationApi: mocks }));
vi.mock('@/features/support', () => ({ ReportSupportProblem: () => null }));

// Company answers 409 TENANT_NOT_ACTIVE to every change while the platform plan is expired.
const refused = new AppError({ category: 'conflict', status: 409, code: 'TENANT_NOT_ACTIVE' });
const reason =
  'Hiệp hội đang tạm đình chỉ hoặc gói nền tảng đã hết hạn nên chưa làm được việc này.';

test('accepting a request with an expired platform plan names the plan, not changed data', async () => {
  mocks.get.mockResolvedValue({
    application: { applicationId: 'a1', companyId: 'c1', status: 'SUBMITTED', version: 2 },
    company: { companyId: 'c1', displayName: 'Biz1710', status: 'ACTIVE' },
    approvedBusinessRegistration: { status: 'APPROVED', documents: [] },
  });
  mocks.act.mockRejectedValue(refused);
  render(
    <MemoryRouter initialEntries={['/association/membership-applications/a1']}>
      <Routes>
        <Route
          path="/association/membership-applications/:id"
          element={<ApplicationDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Chấp nhận gia nhập' }));
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chấp nhận gia nhập' }),
  );

  expect(await screen.findByText(reason)).toBeInTheDocument();
  expect(mocks.act).toHaveBeenCalledOnce();
  expect(screen.queryByText(/đã thay đổi hoặc không còn phù hợp/)).not.toBeInTheDocument();
});

test('inviting and promotions show a sentence, never the server code', () => {
  for (const text of [invitationError, promotionError]) {
    expect(text(refused)).toBe(reason);
    expect(text(new AppError({ category: 'server', status: 500, code: 'SOMETHING_NEW' }))).toBe(
      'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
    );
  }
});
