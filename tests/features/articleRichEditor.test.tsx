import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ArticleRichEditor } from '@/features/community/components/ArticleRichEditor';
import { ArticleContent } from '@/features/community/components/ArticleContent';

function Editor({ initial = '', submit = () => {} }: { initial?: string; submit?: () => void }) {
  const [body, setBody] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <ArticleRichEditor value={body} onChange={setBody} onFormat={() => {}} />
      <ArticleContent body={body} format="MARKDOWN" />
    </form>
  );
}

const content = () => screen.getByRole('textbox', { name: /Nội dung/ }) as HTMLTextAreaElement;

describe('article toolbar', () => {
  it('creates a table with chosen dimensions and editable cells without submitting the article', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(<Editor initial="Tin mới" submit={submit} />);
    content().setSelectionRange(7, 7);
    await user.click(screen.getByRole('button', { name: 'Bảng' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm bảng' });
    await user.selectOptions(within(dialog).getByLabelText('Số cột'), '3');
    await user.selectOptions(within(dialog).getByLabelText('Số dòng nội dung'), '1');
    await user.type(within(dialog).getByLabelText('Tiêu đề cột 1'), 'Tên');
    await user.type(within(dialog).getByLabelText('Tiêu đề cột 2'), 'Số lượng');
    await user.type(within(dialog).getByLabelText('Tiêu đề cột 3'), 'Ghi chú');
    await user.type(within(dialog).getByLabelText('Dòng 1, cột 1'), 'Vé');
    await user.keyboard('{Enter}');
    expect(within(dialog).getByLabelText('Dòng 1, cột 2')).toHaveFocus();
    expect(submit).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText('Dòng 1, cột 2'), '10');
    await user.click(within(dialog).getByRole('button', { name: 'Chèn bảng' }));
    expect(content().value).toBe(
      'Tin mới\n\n| Tên | Số lượng | Ghi chú |\n| --- | --- | --- |\n| Vé | 10 |  |\n\n',
    );
    expect(screen.getByRole('columnheader', { name: 'Số lượng' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Vé' })).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
    expect(content()).toHaveFocus();
    expect(content().selectionStart).toBe(content().value.length);
  });

  it('edits an existing table and preserves the rest of the article', async () => {
    const user = userEvent.setup();
    render(<Editor initial={'Trước\n\n| Tên | Giá |\n| --- | --- |\n| Vé | 100 |\n\nSau'} />);
    await user.click(screen.getByRole('button', { name: 'Sửa bảng 1 (2 cột)' }));
    const dialog = screen.getByRole('dialog', { name: 'Sửa bảng' });
    await user.clear(within(dialog).getByLabelText('Dòng 1, cột 2'));
    await user.type(within(dialog).getByLabelText('Dòng 1, cột 2'), '200');
    await user.selectOptions(within(dialog).getByLabelText('Số dòng nội dung'), '2');
    await user.type(within(dialog).getByLabelText('Dòng 2, cột 1'), 'Quà');
    await user.click(within(dialog).getByRole('button', { name: 'Cập nhật bảng' }));
    expect(content().value).toBe(
      'Trước\n\n| Tên | Giá |\n| --- | --- |\n| Vé | 200 |\n| Quà |  |\n\nSau',
    );
    expect(screen.getAllByRole('table')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Sửa bảng 1 (2 cột)' }));
    await user.selectOptions(screen.getByLabelText('Số cột'), '1');
    await user.selectOptions(screen.getByLabelText('Số cột'), '2');
    expect(screen.getByLabelText('Dòng 1, cột 2')).toHaveValue('200');
    await user.selectOptions(screen.getByLabelText('Số cột'), '1');
    await user.click(screen.getByRole('button', { name: 'Cập nhật bảng' }));
    expect(content().value).toContain('| Tên |\n| --- |\n| Vé |\n| Quà |');
  });

  it('opens the table at the caret and cancels without changing anything', async () => {
    const user = userEvent.setup();
    const initial = '| Tên |\n| --- |\n| Vé |';
    render(<Editor initial={initial} />);
    content().setSelectionRange(initial.indexOf('Vé'), initial.indexOf('Vé'));
    await user.click(screen.getByRole('button', { name: 'Bảng' }));
    expect(screen.getByRole('dialog', { name: 'Sửa bảng' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Dòng 1, cột 1'), ' mới');
    await user.keyboard('{Escape}');
    expect(content().value).toBe(initial);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('prevents a cell delimiter from creating accidental extra columns', async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('button', { name: 'Bảng' }));
    await user.type(screen.getByLabelText('Dòng 1, cột 1'), 'A | B');
    await user.click(screen.getByRole('button', { name: 'Chèn bảng' }));
    expect(screen.getByRole('alert')).toHaveTextContent('không được chứa dấu |');
    expect(content().value).toBe('');
  });

  it('inserts a safe link at the saved text selection after using a dialog', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(<Editor initial="Xem chi tiết ở đây" submit={submit} />);
    content().setSelectionRange(4, 12);
    await user.click(screen.getByRole('button', { name: 'Liên kết' }));
    expect(screen.getByLabelText('Chữ hiển thị')).toHaveValue('chi tiết');
    await user.type(
      screen.getByRole('textbox', { name: 'Địa chỉ liên kết' }),
      'javascript:alert(1)',
    );
    await user.click(screen.getByRole('button', { name: 'Chèn liên kết' }));
    expect(screen.getByRole('alert')).toHaveTextContent('HTTPS');
    await user.clear(screen.getByRole('textbox', { name: 'Địa chỉ liên kết' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Địa chỉ liên kết' }),
      'https://example.com/info(1)',
    );
    await user.click(screen.getByRole('button', { name: 'Chèn liên kết' }));
    expect(content().value).toBe('Xem [chi tiết](https://example.com/info%281%29) ở đây');
    expect(screen.getByRole('link', { name: 'chi tiết' })).toHaveAttribute(
      'href',
      'https://example.com/info%281%29',
    );
    expect(submit).not.toHaveBeenCalled();
    expect(content()).toHaveFocus();
  });

  it('formats all selected list lines and toggles the list off', async () => {
    const user = userEvent.setup();
    render(<Editor initial={'Một\nHai\nBa'} />);
    content().setSelectionRange(0, 8);
    await user.click(screen.getByRole('button', { name: 'Danh sách' }));
    expect(content().value).toBe('- Một\n- Hai\nBa');
    await user.click(screen.getByRole('button', { name: 'Danh sách' }));
    expect(content().value).toBe('Một\nHai\nBa');
    await user.click(screen.getByRole('button', { name: 'Đánh số' }));
    expect(content().value).toBe('1. Một\n2. Hai\nBa');
  });

  it('selects the placeholder for immediate typing and supports keyboard shortcuts', async () => {
    const user = userEvent.setup();
    render(<Editor />);
    await user.click(screen.getByRole('button', { name: 'Đậm' }));
    expect(content()).toHaveFocus();
    expect(content().value.slice(content().selectionStart, content().selectionEnd)).toBe(
      'Nội dung',
    );
    await user.keyboard('Tin');
    expect(content().value).toBe('**Tin**');
    content().setSelectionRange(2, 5);
    await user.keyboard('{Control>}b{/Control}');
    expect(content().value).toBe('Tin');
    await user.keyboard('{Control>}i{/Control}');
    expect(content().value).toBe('*Tin*');
  });
});
