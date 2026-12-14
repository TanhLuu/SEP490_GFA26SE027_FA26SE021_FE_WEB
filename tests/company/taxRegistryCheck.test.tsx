import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { TaxRegistryCheck } from '@/features/company/components/TaxRegistryCheck';
import { AppError } from '@/core/errors';

const mocks = vi.hoisted(() => ({ taxRegistry: vi.fn() }));
vi.mock('@/features/company/api/companyApi', async (original) => {
  const actual = await original<typeof import('@/features/company/api/companyApi')>();
  return { ...actual, adminCompanyApi: { ...actual.adminCompanyApi, ...mocks } };
});

const fpt = {
  taxId: '0101248141',
  found: true,
  record: {
    taxId: '0101248141',
    name: 'CÔNG TY CỔ PHẦN FPT',
    address: 'Số 10 phố Phạm Văn Bạch, Phường Cầu Giấy, TP Hà Nội',
    status: 'NNT đang hoạt động',
    updatedAt: '2026-11-26T11:19:35Z',
  },
};

beforeEach(() => mocks.taxRegistry.mockReset());

test('WEB-COMPANY-004 [B] the authority record is only fetched on request and compared with the declared name', async () => {
  mocks.taxRegistry.mockResolvedValue(fpt);
  render(<TaxRegistryCheck taxId="0101248141" legalName="Công ty Cổ phần FPT" address="Hà Nội" />);
  expect(mocks.taxRegistry).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu MST' }));

  expect(await screen.findByText('Cơ quan thuế: CÔNG TY CỔ PHẦN FPT')).toBeInTheDocument();
  expect(screen.getByText('Khớp')).toBeInTheDocument();
  expect(screen.getByText('NNT đang hoạt động')).toBeInTheDocument();
  expect(mocks.taxRegistry).toHaveBeenCalledWith('0101248141', expect.any(AbortSignal));
});

test('WEB-COMPANY-005 [B] a different name, an unknown tax ID and an unavailable registry are shown, never blocking', async () => {
  mocks.taxRegistry.mockResolvedValueOnce(fpt);
  const { unmount } = render(
    <TaxRegistryCheck taxId="0101248141" legalName="Công ty TNHH Khác" address="" />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu MST' }));
  expect(await screen.findByText('Khác')).toBeInTheDocument();
  unmount();

  mocks.taxRegistry.mockResolvedValueOnce({ taxId: '0123456789', found: false, record: null });
  const second = render(<TaxRegistryCheck taxId="0123456789" legalName="An Bình" />);
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu MST' }));
  expect(await screen.findByText(/Không tìm thấy mã số thuế này/)).toBeInTheDocument();
  second.unmount();

  mocks.taxRegistry.mockRejectedValueOnce(
    new AppError({ category: 'server', code: 'TAX_REGISTRY_UNAVAILABLE', status: 503 }),
  );
  render(<TaxRegistryCheck taxId="0101248141" legalName="FPT" />);
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu MST' }));
  expect(await screen.findByText(/Chưa tra cứu được lúc này/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tra cứu lại' })).toBeEnabled();
});
