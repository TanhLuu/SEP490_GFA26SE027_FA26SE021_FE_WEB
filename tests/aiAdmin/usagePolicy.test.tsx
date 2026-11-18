import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UsagePolicyPanel } from '@/features/aiAdmin/components/UsagePolicyPanel';

const configuration = {
  answerStyle: 'STANDARD',
  questionMaxChars: 2000,
  matchingRequestsPerCompanyMinute: 10,
  modelMaxConcurrency: 2,
  cacheEnabled: true,
  cacheSeconds: 604800,
  maxFailovers: 1,
};
const update = vi.hoisted(() => vi.fn());
// An older AI server may still send the retired field during a Web-first rollout.
const serverLimits = {
  chatOutputTokens: 384,
  summaryOutputTokens: 768,
  matchingOutputTokens: 512,
  engagementOutputTokens: 512,
  dialogueOutputTokens: 96,
  planningOutputTokens: 256,
  clarificationOutputTokens: 128,
  contextMaxChars: 6000,
  historyMaxChars: 3000,
};
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({
  aiApi: {
    usagePolicy: async () => ({ configuration, serverLimits }),
    updateUsagePolicy: update,
  },
}));

describe('AI usage policy', () => {
  it('edits the current configuration and saves without revision metadata', async () => {
    update.mockResolvedValue({ configuration });
    render(<UsagePolicyPanel />);
    const style = await screen.findByLabelText('Cách trả lời');
    expect(screen.queryByText(/Phiên bản/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Thời gian lưu câu trả lời (giây)')).toHaveValue(604800);
    fireEvent.change(style, { target: { value: 'CONCISE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        configuration: { ...configuration, answerStyle: 'CONCISE' },
      }),
    );
  });
  it('separates document chat from other AI features and ignores the retired social budget', async () => {
    render(<UsagePolicyPanel />);
    await screen.findByLabelText('Cách trả lời');
    expect(screen.queryByText('Xã giao (token)')).not.toBeInTheDocument();
    expect(screen.queryByText(/Thông tin tài khoản/)).not.toBeInTheDocument();
    const chat = screen.getByLabelText('Chatbot tài liệu', { selector: 'section' });
    expect(within(chat).getByText('Ngữ cảnh tài liệu mỗi lượt (ký tự)')).toBeInTheDocument();
    expect(within(chat).queryByText('Giải thích ghép đối tác (token)')).not.toBeInTheDocument();
    const independent = screen.getByLabelText('AI gợi ý đối tác và phân tích hiệp hội');
    expect(within(independent).getByText('Giải thích ghép đối tác (token)')).toBeInTheDocument();
    expect(within(independent).getByText('Phân tích hiệp hội (token)')).toBeInTheDocument();
    const b2b = screen.getByRole('group', { name: 'AI gợi ý đối tác B2B' });
    expect(within(b2b).getByLabelText('Lần tính gợi ý mỗi doanh nghiệp/phút')).toHaveValue(10);
  });
});
