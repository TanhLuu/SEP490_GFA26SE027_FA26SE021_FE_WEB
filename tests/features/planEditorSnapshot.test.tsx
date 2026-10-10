import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { PlanEditorDialog } from '@/features/platform/components/PlanEditorDialog';
import type { AdminPlan, ImplementedCatalog } from '@/features/platform/model/contracts';

it('keeps the original version and entered price when a failed save refetches a newer configuration', async () => {
  const user = userEvent.setup();
  const catalog: ImplementedCatalog = {
    features: [],
    quotas: [],
    billingPeriods: [{ code: 'YEARLY', name: 'Theo năm' }],
  };
  const plan: AdminPlan = {
    planId: 'plan',
    code: 'PLAN',
    name: 'Gói năm',
    description: null,
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00Z',
    configuration: {
      planVersionId: 'original-version',
      planId: 'plan',
      versionNo: 1,
      priceAmount: 100000,
      billingPeriod: 'YEARLY',
      effectiveFrom: '2026-01-01T00:00:00Z',
      effectiveTo: null,
      createdAt: '2026-01-01T00:00:00Z',
      features: [],
      quotas: [],
    },
  };
  const originalConfiguration = plan.configuration;
  if (!originalConfiguration) throw new Error('Test fixture requires a configuration');
  const save = vi.fn(async () => undefined);
  const props = { catalog, busy: false, onSave: save, onCancel: vi.fn() };
  const view = render(<PlanEditorDialog {...props} plan={plan} />);
  await user.clear(screen.getByLabelText(/^Giá/));
  await user.type(screen.getByLabelText(/^Giá/), '250000');
  await user.click(screen.getByRole('button', { name: 'Lưu gói' }));
  view.rerender(
    <PlanEditorDialog
      {...props}
      plan={{
        ...plan,
        configuration: {
          ...originalConfiguration,
          planVersionId: 'refetched-version',
          versionNo: 2,
          priceAmount: 700000,
        },
      }}
    />,
  );
  expect(screen.getByLabelText(/^Giá/)).toHaveValue(250000);
  expect(screen.getByLabelText('Chu kỳ sử dụng')).toHaveValue('YEARLY');
  await user.click(screen.getByRole('button', { name: 'Lưu gói' }));
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      configuration: expect.objectContaining({
        expectedPlanVersionId: 'original-version',
        priceAmount: 250000,
      }),
    }),
  );
});
