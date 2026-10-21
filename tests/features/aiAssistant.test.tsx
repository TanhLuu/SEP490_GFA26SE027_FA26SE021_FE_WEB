import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { AppError } from '@/core/errors';
const mock = vi.hoisted(() => ({
  request: vi.fn(),
  tenant: 'tenant',
  company: 'company',
  status: 'ACTIVE',
  included: true,
  remaining: 10,
  select: vi.fn(),
}));
// Streamed answers resolve like ordinary requests; each test drives deltas through the same mock.
vi.mock('@/core/api', () => ({ apiRequest: mock.request, apiStream: mock.request }));
vi.mock('@/core/api/httpClient', () => ({
  apiRequest: async (path: string) =>
    path.endsWith('/membership-benefits')
      ? {
          benefits: [
            { code: 'AI_ASSISTANT_QUESTION', included: mock.included, remaining: mock.remaining },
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
import { BusinessAiAssistantPage } from '@/features/aiAssistant/pages/AiAssistantPage';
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
  mock.select.mockReset();
});
it('describes association scope and prepares personal package questions without sending them', async () => {
  const user = userEvent.setup();
  render(<BusinessAiAssistantPage />);
  const question = await readyQuestion();
  expect(screen.getByText(/Giải đáp từ tài liệu của hiệp hội đang chọn/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Gói đang dùng' }));
  expect(question).toHaveValue('Tôi đang sử dụng gói hội viên nào?');
  await user.click(screen.getByRole('button', { name: 'Thời hạn hội viên' }));
  expect(question).toHaveValue('Tư cách hội viên của tôi có thời hạn đến khi nào?');
  expect(mock.request).not.toHaveBeenCalled();
});
it('uses the shared association selector while keeping other associations available during a reply', async () => {
  const user = userEvent.setup();
  render(<BusinessAiAssistantPage />);
  expect(screen.getByRole('combobox', { name: 'Đang hỏi về' })).toHaveValue('tenant');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Đang hỏi về' }), 'other');
  expect(mock.select).toHaveBeenCalledWith('other');
});

it.each(['SUSPENDED', 'EXPIRED', 'PENDING_FEE'])(
  'disables sending for a %s membership',
  async (status) => {
    mock.status = status;
    render(<BusinessAiAssistantPage />);
    expect(screen.getByLabelText('Câu hỏi')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Đang hỏi về' })).toBeEnabled();
    expect(mock.request).not.toHaveBeenCalled();
  },
);

it('disables sending when the package does not include AI', async () => {
  mock.included = false;
  render(<BusinessAiAssistantPage />);
  expect(
    await screen.findByText('Gói hội viên hiện tại chưa bao gồm trợ lý AI.'),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Câu hỏi')).toBeDisabled();
});
it('disables sending when the current package has no questions remaining', async () => {
  mock.remaining = 0;
  render(<BusinessAiAssistantPage />);
  expect(await screen.findByText(/Đã hết hạn mức câu hỏi AI/)).toBeInTheDocument();
  expect(screen.getByLabelText('Câu hỏi')).toBeDisabled();
  expect(mock.request).not.toHaveBeenCalled();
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
it('changing tenant discards the prior scope conversation and pending input', async () => {
  const user = userEvent.setup();
  const view = render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), 'private question');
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
  await user.type(await readyQuestion(), 'question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText(/Yêu cầu chưa có câu trả lời/);
  const old = mock.request.mock.calls[1]?.[1].body.clientRequestId;
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText('answer after recovery');
  expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(old);
});

it('shows the dynamic disclaimer without rendering legacy citation metadata', async () => {
  const user = userEvent.setup();
  mock.request.mockResolvedValueOnce({ conversationId: 'conversation' }).mockResolvedValueOnce({
    status: 'SUCCEEDED',
    content: 'Answer [1]',
    disclaimer: 'Thông báo riêng của hiệp hội',
    citations: [
      {
        sourceType: 'ASSOCIATION_DOCUMENT',
        externalSourceId: 'tenant',
        sourceVersion: '1',
        externalDocumentId: 'doc',
        title: 'Điều lệ từ API',
        excerpt: 'Đoạn trích đã được truy xuất',
      },
    ],
  });
  render(<BusinessAiAssistantPage />);
  await screen.findByText('Thông báo từ DB');
  await user.type(await readyQuestion(), 'question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Thông báo riêng của hiệp hội')).toBeInTheDocument();
  expect(screen.queryByText('Tham khảo: Điều lệ từ API')).not.toBeInTheDocument();
  expect(screen.queryByText('Thông báo từ DB')).not.toBeInTheDocument();
  expect(screen.queryByText('Đoạn trích đã được truy xuất')).not.toBeInTheDocument();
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
  await user.type(await readyQuestion(), 'same question');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText(/Đã hết hạn mức câu hỏi AI/);
  const old = mock.request.mock.calls[1]?.[1].body.clientRequestId;
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue('same question');
  expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Kiểm tra lại quyền AI' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Gửi câu hỏi' })).toBeEnabled());
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  await screen.findByText('Recovered answer');
  expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(old);
});

it('sends with Enter, keeps Shift+Enter for a newline, and does not send during composition', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'Nội dung trả lời', citations: [] });
  render(<BusinessAiAssistantPage />);
  const input = await readyQuestion();
  await user.type(input, 'Câu đầu');
  await user.keyboard('{Shift>}{Enter}{/Shift}');
  expect(input).toHaveValue('Câu đầu\n');
  expect(mock.request).not.toHaveBeenCalled();
  const { fireEvent } = await import('@testing-library/react');
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true, keyCode: 229 });
  expect(mock.request).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(await screen.findByText('Nội dung trả lời')).toBeInTheDocument();
  expect(mock.request).toHaveBeenCalledTimes(2);
});

