import { render, screen, within } from '@testing-library/react';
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

test('one screen shows the simulated source, the threshold and no training or threshold controls', async () => {
  mount(schedule());

  expect(await screen.findByText(/Dữ liệu mô phỏng 10\.000 dòng/)).toBeVisible();
  expect(screen.getByText(/Nếu 10% hội viên/)).toHaveTextContent('24%');
  expect(screen.getByText(/Khi chỉ có dữ liệu B2B/)).toHaveTextContent('48%');
  expect(screen.getByText(/Gắn cờ “Cần quan tâm” khi/)).toHaveTextContent('46%');
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.queryByRole('tab')).toBeNull();
  expect(
    screen.queryByRole('button', { name: /Huấn luyện|Kích hoạt|Xóa|ngưỡng|đề xuất/ }),
  ).toBeNull();
});

async function saveSchedule() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Chỉnh lịch' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Lịch tự phân loại' }));
  await user.click(dialog.getByRole('button', { name: 'Lưu lịch chạy' }));
}

test('the schedule is saved with the version it was read at', async () => {
  const save = vi
    .spyOn(engagementApi, 'updateSchedule')
    .mockResolvedValue(schedule({ version: 4 }));
  mount(schedule());

  await saveSchedule();

  expect(save).toHaveBeenCalledWith(
    { enabled: true, intervalHours: 24, runAtHour: 2, version: 3 },
    expect.any(AbortSignal),
  );
  expect(await screen.findByText('Đã lưu lịch tự phân loại.')).toBeVisible();
});

test('a schedule changed elsewhere is explained', async () => {
  vi.spyOn(engagementApi, 'updateSchedule').mockRejectedValue(
    new AppError({ category: 'conflict', code: 'SCHEDULE_VERSION_CONFLICT', status: 409 }),
  );
  mount(schedule());

  await saveSchedule();

  expect(await screen.findByText(/Cài đặt đã thay đổi hoặc không còn phù hợp/)).toBeVisible();
});
