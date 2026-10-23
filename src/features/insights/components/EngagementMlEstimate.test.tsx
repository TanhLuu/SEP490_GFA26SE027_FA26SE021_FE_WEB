import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EngagementMlEstimate } from './EngagementMlEstimate';

afterEach(cleanup);
describe('Dự đoán ML', () => {
  it('ghi đúng mục tiêu gia hạn của model mới và giữ cảnh báo mô phỏng', () => {
    const view = render(
      <EngagementMlEstimate
        item={{
          riskProbability: 0.42,
          mlModelVersion: 'engagement-ml-renewal-test',
          mlStatus: 'DEMO_PREDICTED',
        }}
      />,
    );
    expect(screen.getByText(/chưa thanh toán kỳ hội viên nối tiếp đúng hạn/)).toBeTruthy();
    expect(screen.getByText(/chưa được kiểm chứng/)).toBeTruthy();
    expect(screen.queryByText(/Khả năng không tham gia hoạt động/)).toBeNull();
    view.rerender(
      <EngagementMlEstimate
        item={{
          riskProbability: 0.42,
          mlModelVersion: 'engagement-ml-legacy',
          mlStatus: 'PREDICTED',
        }}
      />,
    );
    expect(screen.getByText(/Khả năng không tham gia hoạt động/)).toBeTruthy();
    expect(screen.queryByText(/chưa thanh toán kỳ hội viên nối tiếp đúng hạn/)).toBeNull();
  });
  it('không biến dữ liệu thiếu thành xác suất 0%', () => {
    render(<EngagementMlEstimate item={{}} />);
    expect(screen.getByText(/Chưa có dự đoán ML/)).toBeTruthy();
    expect(screen.queryByText(/0%/)).toBeNull();
  });
});
