import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { BusinessAiAssistantPage } from '@/features/aiAssistant/pages/AiAssistantPage';
import {
  BusinessCommunityContext,
  type BusinessCommunity,
} from '@/features/community/model/scopeContext';

const mocks = vi.hoisted(() => ({ request: vi.fn(), stream: vi.fn(), remaining: 10 }));
vi.mock('@/core/api/httpClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/api/httpClient')>()),
  apiRequest: mocks.request,
  apiStream: mocks.stream,
}));
const current: BusinessCommunity['current'] = {
  tenantId: 'tenant-a',
  name: 'Hiệp hội A',
  shortName: null,
  membershipStatus: 'ACTIVE',
};
function mount() {
  return render(
    <BusinessCommunityContext.Provider
      value={{ companyId: 'company-a', current, associations: [current], select: vi.fn() }}
    >
      <BusinessAiAssistantPage />
    </BusinessCommunityContext.Provider>,
  );
}
beforeEach(() => {
  mocks.remaining = 10;
  mocks.request.mockReset();
  mocks.stream.mockReset();
  mocks.request.mockImplementation(async (path: string) => {
    if (path.endsWith('/documents'))
      return [{ documentId: 'document-a', title: 'Quy chế', sourceVersion: 1 }];
    if (path.endsWith('/policy')) return { disclaimer: 'Thông tin chỉ để tham khảo' };
    if (path.endsWith('/membership-allowances'))
      return {
        maxQuestionChars: 20,
        allowances: [{ fieldName: 'aiQuestionsPerMonth', limit: 10, remaining: mocks.remaining }],
      };
    if (path.endsWith('/conversations')) return { conversationId: 'conversation-a' };
    throw new Error(`Unexpected test request: ${path}`);
  });
});
test('WEB-AI-001 [A] exhausted question quota disables sending', async () => {
  mocks.remaining = 0;
  mount();
  expect(await screen.findByText(/Đã hết hạn mức câu hỏi AI/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeDisabled();
  expect(mocks.stream).not.toHaveBeenCalled();
});
test('WEB-AI-002 [B] configured character limit blocks an overlong question', async () => {
  mount();
  await waitFor(() => expect(screen.getByLabelText('Câu hỏi')).toBeEnabled());
  await userEvent.type(screen.getByLabelText('Câu hỏi'), 'a'.repeat(21));
  expect(screen.getByText(/Câu hỏi tối đa 20 ký tự/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeDisabled();
  expect(mocks.stream).not.toHaveBeenCalled();
});
test('WEB-AI-003 [N] final AI answer retains its disclaimer and company association scope', async () => {
  mocks.stream.mockResolvedValue({
    status: 'SUCCEEDED',
    content: 'Quyền lợi theo gói',
    disclaimer: 'Câu trả lời tham khảo',
  });
  mount();
  await waitFor(() => expect(screen.getByLabelText('Câu hỏi')).toBeEnabled());
  await userEvent.type(screen.getByLabelText('Câu hỏi'), 'Hỏi quyền lợi');
  await userEvent.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Quyền lợi theo gói')).toBeVisible();
  expect(screen.getByText('Câu trả lời tham khảo')).toBeVisible();
  expect(mocks.stream.mock.calls[0]?.[0]).toBe(
    '/company-membership/api/companies/company-a/tenants/tenant-a/ai/conversations/conversation-a/messages/stream',
  );
  expect(mocks.stream.mock.calls[0]?.[1]).toMatchObject({
    replayOnUnauthorized: false,
    body: { message: 'Hỏi quyền lợi' },
  });
});
