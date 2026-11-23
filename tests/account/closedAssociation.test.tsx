import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test, vi } from 'vitest';
import { AccountLayout } from '@/features/account/pages/AccountLayout';

const mocks = vi.hoisted(() => ({
  myRegistrations: vi.fn(),
  getMyRegistration: vi.fn(),
  associationAvailability: vi.fn(),
}));

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    account: { id: 'a-1', email: 'aa@example.com', displayName: 'Quản trị', status: 'ACTIVE' },
    accessContext: { status: 'unresolved' },
  }),
}));
vi.mock('@/features/platform', () => ({ platformApi: mocks }));
vi.mock('@/features/account/components/AccountSummary', () => ({ AccountSummary: () => null }));

function mount() {
  render(
    <MemoryRouter initialEntries={['/account/sessions']}>
      <Routes>
        <Route path="/account/*" element={<AccountLayout />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('the administrator of a closed association is told why access ended', async () => {
  mocks.myRegistrations.mockResolvedValue({
    items: [{ associationRegistrationId: 'r-1', status: 'ESTABLISHED' }],
  });
  mocks.getMyRegistration.mockResolvedValue({
    legalName: 'Hiệp hội Doanh nghiệp Hòa Bình',
    shortName: null,
    approvedTenantId: 't-1',
    activation: null,
  });
  mocks.associationAvailability.mockResolvedValue({
    status: 'CLOSED',
    changedAt: '2026-11-15T07:00:00Z',
  });

  mount();

  expect(await screen.findByText('Hiệp hội đã đóng')).toBeInTheDocument();
  expect(screen.getByText(/Hiệp hội Doanh nghiệp Hòa Bình/)).toBeInTheDocument();
  expect(screen.queryByText('Chưa xác định được quyền truy cập')).not.toBeInTheDocument();
});

test('an account with no closed association keeps the generic notice', async () => {
  mocks.myRegistrations.mockResolvedValue({ items: [] });

  mount();

  expect(await screen.findByText('Chưa xác định được quyền truy cập')).toBeInTheDocument();
});
