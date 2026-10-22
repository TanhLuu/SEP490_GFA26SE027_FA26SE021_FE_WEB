import { useState } from 'react';
import { render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as api from '@/core/api';
import {
  AudiencePicker,
  type AudienceChoice,
} from '@/features/community/components/AudiencePicker';
import {
  referenceLabel,
  useTenantCatalog,
  type TenantCatalog,
} from '@/features/community/model/useTenantCatalog';

const tenant = '22222222-2222-4222-8222-222222222222';
const active = {
  packageId: '55555555-5555-4555-8555-555555555555',
  name: 'Gói Vàng',
  code: 'GOLD',
  status: 'ACTIVE',
};
const inactive = {
  packageId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Gói cũ',
  code: 'OLD',
  status: 'INACTIVE',
};
const inactiveLabel = 'Gói cũ (OLD) – ngừng bán';
const catalog: TenantCatalog = { packages: [active, inactive], packagesError: null };
const existing: AudienceChoice = {
  audienceType: 'MEMBERSHIP_PACKAGE',
  audienceId: inactive.packageId.toUpperCase(),
  // A label remembered before the package was discontinued must not hide its current status.
  label: 'Gói cũ (OLD)',
};

function Editor({
  initial = [],
  data = catalog,
  onSave,
}: {
  initial?: AudienceChoice[];
  data?: TenantCatalog;
  onSave?: (choices: AudienceChoice[]) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <AudiencePicker
        legend="Người nhận"
        types={['ALL_MEMBERS', 'MEMBERSHIP_PACKAGE']}
        value={value}
        onChange={setValue}
        catalog={data}
      />
      <button onClick={() => onSave?.(value)}>Lưu đối tượng</button>
    </>
  );
}

describe('Community membership-package audiences', () => {
  it('loads every status across pages and resolves inactive names before remembered labels', async () => {
    const request = vi.spyOn(api, 'apiRequest');
    request.mockResolvedValueOnce({ items: [active], total: 2, page: 1, pageSize: 1 });
    request.mockResolvedValueOnce({ items: [inactive], total: 2, page: 2, pageSize: 1 });
    const { result } = renderHook(() => useTenantCatalog(tenant));
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toEqual(catalog);
    expect(request).toHaveBeenCalledTimes(2);
    for (const [index, call] of request.mock.calls.entries()) {
      expect(call[0]).toBe(
        `/company-membership/api/association/tenants/${tenant}/membership-packages`,
      );
      expect(call[1]).toMatchObject({
        authenticated: true,
        query: { page: index + 1, pageSize: 100 },
      });
      expect(call[1]?.query).not.toHaveProperty('status');
    }
    expect(
      referenceLabel(
        'MEMBERSHIP_PACKAGE',
        existing.audienceId,
        result.current.data,
        new Map([[inactive.packageId, existing.label]]),
      ),
    ).toBe(inactiveLabel);
    expect(referenceLabel('MEMBERSHIP_PACKAGE', active.packageId, result.current.data)).toBe(
      'Gói Vàng (GOLD)',
    );
  });

  it('offers only active packages for a new audience', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<Editor onSave={save} />);
    await user.selectOptions(screen.getByLabelText('Loại đối tượng'), 'MEMBERSHIP_PACKAGE');
    const select = screen.getByLabelText('Gói hội viên');
    expect(within(select).queryByRole('option', { name: /ngừng bán/ })).not.toBeInTheDocument();
    await user.selectOptions(select, active.packageId);
    await user.click(screen.getByRole('button', { name: 'Thêm' }));
    await user.click(screen.getByRole('button', { name: 'Lưu đối tượng' }));
    expect(save).toHaveBeenLastCalledWith([
      {
        audienceType: 'MEMBERSHIP_PACKAGE',
        audienceId: active.packageId,
        label: 'Gói Vàng (GOLD)',
      },
    ]);
  });

  it('keeps a preselected inactive package, but cannot select it again after removal', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    render(<Editor initial={[existing]} onSave={save} />);
    expect(screen.getByText(inactiveLabel)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lưu đối tượng' }));
    expect(save).toHaveBeenLastCalledWith([existing]);
    await user.click(screen.getByRole('button', { name: `Bỏ Gói hội viên ${inactiveLabel}` }));
    await user.selectOptions(screen.getByLabelText('Loại đối tượng'), 'MEMBERSHIP_PACKAGE');
    expect(
      within(screen.getByLabelText('Gói hội viên')).queryByRole('option', {
        name: /Gói cũ/,
      }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lưu đối tượng' }));
    expect(save).toHaveBeenLastCalledWith([]);
  });

  it('keeps lookup failures unavailable without exposing IDs or stale labels', async () => {
    vi.spyOn(api, 'apiRequest').mockRejectedValue(new Error('Lookup unavailable'));
    const { result } = renderHook(() => useTenantCatalog(tenant));
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data?.packagesError).toBeTruthy();
    const failedCatalog = result.current.data;
    expect(failedCatalog?.packages).toEqual([]);
    expect(referenceLabel('MEMBERSHIP_PACKAGE', inactive.packageId, failedCatalog)).toBe(
      'Không tải được danh sách gói hội viên.',
    );
    const user = userEvent.setup();
    render(<Editor initial={[existing]} data={failedCatalog ?? undefined} />);
    await user.selectOptions(screen.getByLabelText('Loại đối tượng'), 'MEMBERSHIP_PACKAGE');
    expect(screen.getByRole('status')).toHaveTextContent('Không tải được danh sách gói hội viên');
    expect(screen.queryByLabelText('Gói hội viên')).not.toBeInTheDocument();
    expect(screen.queryByText(existing.audienceId ?? '')).not.toBeInTheDocument();
    expect(screen.queryByText(existing.label, { exact: true })).not.toBeInTheDocument();
  });
});
