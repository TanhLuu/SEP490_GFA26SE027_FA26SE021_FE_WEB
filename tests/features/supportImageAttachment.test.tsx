import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SupportImageAttachment } from '@/features/platform/components/SupportImageAttachment';

const mock = vi.hoisted(() => ({ download: vi.fn(), create: vi.fn(), revoke: vi.fn() }));
vi.mock('@/core/api', () => ({ apiDownload: mock.download }));
const source =
  '/platform-tenant/api/companies/company/support-requests/request/attachments/image/download';

beforeEach(() => {
  mock.download.mockReset();
  mock.create.mockReset();
  mock.revoke.mockReset();
  mock.create.mockReturnValue('blob:support-image');
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = mock.create;
      static revokeObjectURL = mock.revoke;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows an authenticated thumbnail, opens and zooms it without saving, then releases its URL', async () => {
  mock.download.mockResolvedValue({
    blob: new Blob(['image'], { type: 'image/png' }),
    fileName: 'evidence.png',
  });
  const view = render(<SupportImageAttachment source={source} fileName="evidence.png" />);
  const opener = await screen.findByRole('button', { name: 'Xem ảnh evidence.png' });
  expect(mock.download).toHaveBeenCalledWith(
    source,
    expect.objectContaining({ authenticated: true, signal: expect.any(AbortSignal) }),
  );
  expect(screen.getByAltText('evidence.png')).toHaveAttribute('src', 'blob:support-image');
  fireEvent.click(opener);
  expect(screen.getByRole('dialog', { name: 'Ảnh: evidence.png' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Phóng to ảnh' }));
  expect(screen.getByAltText('Ảnh phóng to: evidence.png')).toHaveStyle({ width: '125%' });
  expect(document.querySelector('a[download]')).toBeNull();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  view.unmount();
  expect(mock.revoke).toHaveBeenCalledWith('blob:support-image');
});

it('lets the user retry an image load failure', async () => {
  mock.download
    .mockRejectedValueOnce(new Error('network error'))
    .mockResolvedValueOnce({ blob: new Blob(['image'], { type: 'image/png' }) });
  render(<SupportImageAttachment source={source} fileName="evidence.png" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Thử tải lại ảnh evidence.png' }));
  await screen.findByRole('button', { name: 'Xem ảnh evidence.png' });
  expect(mock.download).toHaveBeenCalledTimes(2);
});

it('does not retain an image that finishes loading after leaving the request', async () => {
  let finish: (value: { blob: Blob }) => void = () => {
    throw new Error('Loader was not called');
  };
  mock.download.mockReturnValue(
    new Promise<{ blob: Blob }>((resolve) => {
      finish = resolve;
    }),
  );
  const view = render(<SupportImageAttachment source={source} fileName="evidence.png" />);
  await waitFor(() => expect(mock.download).toHaveBeenCalledOnce());
  view.unmount();
  await act(async () => {
    finish({ blob: new Blob(['image'], { type: 'image/png' }) });
  });
  expect(mock.create).not.toHaveBeenCalled();
});
