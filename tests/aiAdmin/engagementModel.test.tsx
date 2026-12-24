import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { engagementApi } from '@/features/aiAdmin/api/aiAdminApi';
import { EngagementModelsPanel } from '@/features/aiAdmin/components/EngagementModelsPanel';
import type {
  EngagementModel,
  EngagementSchedule,
} from '@/features/aiAdmin/model/engagementModels';

afterEach(() => vi.restoreAllMocks());

const model: EngagementModel = {
  modelVersion: 'renewal-test',
  source: 'SYNTHETIC',
  synthetic: true,
  trainedAt: '2026-12-24T03:00:00Z',
  threshold: 0.46,
  thresholdCurve: [],
  metrics: { quality: { validation: { precision_at_10pct: 0.24, b2b_recall: 0.48 } } },
  parameters: { input_rows: 10000 },
  trainingRows: 9983,
  positiveRows: 3506,
};
const schedule = (overrides: Partial<EngagementSchedule> = {}): EngagementSchedule => ({
  enabled: true,
  intervalHours: 24,
  runAtHour: 2,
  lastRunAt: null,
  nextRunAt: null,
  version: 3,
  threshold: null,
  ...overrides,
});

function mount(settings: EngagementSchedule) {
  vi.spyOn(engagementApi, 'model').mockResolvedValue(model);
  vi.spyOn(engagementApi, 'schedule').mockResolvedValue(settings);
  render(
    <MemoryRouter>
      <EngagementModelsPanel />
    </MemoryRouter>,
  );
}

test('one screen shows the simulated source, the test assumptions and no training controls', async () => {
  mount(schedule());

  expect(await screen.findByText(/Dữ liệu mô phỏng 10\.000 dòng/)).toBeVisible();
  expect(screen.getByText(/Nếu 10% hội viên/)).toHaveTextContent('24%');
  expect(screen.getByText(/Khi chỉ có dữ liệu B2B/)).toHaveTextContent('48%');
  expect(screen.queryByRole('tab')).toBeNull();
  expect(screen.queryByRole('button', { name: /Huấn luyện|Kích hoạt|Xóa/ })).toBeNull();
});

test('saving the shared threshold keeps the schedule and its version', async () => {
  const user = userEvent.setup();
  const save = vi
    .spyOn(engagementApi, 'updateSchedule')
    .mockResolvedValue(schedule({ threshold: 0.35, version: 4 }));
  mount(schedule());
  const slider = await screen.findByRole('slider');
  expect(slider).toHaveValue('0.46');
  expect(screen.getByRole('button', { name: 'Dùng mức đề xuất' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Lưu ngưỡng' })).toBeDisabled();

  fireEvent.change(slider, { target: { value: '0.35' } });
  await user.click(screen.getByRole('button', { name: 'Lưu ngưỡng' }));

  expect(save).toHaveBeenCalledWith(
    { enabled: true, intervalHours: 24, runAtHour: 2, version: 3, threshold: 0.35 },
    expect.any(AbortSignal),
  );
  expect(await screen.findByText(/Đã lưu ngưỡng 35% cho mọi hiệp hội/)).toBeVisible();
});

test('a chosen threshold can return to the suggested one and a conflict is explained', async () => {
  const user = userEvent.setup();
  const save = vi
    .spyOn(engagementApi, 'updateSchedule')
    .mockRejectedValue(
      new AppError({ category: 'conflict', code: 'SCHEDULE_VERSION_CONFLICT', status: 409 }),
    );
  mount(schedule({ threshold: 0.6 }));
  expect(await screen.findByRole('slider')).toHaveValue('0.6');

  await user.click(screen.getByRole('button', { name: 'Dùng mức đề xuất' }));

  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ threshold: null, version: 3 }),
    expect.any(AbortSignal),
  );
  expect(await screen.findByText(/vừa được thay đổi ở nơi khác/)).toBeVisible();
});

test('editing the schedule does not reset the shared threshold', async () => {
  const user = userEvent.setup();
  const save = vi
    .spyOn(engagementApi, 'updateSchedule')
    .mockResolvedValue(schedule({ threshold: 0.6, version: 4 }));
  mount(schedule({ threshold: 0.6 }));
  await user.click(await screen.findByRole('button', { name: 'Chỉnh lịch' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Lịch tự phân loại' }));

  await user.click(dialog.getByRole('button', { name: 'Lưu lịch chạy' }));

  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ intervalHours: 24, threshold: 0.6, version: 3 }),
    expect.any(AbortSignal),
  );
  expect(await screen.findByText('Đã lưu lịch tự phân loại.')).toBeVisible();
});