it('keeps suggestions as editable drafts and does not spend a question until sent', async () => {
  const user = userEvent.setup();
  render(<BusinessAiAssistantPage />);
  await readyQuestion();
  await user.click(screen.getByRole('button', { name: 'Tóm tắt tài liệu' }));
  expect(screen.getByLabelText('Câu hỏi')).toHaveValue(
    'Hãy tóm tắt những nội dung chính trong tài liệu của hiệp hội.',
  );
  expect(screen.getByLabelText('Câu hỏi')).toHaveFocus();
  expect(mock.request).not.toHaveBeenCalled();
});

it.each([429, 503, 200])(
  'explains token budget exhaustion at status %s and preserves a retryable draft',
  async (status) => {
    const user = userEvent.setup();
    mock.request
      .mockResolvedValueOnce({ conversationId: 'conversation' })
      .mockRejectedValueOnce(
        new AppError({ status, code: 'AI_TOKEN_BUDGET_EXCEEDED', category: 'rate_limited' }),
      )
      .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'Đã có hạn mức mới', citations: [] });
    render(<BusinessAiAssistantPage />);
    await user.type(await readyQuestion(), 'Câu hỏi cần giữ');
    await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
    expect(await screen.findByText(/Hiệp hội đã dùng hết hạn mức token AI/)).toBeInTheDocument();
    expect(screen.getByLabelText('Câu hỏi')).toHaveValue('Câu hỏi cần giữ');
    expect(mock.request).toHaveBeenCalledTimes(2);
    const first = mock.request.mock.calls[1]?.[1].body.clientRequestId;
    await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
    expect(await screen.findByText('Đã có hạn mức mới')).toBeInTheDocument();
    expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(first);
  },
);

it('formats only AI replies while keeping the user question literal', async () => {
  const user = userEvent.setup();
  mock.request.mockResolvedValueOnce({ conversationId: 'conversation' }).mockResolvedValueOnce({
    status: 'SUCCEEDED',
    content: '**Phí tham dự:** Miễn phí.\n\n- Không đặt cọc.',
    citations: [],
  });
  render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), '**Câu hỏi nguyên văn**');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Phí tham dự:')).toHaveProperty('tagName', 'STRONG');
  expect(screen.getByText('**Câu hỏi nguyên văn**')).toBeInTheDocument();
  expect(screen.getByRole('log').querySelector('li')).toHaveTextContent('Không đặt cọc.');
});

it('allows a fresh request after definitive output validation failure', async () => {
  const user = userEvent.setup();
  mock.request
    .mockResolvedValueOnce({ conversationId: 'conversation' })
    .mockRejectedValueOnce(
      new AppError({ status: 503, code: 'AI_ASSISTANT_INVALID_RESPONSE', category: 'server' }),
    )
    .mockResolvedValueOnce({ status: 'SUCCEEDED', content: 'Câu trả lời phù hợp', citations: [] });
  render(<BusinessAiAssistantPage />);
  await user.type(await readyQuestion(), 'Câu hỏi của tôi');
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(
    await screen.findByText(/AI chưa tạo được câu trả lời tiếng Việt phù hợp/),
  ).toBeInTheDocument();
  const first = mock.request.mock.calls[1]?.[1].body.clientRequestId;
  await user.click(screen.getByRole('button', { name: 'Gửi câu hỏi' }));
  expect(await screen.findByText('Câu trả lời phù hợp')).toBeInTheDocument();
  expect(mock.request.mock.calls[2]?.[1].body.clientRequestId).not.toBe(first);
});
