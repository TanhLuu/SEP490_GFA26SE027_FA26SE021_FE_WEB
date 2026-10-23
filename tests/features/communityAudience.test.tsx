import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  AudiencePicker,
  type AudienceChoice,
} from '@/features/community/components/AudiencePicker';
import { type TenantCatalog } from '@/features/community/model/useTenantCatalog';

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
});
