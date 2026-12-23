import { render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SupportRequest } from '@/features/platform';
import { SupportConversation } from '@/features/support/components/SupportConversation';
import { sentSupportState } from '@/features/support';

const mocks = vi.hoisted(() => ({ messages: vi.fn() }));
vi.mock('@/features/support/api/supportConversationApi', () => ({
  supportThread: () => ({ key: 'thread-a' }),
  supportConversationApi: { messages: mocks.messages },
}));

const request: SupportRequest = {
  supportRequestId: 'support-a',
  tenantId: 'tenant-a',
  recipientTenantId: null,
  requesterAccountId: 'account-a',
  subject: 'Không xuất được hóa đơn',
  description: 'Lỗi khi xuất',
  status: 'IN_PROGRESS',
  createdAt: '2026-12-01T01:00:00Z',
  resolvedAt: null,
  version: 3,
  resolutionText: null,
};

const message = (id: string, authorRole: string, body: string, createdAt: string) => ({
  messageId: id,
  authorRole,
  kind: 'REPLY',
  body,
  createdAt,
  attachments: [],
});

beforeEach(() => vi.resetAllMocks());

test('WEB-SUPPORT-020 [N] the asking association sees the platform answered and that it is its turn', async () => {
  // The API returns the newest first; the thread reads oldest first, like a chat.
  mocks.messages.mockResolvedValue({
    items: [
      message('m3', 'SA', 'Đã sửa, bạn thử lại nhé', '2026-12-01T03:00:00Z'),
      message('m2', 'AA', 'Vẫn lỗi ở bước 2', '2026-12-01T02:30:00Z'),
      message('m1', 'SA', 'Bạn gửi ảnh lỗi giúp', '2026-12-01T02:00:00Z'),
    ],
    total: 3,
    page: 1,
    pageSize: 20,
  });
  render(
    <SupportConversation
      data={request}
      tenantId="tenant-a"
      onChange={() => {}}
      onRefresh={() => {}}
    />,
  );

  expect(await screen.findByText('BizConnect · Quản trị nền tảng đã phản hồi')).toBeInTheDocument();
  const thread = screen.getByRole('list', { name: 'Các tin trao đổi, cũ nhất ở trên' });
  const bodies = within(thread)
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.whitespace-pre-wrap')?.textContent);
  expect(bodies).toEqual(['Bạn gửi ảnh lỗi giúp', 'Vẫn lỗi ở bước 2', 'Đã sửa, bạn thử lại nhé']);
  expect(within(thread).getAllByText('Bạn')).toHaveLength(1);
  expect(screen.getByLabelText('Trả lời của bạn')).toBeInTheDocument();
  const progress = screen.getByRole('list', { name: 'Tiến trình xử lý' });
  expect(within(progress).getByText('Đã phản hồi')).toHaveTextContent('(xong)');
  expect(within(progress).getByText('Đã giải quyết')).toHaveTextContent('(đang ở bước này)');
});

test('WEB-SUPPORT-021 [N] after its own reply the association waits for the platform', async () => {
  mocks.messages.mockResolvedValue({
    items: [
      message('m2', 'AA', 'Vẫn lỗi', '2026-12-01T02:30:00Z'),
      message('m1', 'SA', 'Bạn thử lại', '2026-12-01T02:00:00Z'),
    ],
    total: 2,
    page: 1,
    pageSize: 20,
  });
  render(
    <SupportConversation
      data={request}
      tenantId="tenant-a"
      onChange={() => {}}
      onRefresh={() => {}}
    />,
  );

  expect(
    await screen.findByText(/Đã gửi, đang chờ BizConnect · Quản trị nền tảng phản hồi/),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText('Trả lời của bạn')).not.toBeInTheDocument();
});

test('WEB-SUPPORT-022 [N] the sent list knows whose turn it is from the newest reply author', () => {
  const row = { status: 'IN_PROGRESS', recipientTenantId: null };
  expect(sentSupportState({ ...row, lastAuthorRole: 'SA' })).toBe('answered');
  expect(sentSupportState({ ...row, lastAuthorRole: 'AA' })).toBe('waiting');
  expect(sentSupportState({ ...row, lastAuthorRole: null })).toBe('waiting');
  expect(sentSupportState(row)).toBe('unknown');
  expect(sentSupportState({ ...row, status: 'RESOLVED', lastAuthorRole: 'SA' })).toBe('resolved');
});
