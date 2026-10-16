import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
const mock = vi.hoisted(() => ({ request: vi.fn(), tenant: 'tenant', company: 'company' }));
// Streamed answers resolve like ordinary requests; each test drives deltas through the same mock.
vi.mock('@/core/api', () => ({ apiRequest: mock.request, apiStream: mock.request }));
vi.mock('@/core/api/httpClient', () => ({
  apiRequest: async () => ({
    disclaimer: 'Thông báo từ DB',
    noEvidenceMessage: 'Thiếu bằng chứng',
    version: 0,
  }),
}));
vi.mock('@/features/community/model/scopeContext', () => ({
  useBusinessCommunity: () => ({ companyId: mock.company, current: { tenantId: mock.tenant } }),
  useCommunityAuthority: () => ({ tenantId: mock.tenant }),
}));
import { BusinessAiAssistantPage } from '@/features/aiAssistant/pages/AiAssistantPage';
afterEach(() => {
  mock.request.mockReset();
  mock.tenant = 'tenant';
});
it('retains question and request identity on failure; resets conversation only after server confirmation', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'safe answer', duplicate: true });
  render(<BusinessAiAssistantPage />);
  await user.type(screen.getByLabelText('Câu hỏi'), 'my question');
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
it('changing tenant discards the prior scope conversation and pending input', async () => {
  const user = userEvent.setup();
  const view = render(<BusinessAiAssistantPage />);
  await user.type(screen.getByLabelText('Câu hỏi'), 'private question');
  mock.tenant = 'other';
  view.rerender(<BusinessAiAssistantPage />);
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('');
  expect(mock.request).not.toHaveBeenCalled();
});

it('permits a new attempt only after the server confirms the previous execution is terminal', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockResolvedValueOnce({ status: 'FAILED', content: null })
    .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'answer after recovery' });
  render(<BusinessAiAssistantPage />);
  await user.type(screen.getByLabelText('Câu hỏi'), 'question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText(/Yêu cầu chưa có câu trả lời/);
  const old = mock.request.mock.calls[1]?.[1].body.clientRequestId;
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText('answer after recovery');
  expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(old);
});

it('shows server citations and dynamic disclaimer, without synthesizing evidence', async () => {
  const user = userEvent.setup();
  mock.request.mockResolvedValueOnce({ conversationId: 'conversation' }).mockResolvedValueOnce({
    status: 'SUCCEEDED',
    content: 'Answer [1]',
    disclaimer: 'Thông báo riêng của hiệp hội',
    citations: [
      {
        externalDocumentId: 'doc',
        title: 'Điều lệ từ API',
        excerpt: 'Đoạn trích đã được truy xuất',
      },
    ],
  });
  render(<BusinessAiAssistantPage />);
  await screen.findByText('Thông báo từ DB');
  await user.type(screen.getByLabelText('Câu hỏi'), 'question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Thông báo riêng của hiệp hội')).toBeInTheDocument();
  await user.click(screen.getByText('[1] Điều lệ từ API'));
  expect(screen.getByText('Đoạn trích đã được truy xuất')).toBeInTheDocument();
});

it('shows the answer while it is written, then replaces it with the validated answer', async () => {
  const user = userEvent.setup();
  let finish: (answer: unknown) => void = () => undefined;
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockImplementationOnce((_path: string, options: { onDelta: (text: string) => void }) => {
      options.onDelta('Phí hội viên ');
      options.onDelta('là 1.200.000 đ');
      return new Promise((resolve) => (finish = resolve));
    });
  render(<BusinessAiAssistantPage />);
  await user.type(screen.getByLabelText('Câu hỏi'), 'Phí bao nhiêu?');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Phí hội viên là 1.200.000 đ')).toBeInTheDocument();
  expect(within(screen.getByRole('log')).getByText('Phí bao nhiêu?')).toBeInTheDocument();
  finish({ status: 'SUCCEEDED', content: 'Phí hội viên là 1.200.000 đ [1]', citations: [] });
  expect(await screen.findByText('Phí hội viên là 1.200.000 đ [1]')).toBeInTheDocument();
  expect(screen.queryByText('Phí hội viên là 1.200.000 đ')).not.toBeInTheDocument();
  expect(within(screen.getByRole('log')).getAllByText('Phí bao nhiêu?')).toHaveLength(1);
});

it('starts a fresh request after definitive quota denial so renewal or month reset can recover', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockRejectedValueOnce(
      new AppError({
        status: 403,
        code: 'MEMBERSHIP_BENEFIT_LIMIT_REACHED',
        category: 'forbidden',
      }),
    )
    .mockResolvedValueOnce({
      status: 'SUCCEEDED',
      content: 'Recovered answer',
      citations: [],
      disclaimer: 'Policy',
    });
  render(<BusinessAiAssistantPage />);
  await user.type(screen.getByLabelText('Câu hỏi'), 'same question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText(/Đã hết hạn mức câu hỏi AI/);
  const old = mock.request.mock.calls[1]?.[1].body.clientRequestId;
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('same question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText('Recovered answer');
  expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(old);
});
