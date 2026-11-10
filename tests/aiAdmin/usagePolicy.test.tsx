import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
vi.mock('@/features/aiAdmin/api/aiAdminApi', () => ({
  aiApi: {
    usagePolicy: async () => ({ configuration }),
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
});
