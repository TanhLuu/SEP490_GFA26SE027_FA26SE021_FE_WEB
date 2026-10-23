import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { PlanEditorDialog } from '@/features/platform/components/PlanEditorDialog';
import type { ImplementedCatalog } from '@/features/platform/model/contracts';

vi.mock('@/shared/hooks/useAsyncResource', () => ({
  useAsyncResource: () => ({ status: 'success', data: [], reload: vi.fn() }),
}));

const catalog: ImplementedCatalog = {
  features: [
    {
      code: 'AI_ACCESS',
      name: 'Trợ lý AI',
      description: 'Chatbox',
      unit: null,
      consumer: 'AI',
      requiresAiModels: true,
    },
    {
      code: 'ADVANCED_ANALYTICS',
      name: 'Phân tích nâng cao',
      description: 'Báo cáo và giải thích',
      unit: null,
      consumer: 'Insights',
      requiresAiModels: true,
    },
    {
      code: 'B2B_NETWORKING',
      name: 'Giao thương B2B',
      description: 'Matching',
      unit: null,
      consumer: 'B2B',
      requiresAiModels: true,
    },
  ],
  quotas: [
    {
      code: 'AI_QUESTIONS_PER_MEMBER_MONTH',
      name: 'Lượt chat',
      inputLabel: 'Lượt hỏi mỗi hội viên/tháng',
      featureCode: 'AI_ACCESS',
      required: true,
      unit: 'lượt',
      consumer: 'Company',
      description: '0 = tắt chat',
    },
    {
      code: 'AI_ANALYSES_PER_MONTH',
      name: 'Lượt giải thích',
      inputLabel: 'Lượt AI giải thích/tháng',
      featureCode: 'ADVANCED_ANALYTICS',
      required: true,
      unit: 'lượt',
      consumer: 'AI',
      description: '0 = tắt giải thích',
    },
  ],
  billingPeriods: [{ code: 'MONTHLY', name: 'Theo tháng' }],
};

it('shows each AI allowance under its own feature and keeps model selection for B2B', async () => {
  const user = userEvent.setup();
  render(
    <PlanEditorDialog
      plan={null}
      catalog={catalog}
      busy={false}
      onSave={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  await user.click(screen.getByRole('checkbox', { name: /Trợ lý AI/ }));
  expect(screen.getByLabelText(/Lượt hỏi mỗi hội viên/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/Lượt AI giải thích/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /Trợ lý AI/ }));
  await user.click(screen.getByRole('checkbox', { name: /Phân tích nâng cao/ }));
  expect(screen.getByLabelText(/Lượt AI giải thích/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/Lượt hỏi mỗi hội viên/)).not.toBeInTheDocument();
  await user.type(screen.getByLabelText(/Lượt AI giải thích/), '0');
  expect(screen.queryByText(/Model AI trong gói/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('checkbox', { name: /Giao thương B2B/ }));
  expect(screen.getByText(/Model AI trong gói/)).toBeInTheDocument();
});
