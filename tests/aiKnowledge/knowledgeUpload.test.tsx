import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors/AppError';
import { KnowledgeBatchUpload } from '@/features/aiKnowledge/components/KnowledgeBatchUpload';

describe('Knowledge upload', () => {
  it('refuses a file with an encoding error and still uploads the others', async () => {
    const upload = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(
        new AppError({
          category: 'validation',
          status: 422,
          code: 'AI_DOCUMENT_INVALID_ENCODING',
        }),
      )
      .mockResolvedValueOnce({});
    const refresh = vi.fn();
    const finished = vi.fn();
    const close = vi.fn();
    render(
      <KnowledgeBatchUpload
        limits={{
          maxFileBytes: 10000,
          maxDocumentsPerTenant: 5,
          allowedFileTypes: ['.txt'],
          maxPages: 25,
          charactersPerPage: 2500,
        }}
        remaining={5}
        blocked={false}
        upload={upload}
        refresh={refresh}
        finished={finished}
        close={close}
      />,
    );
    fireEvent.change(screen.getByLabelText('Tệp tài liệu'), {
      target: {
        files: [
          new File(['The annual fee is required.'], 'Policy.txt'),
          new File([new Uint8Array([128])], 'Broken.txt'),
          new File(['Hướng dẫn gia nhập.'], 'Hướng dẫn.txt'),
        ],
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    await screen.findByText(/Đã tải lên 2\/3 tài liệu/);
    expect(screen.getByText(/Tệp TXT bị lỗi chữ.*UTF-8/)).toBeInTheDocument();
    expect(upload).toHaveBeenCalledTimes(3);
    expect(upload.mock.calls[0]?.[0].get('title')).toBe('Policy');
    expect(upload.mock.calls[1]?.[0].get('title')).toBe('Broken');
    expect(upload.mock.calls[2]?.[0].get('title')).toBe('Hướng dẫn');
    expect(screen.getAllByText(/Đã tải thành công/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled();
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    // The refused file stays on screen with its reason until the dialog is closed.
    expect(finished).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });
});
