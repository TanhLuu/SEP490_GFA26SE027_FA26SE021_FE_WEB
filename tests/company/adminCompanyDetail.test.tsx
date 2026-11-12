import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AdminCompanyDetailPage } from '@/features/company/pages/AdminCompanyDetailPage';

const mocks = vi.hoisted(() => ({
  company: vi.fn(),
  owners: vi.fn(),
  cases: vi.fn(),
  profileChanges: vi.fn(),
}));
vi.mock('@/features/company/api/companyApi', async (original) => {
  const actual = await original<typeof import('@/features/company/api/companyApi')>();
  return {
    ...actual,
    adminCompanyApi: { ...actual.adminCompanyApi, ...mocks },
  };
});
vi.mock('@/features/directory', () => ({
  EntityName: ({ id }: { id?: string | null }) => <span>{id}</span>,
}));

const company = {
  companyId: 'company-a',
  legalName: 'Công ty TNHH An Bình',
  displayName: 'An Bình',
  taxId: '0123456789',
  email: 'contact@example.com',
  status: 'ACTIVE',
  verifiedAt: '2026-10-18T06:20:56Z',
  version: 3,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/companies/company-a']}>
      <Routes>
        <Route path="/admin/companies/:companyId" element={<AdminCompanyDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.owners.mockResolvedValue([]);
  mocks.cases.mockResolvedValue({ items: [] });
  mocks.profileChanges.mockResolvedValue([]);
});

test('WEB-COMPANY-010 [B] company page renders while loading and without memberships, then opens every tab', async () => {
  let resolve: (value: unknown) => void = () => {};
  mocks.company.mockReturnValue(new Promise((done) => (resolve = done)));
  renderPage();
  expect(screen.getByRole('heading', { name: 'Chi tiết doanh nghiệp' })).toBeTruthy();

  // The API leaves out `memberships` and `registrationId` for some companies.
  resolve({ profile: { company, industries: [] } });
  expect(await screen.findByRole('heading', { name: 'An Bình' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Đình chỉ doanh nghiệp' })).toBeTruthy();

  await userEvent.click(screen.getByRole('tab', { name: /Hiệp hội tham gia/ }));
  expect(
    await screen.findByText('Doanh nghiệp chưa tham gia hiệp hội nào trên nền tảng.'),
  ).toBeTruthy();
  await userEvent.click(screen.getByRole('tab', { name: 'Hồ sơ & xác minh' }));
  expect(await screen.findByRole('button', { name: 'Yêu cầu xác minh lại' })).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'Hồ sơ đăng ký' })).toBeNull();
});
