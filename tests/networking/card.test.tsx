import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { PersonalBusinessCard } from '@/features/networking/components/PersonalBusinessCard';
import type { AccessContext } from '@/core/auth/types';
import type { PersonalBusinessCardView } from '@/features/networking/model/contracts';

const mocks = vi.hoisted(() => ({
  personalCard: vi.fn(),
  access: { status: 'unresolved' } as AccessContext,
}));
vi.mock('@/core/auth', () => ({ useAuth: () => ({ accessContext: mocks.access }) }));
vi.mock('@/features/auth', () => ({ useQrDataUrl: () => 'data:image/png;base64,fixture' }));
vi.mock('@/features/networking/api/b2bApi', () => ({
  b2bOwnerApi: { personalCard: mocks.personalCard },
}));
const card: PersonalBusinessCardView = {
  qrData: 'bizconnect:company:v1:company-a',
  details: {
    companyId: 'company-a',
    companyDisplayName: 'Công ty An Bình',
    representativeName: 'Nguyễn An',
    legalName: 'Công ty TNHH An Bình',
    taxId: '0123456789',
    email: 'contact@example.com',
    phone: '0912345678',
    address: 'Hà Nội',
    foundedDate: '2020-01-02',
    description: 'Sản phẩm công nghệ',
    verified: true,
    industries: [{ industryId: 'industry-a', name: 'Công nghệ thông tin' }],
  },
};
beforeEach(() => {
  mocks.access = {
    status: 'resolved',
    role: 'BUSINESS_OWNER',
    scopeType: 'COMPANY',
    scopeId: 'company-a',
  };
  mocks.personalCard.mockResolvedValue(card);
});
test('WEB-B2B-001 [N] opens own full card only after clicking the button', async () => {
  render(<PersonalBusinessCard />);
  expect(mocks.personalCard).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Danh thiếp của tôi' }));
  expect(await screen.findByText('Công ty An Bình')).toBeVisible();
  expect(screen.getByText('Nguyễn An')).toBeVisible();
  expect(screen.getByText('Công nghệ thông tin')).toBeVisible();
  expect(screen.getByText('contact@example.com')).toBeVisible();
  expect(screen.getByRole('img', { name: 'Mã QR danh thiếp' })).toBeVisible();
  expect(screen.queryByText('Mã danh thiếp')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Đổi.*QR/ })).not.toBeInTheDocument();
});
test('WEB-B2B-002 [A] unresolved company cannot request own card', () => {
  mocks.access = { status: 'unresolved' };
  render(<PersonalBusinessCard />);
  expect(screen.getByRole('button', { name: 'Danh thiếp của tôi' })).toBeDisabled();
  expect(mocks.personalCard).not.toHaveBeenCalled();
});
test('WEB-B2B-003 [A] missing QR shows an explanation instead of a broken image', async () => {
  mocks.personalCard.mockResolvedValue({ ...card, qrData: '' });
  render(<PersonalBusinessCard />);
  await userEvent.click(screen.getByRole('button', { name: 'Danh thiếp của tôi' }));
  await waitFor(() =>
    expect(screen.getByText('Danh thiếp hiện không khả dụng để quét kết nối.')).toBeVisible(),
  );
  expect(screen.queryByRole('img', { name: 'Mã QR danh thiếp' })).not.toBeInTheDocument();
});
