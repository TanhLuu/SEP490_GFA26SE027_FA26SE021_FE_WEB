import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ArticleImage } from '@/features/community/components/ArticleContent';
import { registerAuthBridge } from '@/core/api/httpClient';

const bridge = {
  getAccessToken: vi.fn(() => null),
  refreshAccessToken: vi.fn(async () => null),
  onAuthenticationLost: vi.fn(),
};
const path = '/community-event/api/public/tenants/a/articles/b/files/c';
beforeEach(() => {
  registerAuthBridge(bridge);
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { 'Content-Type': 'image/png' },
        }),
    ),
  );
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:public-cover');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => {
  registerAuthBridge(null);
  vi.unstubAllGlobals();
});

test('WEB-PORTAL-007 public article image dispatches once in StrictMode without consulting authentication and releases its blob', async () => {
  const { unmount } = render(
    <StrictMode>
      <ArticleImage file={{ path, authenticated: false }} alt="Ảnh bài viết" />
    </StrictMode>,
  );
  expect(await screen.findByRole('img', { name: 'Ảnh bài viết' })).toHaveAttribute(
    'src',
    'blob:public-cover',
  );
  expect(fetch).toHaveBeenCalledOnce();
  const options = vi.mocked(fetch).mock.calls[0]?.[1];
  expect(new Headers(options?.headers).has('Authorization')).toBe(false);
  expect(bridge.getAccessToken).not.toHaveBeenCalled();
  expect(bridge.refreshAccessToken).not.toHaveBeenCalled();
  const signal = options?.signal;
  expect(signal?.aborted).toBe(false);
  unmount();
  expect(signal?.aborted).toBe(true);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:public-cover');
});

test('WEB-PORTAL-008 unmount before dispatch does not start an image request', async () => {
  const { unmount } = render(<ArticleImage file={{ path, authenticated: false }} alt="Cover" />);
  unmount();
  await Promise.resolve();
  expect(fetch).not.toHaveBeenCalled();
});

test('WEB-PORTAL-009 non-image response is rejected and no blob URL is created', async () => {
  vi.mocked(fetch).mockResolvedValue(
    new Response('invalid', { headers: { 'Content-Type': 'text/html' } }),
  );
  render(<ArticleImage file={{ path, authenticated: false }} alt="Cover" />);
  await waitFor(() => expect(screen.getByText('Không tải được ảnh: Cover')).toBeInTheDocument());
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
