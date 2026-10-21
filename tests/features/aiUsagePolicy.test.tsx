import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsagePolicyPanel } from '@/features/aiAdmin/components/UsagePolicyPanel';
import { aiApi, type AiUsageConfiguration } from '@/features/aiAdmin/model/contracts';

vi.mock('@/features/aiAdmin/model/contracts', () => ({
  aiApi: { usagePolicy: vi.fn(), updateUsagePolicy: vi.fn() },
  aiError: () => 'Chưa lưu được. Vui lòng thử lại.',
}));
const configuration: AiUsageConfiguration = {
  answerStyle: 'STANDARD',
  chatOutputTokens: 768,
  summaryOutputTokens: 1280,
  matchingOutputTokens: 512,
  engagementOutputTokens: 768,
  contextMaxChars: 6000,
  historyMaxChars: 3000,
  cacheEnabled: true,
  cacheSeconds: 600,
  maxFailovers: 1,
};
function sentBody(index = 0) {
  const call = vi.mocked(aiApi.updateUsagePolicy).mock.calls[index];
  if (!call) throw new Error('Expected policy request');
  return call[0];
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(aiApi.usagePolicy).mockResolvedValue({
    current: {
      version: 2,
      configuration,
      actorAccountId: 'sa',
      createdAt: null,
      restoredFrom: null,
    },
    history: [
      { version: 1, configuration, actorAccountId: 'sa', createdAt: null, restoredFrom: null },
    ],
  });
  vi.mocked(aiApi.updateUsagePolicy).mockResolvedValue({
    current: {
      version: 3,
      configuration,
      actorAccountId: 'sa',
      createdAt: null,
      restoredFrom: null,
    },
  });
});
describe('AI usage policy', () => {
  it('keeps an existing short retention and lets SA switch to seven days', async () => {
    render(<UsagePolicyPanel />);
    const retention = await screen.findByLabelText(
      'Thời gian giữ câu trả lời lấy trực tiếp từ tài liệu',
    );
    expect(retention).toHaveValue('600');
    fireEvent.change(retention, { target: { value: '604800' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    await waitFor(() => expect(aiApi.updateUsagePolicy).toHaveBeenCalledOnce());
    expect(sentBody().configuration).toMatchObject({ cacheSeconds: 604800 });
  });
  it('loads the authoritative configuration and saves without a client actor', async () => {
    render(<UsagePolicyPanel />);
    const input = await screen.findByLabelText(/Trả lời thông thường/);
    fireEvent.change(input, { target: { value: '640' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    await waitFor(() => expect(aiApi.updateUsagePolicy).toHaveBeenCalledOnce());
    const body = sentBody();
    expect(body).toMatchObject({
      expectedVersion: 2,
      restoreVersion: null,
      configuration: { chatOutputTokens: 640 },
    });
    expect(body).not.toHaveProperty('actorAccountId');
  });
  it('blocks a summary cap below the ordinary answer cap', async () => {
    render(<UsagePolicyPanel />);
    fireEvent.change(await screen.findByLabelText(/Tóm tắt, so sánh/), {
      target: { value: '128' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    expect(await screen.findByText(/Giới hạn tóm tắt phải/)).toBeInTheDocument();
    expect(aiApi.updateUsagePolicy).not.toHaveBeenCalled();
  });
  it('can disable shared answers and preserves TTL configuration', async () => {
    render(<UsagePolicyPanel />);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    await waitFor(() => expect(aiApi.updateUsagePolicy).toHaveBeenCalledOnce());
    expect(sentBody().configuration).toMatchObject({
      cacheEnabled: false,
      cacheSeconds: 600,
    });
  });
  it('restores by revision with optimistic concurrency', async () => {
    render(<UsagePolicyPanel />);
    fireEvent.change(await screen.findByLabelText('Phiên bản muốn khôi phục'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Khôi phục phiên bản đã chọn' }));
    await waitFor(() => expect(aiApi.updateUsagePolicy).toHaveBeenCalledOnce());
    expect(sentBody()).toMatchObject({
      configuration: null,
      restoreVersion: 1,
      expectedVersion: 2,
    });
  });
  it('keeps the same request identity when retrying after a lost response', async () => {
    vi.mocked(aiApi.updateUsagePolicy).mockRejectedValue(new Error('offline'));
    render(<UsagePolicyPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lưu chính sách' }));
    await screen.findByText('Chưa lưu được. Vui lòng thử lại.');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu chính sách' }));
    await waitFor(() => expect(aiApi.updateUsagePolicy).toHaveBeenCalledTimes(2));
    expect(sentBody().requestId).toBe(sentBody(1).requestId);
  });
});
