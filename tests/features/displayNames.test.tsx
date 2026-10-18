import userEvent from '@testing-library/user-event';
import { NamedRecordForm } from '@/features/directory/components/NamedRecordForm';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { apiRequest } from '@/core/api';
import { platformApi } from '@/features/platform';
import { createNameResolver } from '@/features/directory/model/displayNames';
import { EntityName, NamedRecordFacts } from '@/features/directory/components/DisplayNames';

vi.mock('@/core/auth', () => ({
  useAuth: () => ({
    accessContext: {
      status: 'resolved',
      scopeType: 'TENANT',
      scopeId: '11111111-1111-4111-8111-111111111111',
    },
  }),
}));
vi.mock('@/core/api', () => ({ apiRequest: vi.fn() }));
vi.mock('@/features/platform', () => ({
  platformApi: { associationColors: vi.fn(), tenantProfile: vi.fn() },
}));
const tenant = '11111111-1111-4111-8111-111111111111';
const company = '22222222-2222-4222-8222-222222222222';
const pkg = '33333333-3333-4333-8333-333333333333';
const scope = {
  accountId: 'own-account',
  accountName: 'Operator',
  scopeId: tenant,
  scopeType: 'TENANT',
};
beforeEach(() => vi.resetAllMocks());
describe('human readable references', () => {
  it('shows company and package names while never exposing reference IDs', async () => {
    render(
      <NamedRecordFacts
        value={{
          companyId: company,
          companyName: 'Minh Phát',
          packageId: pkg,
          packageName: 'Đối tác năm',
          tenantId: tenant,
        }}
        fields={{ companyId: 'Doanh nghiệp', packageId: 'Gói', tenantId: 'Hiệp hội' }}
      />,
    );
    expect(screen.getByText('Minh Phát')).toBeInTheDocument();
    expect(screen.getByText('Đối tác năm')).toBeInTheDocument();
    await screen.findByText('Chưa có tên hiệp hội');
    for (const id of [company, pkg, tenant]) expect(screen.queryByText(id)).not.toBeInTheDocument();
  });
  it('does not use an ID as a fallback name', async () => {
    render(<EntityName kind="company" id={company} name={company} />);
    await screen.findByText('Chưa có tên doanh nghiệp');
    expect(screen.queryByText(company)).not.toBeInTheDocument();
  });
  it('deduplicates lookups and destroys identity cache across account scopes', async () => {
    vi.mocked(platformApi.associationColors).mockResolvedValue({
      tenantId: tenant,
      primaryColor: null,
      secondaryColor: null,
      displayName: 'Hòa Bình',
    });
    const a = createNameResolver({ ...scope, scopeType: 'COMPANY' });
    expect(await Promise.all([a('tenant', tenant), a('tenant', tenant)])).toEqual([
      'Hòa Bình',
      'Hòa Bình',
    ]);
    expect(platformApi.associationColors).toHaveBeenCalledTimes(1);
    const b = createNameResolver({ ...scope, accountId: 'different', scopeType: 'COMPANY' });
    await b('tenant', tenant);
    expect(platformApi.associationColors).toHaveBeenCalledTimes(2);
  });
  it('does not call the SA account directory to resolve staff names', async () => {
    const resolve = createNameResolver(scope);
    expect(await resolve('account', 'another-account')).toBeNull();
    expect(await resolve('account', scope.accountId)).toBe('Operator');
    expect(apiRequest).not.toHaveBeenCalled();
  });
  it('loads company names from authorized membership pages and shares a batch across rows', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      items: [{ companyId: 'first', companyName: 'First' }],
      total: 2,
    });
    vi.mocked(apiRequest).mockResolvedValueOnce({
      items: [{ companyId: company, companyName: 'Minh Phát' }],
      total: 2,
    });
    const resolve = createNameResolver(scope);
    expect(await Promise.all([resolve('company', 'first'), resolve('company', company)])).toEqual([
      'First',
      'Minh Phát',
    ]);
    expect(apiRequest).toHaveBeenCalledTimes(2);
    expect(
      vi
        .mocked(apiRequest)
        .mock.calls.every(([path]) =>
          path.startsWith(`/company-membership/api/association/tenants/${tenant}/`),
        ),
    ).toBe(true);
  });
  it('resolves SA invoice payers through the admin company profile even without a tenant scope', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      profile: { company: { displayName: 'Biz1710', legalName: 'TanhBiz' } },
    });
    const resolve = createNameResolver({ ...scope, scopeType: 'PLATFORM', scopeId: null });
    expect(await Promise.all([resolve('company', company), resolve('company', company)])).toEqual([
      'Biz1710',
      'Biz1710',
    ]);
    expect(apiRequest).toHaveBeenCalledTimes(1);
    expect(apiRequest).toHaveBeenCalledWith(`/company-membership/api/admin/companies/${company}`, {
      authenticated: true,
    });
  });
  it('keeps AA payer lookup in its own association, including former members', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      items: [{ companyId: company, companyName: 'Doanh nghiệp đã rời', status: 'CANCELLED' }],
      total: 1,
    });
    expect(await createNameResolver(scope)('company', company)).toBe('Doanh nghiệp đã rời');
    expect(apiRequest).toHaveBeenCalledWith(
      `/company-membership/api/association/tenants/${tenant}/memberships`,
      { authenticated: true, query: { page: 1, pageSize: 100 } },
    );
  });
  it('uses the legal name if SA company display name is missing and respects lookup denial', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      profile: { company: { displayName: '', legalName: 'Tên pháp lý' } },
    });
    const resolve = createNameResolver({ ...scope, scopeType: 'PLATFORM', scopeId: null });
    expect(await resolve('company', company)).toBe('Tên pháp lý');
    vi.mocked(apiRequest).mockRejectedValueOnce(new Error('Forbidden'));
    expect(await resolve('company', 'another-company')).toBeNull();
    expect(apiRequest).toHaveBeenCalledTimes(2);
  });
  it('a forbidden or missing lookup never changes permissions or leaks its ID', async () => {
    vi.mocked(apiRequest).mockRejectedValue(new Error('Forbidden'));
    const resolve = createNameResolver(scope);
    expect(await resolve('package', pkg)).toBeNull();
    expect(apiRequest).toHaveBeenCalledTimes(1);
  });
});

it('selects a package by name and submits its original ID', async () => {
  vi.mocked(apiRequest).mockResolvedValue({
    items: [{ packageId: pkg, name: 'Đối tác năm', status: 'ACTIVE' }],
    total: 1,
  });
  const onSave = vi.fn();
  render(
    <NamedRecordForm
      fields={[{ key: 'proposedPackageId', label: 'Mã gói', kind: 'reference' }]}
      onSave={onSave}
    />,
  );
  const select = await screen.findByRole('combobox', { name: 'Gói đề xuất' });
  expect(screen.getByRole('option', { name: 'Đối tác năm' })).toBeInTheDocument();
  await userEvent.selectOptions(select, pkg);
  await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
  expect(onSave).toHaveBeenCalledWith({ proposedPackageId: pkg });
});
