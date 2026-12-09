import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors/AppError';
import { KnowledgeBatchUpload } from '@/features/aiKnowledge/components/KnowledgeBatchUpload';

describe('Knowledge upload', () => {
  it('keeps a successful English upload when the next file has an encoding error', async () => {
    const upload = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(
        new AppError({
          category: 'validation',
          status: 422,
          code: 'AI_DOCUMENT_INVALID_ENCODING',
        }),
      );
    const refresh = vi.fn();
    const close = vi.fn();
    render(
      <KnowledgeBatchUpload
        limits={{ maxFileBytes: 10000, maxDocumentsPerTenant: 5, allowedFileTypes: ['.txt'] }}
        remaining={5}
        blocked={false}
        upload={upload}
        refresh={refresh}
        close={close}
      />,
    );
    fireEvent.change(screen.getByLabelText('File tài liệu'), {
      target: {
        files: [
          new File(['The annual fee is required.'], 'Policy.txt'),
          new File([new Uint8Array([128])], 'Broken.txt'),
          new File(['Hướng dẫn gia nhập.'], 'Hướng dẫn.txt'),
        ],
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    await screen.findByText(/File TXT phải dùng mã hóa UTF-8/);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[0]?.[0].get('title')).toBe('Policy');
    expect(upload.mock.calls[1]?.[0].get('title')).toBe('Broken');
    expect(screen.getByText(/Đã tải thành công/)).toBeInTheDocument();
    expect(screen.getByText(/Chờ tải/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lên' })).toBeDisabled();
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
  });
});
