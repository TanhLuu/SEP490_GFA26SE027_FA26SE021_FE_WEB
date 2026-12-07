import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, test, vi } from 'vitest';
import { CompanyDirectory } from '@/features/company/components/AdminCompanyDirectory';

const companies = vi.hoisted(() => vi.fn());
vi.mock('@/features/company/api/companyApi', () => ({ adminCompanyApi: { companies } }));

test('company directory offers supported statuses and filters suspended companies', async () => {
  companies.mockResolvedValue({ items: [], total: 0 });
  render(
    <MemoryRouter>
      <CompanyDirectory />
    </MemoryRouter>,
  );
  const filter = screen.getByRole('combobox', { name: 'Trạng thái' });
  expect(
    within(filter)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value')),
  ).toEqual(['', 'ACTIVE', 'SUSPENDED']);
  expect(within(filter).queryByRole('option', { name: 'Đã vô hiệu hóa' })).not.toBeInTheDocument();

  await userEvent.selectOptions(filter, 'SUSPENDED');

  await waitFor(() =>
    expect(companies).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'SUSPENDED', page: 1 }),
      expect.any(AbortSignal),
    ),
  );
});
