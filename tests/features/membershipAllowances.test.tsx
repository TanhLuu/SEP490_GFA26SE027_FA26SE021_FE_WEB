import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MembershipPackageEditorDialog } from '@/features/membership/components/MembershipPackageEditorDialog';
import type { AllowanceField } from '@/features/membership/model/allowanceContracts';

vi.mock('@/shared/hooks/useResource', () => ({
  useResource: () => ({ data: { maxQuestionsPerMemberMonth: 5 } }),
}));

const fields: AllowanceField[] = [
  { fieldName: 'maxOpenBusinessNeeds', name: 'Bài B2B đang mở' },
  { fieldName: 'connectionRequestsPerMonth', name: 'Yêu cầu kết nối mỗi tháng' },
  { fieldName: 'meetingRequestsPerMonth', name: 'Yêu cầu lịch hẹn mỗi tháng' },
  { fieldName: 'aiQuestionsPerMonth', name: 'Câu hỏi AI mỗi tháng' },
].map((field) => ({
  ...field,
  unit: 'lượt',
  description: 'Mô tả từ API.',
  hint: 'Hướng dẫn từ API.',
})) as AllowanceField[];

it('edits four explicit allowances, keeps zero distinct from blank, and rejects values above the SaaS ceiling', async () => {
  const save = vi.fn();
  render(
    <MembershipPackageEditorDialog
      tenantId="association"
      open
      fields={fields}
      editing={{
        name: 'Gói thử',
        code: 'GOI',
        price: 10000,
        billingCycle: 'MONTHLY',
        maxOpenBusinessNeeds: 0,
        connectionRequestsPerMonth: 2,
        meetingRequestsPerMonth: null,
        aiQuestionsPerMonth: null,
      }}
      onClose={() => {}}
      onSave={save}
    />,
  );
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Bài B2B đang mở')).toHaveValue(0);
  expect(screen.getByLabelText('Yêu cầu lịch hẹn mỗi tháng')).toHaveValue(null);
  fireEvent.change(screen.getByLabelText('Câu hỏi AI mỗi tháng'), { target: { value: '6' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(
    await screen.findByText('Lượt hỏi AI không được vượt 5 theo gói của hiệp hội.'),
  ).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Câu hỏi AI mỗi tháng'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    maxOpenBusinessNeeds: 0,
    connectionRequestsPerMonth: 2,
    meetingRequestsPerMonth: null,
    aiQuestionsPerMonth: null,
  });
  expect(save.mock.calls[0]?.[0]).not.toHaveProperty('benefitLimits');
});

it('does not allow publishing a package when the descriptor contract is unavailable', () => {
  render(
    <MembershipPackageEditorDialog
      tenantId="association"
      open
      fields={[]}
      editing={null}
      onClose={() => {}}
      onSave={vi.fn()}
    />,
  );
  expect(screen.getByRole('button', { name: 'Tạo gói hội viên' })).toBeDisabled();
  expect(
    screen.getByText('Chưa tải được cấu hình hạn mức. Vui lòng đóng và mở lại sau.'),
  ).toBeInTheDocument();
});

it('preserves purchased limits when metadata arrives after the editor has opened', async () => {
  const save = vi.fn();
  const props = {
    tenantId: 'association',
    open: true,
    editing: {
      name: 'Gói thử',
      code: 'GOI',
      price: 10000,
      billingCycle: 'MONTHLY',
      maxOpenBusinessNeeds: 2,
      connectionRequestsPerMonth: 3,
      meetingRequestsPerMonth: 4,
      aiQuestionsPerMonth: 5,
    },
    onClose: () => {},
    onSave: save,
  };
  const view = render(<MembershipPackageEditorDialog {...props} fields={[]} />);
  view.rerender(<MembershipPackageEditorDialog {...props} fields={fields} />);
  expect(screen.getByLabelText('Bài B2B đang mở')).toHaveValue(2);
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    maxOpenBusinessNeeds: 2,
    connectionRequestsPerMonth: 3,
    meetingRequestsPerMonth: 4,
    aiQuestionsPerMonth: 5,
  });
});
