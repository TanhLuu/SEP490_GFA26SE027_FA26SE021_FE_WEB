import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { BusinessAiAssistantPage } from '@/features/aiAssistant/pages/AiAssistantPage';
const mock = vi.hoisted(() => ({
  request: vi.fn(),
  tenant: 'tenant',
  company: 'company',
  status: 'ACTIVE',
  included: true,
  remaining: 10,
  maxQuestionChars: 100,
  select: vi.fn(),
}));
// Streamed answers resolve like ordinary requests; each test drives deltas through the same mock.
vi.mock('@/core/api', () => ({ apiRequest: mock.request, apiStream: mock.request }));
vi.mock('@/core/api/httpClient', () => ({
  apiRequest: async (path: string) =>
    path.endsWith('/membership-allowances')
      ? {
          maxQuestionChars: mock.maxQuestionChars,
          allowances: [
            {
              fieldName: 'aiQuestionsPerMonth',
              limit: mock.included ? 10 : 0,
              remaining: mock.remaining,
            },
          ],
        }
      : {
          disclaimer: 'Thông báo từ DB',
          noEvidenceMessage: 'Thiếu bằng chứng',
          version: 0,
        },
}));
vi.mock('@/features/community/model/scopeContext', () => ({
  useBusinessCommunity: () => ({
    companyId: mock.company,
    current: {
      tenantId: mock.tenant,
      name: mock.tenant === 'tenant' ? 'Hiệp hội A' : 'Hiệp hội B',
      membershipStatus: mock.status,
    },
    associations: [
      { tenantId: 'tenant', name: 'Hiệp hội A' },
      { tenantId: 'other', name: 'Hiệp hội B' },
    ],
    select: mock.select,
  }),
  useCommunityAuthority: () => ({ tenantId: mock.tenant }),
}));
async function readyQuestion() {
  await waitFor(() => expect(screen.getByLabelText('Câu hỏi')).toBeEnabled());
  return screen.getByLabelText('Câu hỏi');
}
afterEach(() => {
  mock.request.mockReset();
  mock.tenant = 'tenant';
  mock.status = 'ACTIVE';
  mock.included = true;
  mock.remaining = 10;
  mock.maxQuestionChars = 100;
  mock.select.mockReset();
});

it('aborts the old request and ignores its late deltas and answer after switching associations', async () => {
  const user = userEvent.setup();
  let finish: (value: unknown) => void = () => undefined;
  let delta: (value: string) => void = () => undefined;
  let signal: AbortSignal | undefined;
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockImplementationOnce((_path, options) => {
      delta = options.onDelta;
      signal = options.signal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
  const view = render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), 'Câu hỏi riêng A');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await waitFor(() => expect(mock.request).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('combobox', { name: 'Đang hỏi về' })).toBeEnabled();
  mock.tenant = 'other';
  view.rerender(<BusinessAiAssistantPage />);
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    delta('Nội dung cũ A');
    finish({ status: 'SUCCEEDED', content: 'Đáp án cũ A', citations: [] });
  });
  expect(screen.getByRole('combobox', { name: 'Đang hỏi về' })).toHaveValue('other');
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('');
  expect(screen.queryByText('Nội dung cũ A')).not.toBeInTheDocument();
  expect(screen.queryByText('Đáp án cũ A')).not.toBeInTheDocument();
  expect(screen.queryByText('Câu hỏi riêng A')).not.toBeInTheDocument();
});
it('retains question and request identity on failure; resets conversation only after server confirmation', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'safe answer', duplicate: true });
  render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), 'my question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText(/Chưa thể trả lời/);
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('my question');
  const first = mock.request.mock.calls[1];
  if (!first) throw new Error('Missing message request');
  expect(first[0]).toBe(
    '/company-membership/api/companies/company/tenants/tenant/ai/conversations/conversation/messages/stream',
  );
  expect(first[1].replayOnUnauthorized).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText('safe answer');
  expect(mock.request.mock.calls[2]?.[1].body).toEqual(first[1].body);
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('');
  mock.request.mockRejectedValueOnce(new Error('unavailable'));
  await user.click(screen.getByRole('button', { name: 'Cuộc trò chuyện mới' }));
  await screen.findByText(/Chưa kết thúc/);
  expect(screen.getByText('safe answer')).toBeInTheDocument();
  mock.request.mockResolvedValueOnce({ isActive: false });
  await user.click(screen.getByRole('button', { name: 'Cuộc trò chuyện mới' }));
  await waitFor(() => expect(screen.queryByText('safe answer')).not.toBeInTheDocument());
});

it('shows a writing status without displaying unvalidated provider deltas', async () => {
  const user = userEvent.setup();
  let finish: (answer: unknown) => void = () => undefined;
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockImplementationOnce((_path: string, options: { onDelta: (text: string) => void }) => {
      options.onDelta('[END USER DATA]');
      options.onDelta('两天的工作日内');
      return new Promise((resolve) => (finish = resolve));
    });
  render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), 'Phí bao nhiêu?');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Đang trả lời');
  expect(screen.queryByText('[END USER DATA]')).not.toBeInTheDocument();
  expect(screen.queryByText('两天的工作日内')).not.toBeInTheDocument();
  expect(within(screen.getByRole('log')).getByText('Phí bao nhiêu?')).toBeInTheDocument();
  finish({ status: 'SUCCEEDED', content: 'Phí hội viên là 1.200.000 đ [1]', citations: [] });
  expect(await screen.findByText('Phí hội viên là 1.200.000 đ [1]')).toBeInTheDocument();
  expect(screen.queryByText('Phí hội viên là 1.200.000 đ')).not.toBeInTheDocument();
  expect(within(screen.getByRole('log')).getAllByText('Phí bao nhiêu?')).toHaveLength(1);
});

it('uses the server question length and monthly remaining before any request', async () => {
  mock.maxQuestionChars = 5;
  const user = userEvent.setup();
  render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), '123456');
  expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeDisabled();
  expect(screen.getByText(/Câu hỏi tối đa 5 ký tự/)).toBeInTheDocument();
  expect(screen.getByText(/Còn 10\/10 lượt hỏi tháng này/)).toBeInTheDocument();
  expect(mock.request).not.toHaveBeenCalled();
});
