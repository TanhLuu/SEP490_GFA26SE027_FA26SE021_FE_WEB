import { render, screen, fireEvent, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { AssistantDocumentControl } from '@/features/aiAssistant/components/AssistantDocumentControl';

const documents = [
  { documentId: 'a', title: 'Quy chế A', sourceVersion: 1 },
  { documentId: 'b', title: 'Báo cáo B', sourceVersion: 2 },
];
function mount(selected: string[] | null = null) {
  const apply = vi.fn().mockResolvedValue(true);
  render(
    <AssistantDocumentControl
      documents={documents}
      selected={selected}
      loading={false}
      failed={false}
      disabled={false}
      onRefresh={() => {}}
      onApply={apply}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: selected ? /Đã chọn/ : /Tất cả tài liệu/ }));
  return apply;
}

test('selection draft supports none, single and all without applying an empty scope', async () => {
  const apply = mount();
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Bỏ chọn tất cả' }));
  expect(dialog.getByRole('button', { name: 'Áp dụng' })).toBeDisabled();
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('checkbox', { name: /Quy chế A/ }));
  fireEvent.click(dialog.getByRole('button', { name: 'Áp dụng' }));
  expect(apply).toHaveBeenCalledWith(['a']);
});

test('choose all clears explicit selection; cancel never applies the draft', () => {
  const apply = mount(['a']);
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Chọn tất cả' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Hủy' }));
  expect(apply).not.toHaveBeenCalled();
});

test('choose all submits null so the server resolves current permitted documents', () => {
  const apply = mount(['a']);
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button', { name: 'Chọn tất cả' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Áp dụng' }));
  expect(apply).toHaveBeenCalledWith(null);
});
