import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { BusinessRegistrationForm } from '@/features/company/components/BusinessRegistrationForm';
const initial = {
  taxId: '0123456789',
  legalName: 'Công ty TNHH An Bình',
  displayName: 'An Bình',
  email: 'contact@example.com',
  phone: '0912345678',
  address: 'Hà Nội',
  foundedDate: '2020-01-01',
  description: 'Cung cấp giải pháp công nghệ',
  industries: [{ industryId: 'industry-a', name: 'Công nghệ thông tin' }],
};
test('WEB-COMPANY-004 [A] empty registration form blocks saving and shows field errors', async () => {
  const save = vi.fn();
  render(<BusinessRegistrationForm onSave={save} />);
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
  expect(save).not.toHaveBeenCalled();
  expect(screen.getAllByText('Vui lòng nhập thông tin.').length).toBeGreaterThan(0);
});
test('WEB-COMPANY-005 [N] valid registration sends selected industry IDs and normalized fields', async () => {
  const save = vi.fn();
  render(
    <BusinessRegistrationForm initial={{ ...initial, displayName: '  An Bình  ' }} onSave={save} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      displayName: 'An Bình',
      industryIds: ['industry-a'],
      taxId: '0123456789',
    }),
  );
});
