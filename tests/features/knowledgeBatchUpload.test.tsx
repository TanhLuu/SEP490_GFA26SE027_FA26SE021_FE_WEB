import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { KnowledgeBatchUpload } from '@/features/aiAssistant/components/KnowledgeBatchUpload';
const limits = {
  maxDocumentsPerTenant: 50,
  maxFileBytes: 10485760,
  maxPages: 100,
  charactersPerPage: 3000,
  allowedFileTypes: ['.txt', '.doc', '.docx'],
};
function setup(remaining = 50, upload = vi.fn().mockResolvedValue({})) {
  const refresh = vi.fn();
  render(
    <KnowledgeBatchUpload
      limits={limits}
      remaining={remaining}
      blocked={false}
      upload={upload}
      refresh={refresh}
      close={vi.fn()}
    />,
  );
  return { user: userEvent.setup({ applyAccept: false }), upload, refresh };
}
it('sends TXT and legacy DOC as separate sequential multipart requests with editable names', async () => {
  const { user, upload, refresh } = setup();
  const text = new File(['Nội dung'], 'quy-che.txt', { type: 'text/plain' });
  const word = new File(['test fixture'], 'ho-so.doc', { type: 'application/msword' });
  await user.upload(screen.getByLabelText('File tài liệu'), [text, word]);
  expect(screen.getByLabelText('Tên tài liệu 1')).toHaveValue('quy-che');
  await user.clear(screen.getByLabelText('Tên tài liệu 2'));
  await user.type(screen.getByLabelText('Tên tài liệu 2'), 'Hồ sơ hiệp hội');
  await user.click(screen.getByRole('button', { name: 'Tải lên' }));
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
  expect((upload.mock.calls[0]?.[0] as FormData).get('file')).toBe(text);
  expect((upload.mock.calls[1]?.[0] as FormData).get('title')).toBe('Hồ sơ hiệp hội');
  expect(await screen.findByText('Đã xử lý 2/2 tài liệu.')).toBeInTheDocument();
  expect(refresh).toHaveBeenCalledTimes(1);
});
it('blocks selections exceeding remaining stored slots before any request', async () => {
  const { user, upload } = setup(1);
  await user.upload(screen.getByLabelText('File tài liệu'), [
    new File(['a'], 'a.txt'),
    new File(['b'], 'b.txt'),
  ]);
  expect(await screen.findByText(/Chỉ còn chỗ cho 1 tài liệu/)).toBeInTheDocument();
  expect(upload).not.toHaveBeenCalled();
});
it('rejects a PDF or oversized file before sending any part of the selection', async () => {
  const { user, upload } = setup();
  await user.upload(screen.getByLabelText('File tài liệu'), [
    new File(['a'], 'valid.txt'),
    new File(['pdf'], 'not-allowed.pdf'),
  ]);
  expect(await screen.findByText(/Có tệp không đúng định dạng/)).toBeInTheDocument();
  expect(upload).not.toHaveBeenCalled();
});
it('keeps successful files and stops after a failed request to avoid duplicate blind retries', async () => {
  const upload = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline'));
  const { user, refresh } = setup(50, upload);
  await user.upload(screen.getByLabelText('File tài liệu'), [
    new File(['a'], 'a.txt'),
    new File(['b'], 'b.doc'),
    new File(['c'], 'c.docx'),
  ]);
  await user.click(screen.getByRole('button', { name: 'Tải lên' }));
  expect(await screen.findByText(/Đã dừng ở tệp gặp lỗi/)).toBeInTheDocument();
  expect(upload).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Đã xử lý 1/3 tài liệu.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled();
  expect(refresh).toHaveBeenCalledTimes(1);
});
