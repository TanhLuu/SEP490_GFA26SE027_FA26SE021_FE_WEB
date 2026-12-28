import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AdminCompanyDetailPage } from '@/features/company/pages/AdminCompanyDetailPage';

const catalog = vi.hoisted(() => ({ activeDocumentTypes: vi.fn() }));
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
    catalogApi: { ...actual.catalogApi, ...catalog },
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
  catalog.activeDocumentTypes.mockResolvedValue([]);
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

test('WEB-COMPANY-011 [N] the company reverification request has the same layout as the association one', async () => {
  mocks.company.mockResolvedValue({ profile: { company, industries: [] } });
  renderPage();
  await userEvent.click(await screen.findByRole('tab', { name: 'Hồ sơ & xác minh' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Yêu cầu xác minh lại' }));

  const dialog = await screen.findByRole('dialog', { name: 'Yêu cầu doanh nghiệp xác minh lại' });
  expect(
    within(dialog).getByText(
      'Doanh nghiệp nhận thông báo và nộp lại các loại giấy tờ được chọn trước hạn.',
    ),
  ).toBeTruthy();
  expect(within(dialog).getByText('Giấy tờ cần nộp lại')).toBeTruthy();
  // The group of documents decides what follows the deadline; the administrator sets neither.
  expect(within(dialog).queryByRole('combobox')).toBeNull();
  expect(within(dialog).queryByRole('spinbutton')).toBeNull();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu' }));
  expect(await within(dialog).findByText('Vui lòng chọn từ 1 đến 10 loại giấy tờ.')).toBeTruthy();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  expect(screen.queryByRole('dialog', { name: 'Yêu cầu doanh nghiệp xác minh lại' })).toBeNull();
});

test('WEB-COMPANY-012 [N] one request holds one group of documents and says what follows it', async () => {
  catalog.activeDocumentTypes.mockResolvedValue([
    { code: 'LICENSE', name: 'Giấy phép kinh doanh', status: 'ACTIVE', isRequired: true },
    { code: 'OTHER', name: 'Giấy tờ khác', status: 'ACTIVE', isRequired: false },
  ]);
  mocks.company.mockResolvedValue({ profile: { company, industries: [] } });
  renderPage();
  await userEvent.click(await screen.findByRole('tab', { name: 'Hồ sơ & xác minh' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Yêu cầu xác minh lại' }));
  const dialog = await screen.findByRole('dialog', { name: 'Yêu cầu doanh nghiệp xác minh lại' });
  const other = await within(dialog).findByRole('checkbox', { name: 'Giấy tờ khác' });
  const license = within(dialog).getByRole('checkbox', { name: 'Giấy phép kinh doanh' });

  await userEvent.click(other);
  expect(license).toBeDisabled();
  expect(
    within(dialog).getByText(
      'Doanh nghiệp có 14 ngày để bổ sung giấy tờ. Không nộp hoặc bị từ chối sẽ không bị tạm đình chỉ.',
    ),
  ).toBeTruthy();
  await userEvent.click(other);
  await userEvent.click(license);
  expect(other).toBeDisabled();
  expect(
    within(dialog).getByText(
      'Doanh nghiệp có 14 ngày để nộp đầy đủ giấy tờ. Quá hạn hoặc bị từ chối, doanh nghiệp sẽ bị tạm đình chỉ.',
    ),
  ).toBeTruthy();
});
