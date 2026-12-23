import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AppError } from '@/core/errors';
import { engagementApi } from '@/features/aiAdmin/api/aiAdminApi';
import { EngagementModelsPanel } from '@/features/aiAdmin/components/EngagementModelsPanel';
import { HistoryPanel, TrainPanel } from '@/features/aiAdmin/components/EngagementTraining';
import type { EngagementModel } from '@/features/aiAdmin/model/engagementModels';

afterEach(() => vi.restoreAllMocks());

test('real training explains excluded demo history and prevents training with no mature outcomes', async () => {
  vi.spyOn(engagementApi, 'trainingData').mockResolvedValue({
    rows: 0,
    companies: 0,
    nonRenewals: 0,
    associations: 30,
    excludedDemoObservations: 985,
    pendingObservations: 785,
    observationDates: 0,
  });
  const train = vi.spyOn(engagementApi, 'train');
  render(
    <MemoryRouter>
      <TrainPanel onTrained={vi.fn()} />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Đã loại 985 quan sát kiểm thử/)).toBeInTheDocument();
  expect(screen.getByText(/Chưa đủ dữ liệu: cần ít nhất 100 dòng/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Huấn luyện' })).toBeDisabled();
  expect(train).not.toHaveBeenCalled();
});

test('historical models remain selectable and open their metrics in a separate dialog', async () => {
  const user = userEvent.setup();
  const model: EngagementModel = {
    id: 'old',
    modelVersion: 'legacy',
    source: 'OBSERVED',
    synthetic: false,
    isActive: false,
    threshold: 0.2,
    trainedThreshold: 0.2,
    thresholdSource: 'TRAINED',
    thresholdCurve: [],
    trainedAt: '2026-11-18T03:00:00Z',
    metrics: {},
    parameters: { unscorable_rows: 3 },
    trainingRows: 618,
    positiveRows: 251,
  };
  render(
    <MemoryRouter>
      <HistoryPanel models={[model]} onChanged={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.getByText('Dữ liệu hiệp hội (bản cũ)')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Kích hoạt' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'legacy' }));
  expect(screen.getByRole('dialog', { name: 'Chi tiết mô hình' })).toBeVisible();
  expect(screen.getByText(/Đã loại 3 dòng/)).toBeVisible();
  expect(screen.getByText(/chưa được kiểm định chéo/)).toBeVisible();
  expect(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Kích hoạt' }),
  ).toBeDisabled();
});

const historyModel = (overrides: Partial<EngagementModel> = {}): EngagementModel => ({
  id: 'old',
  modelVersion: 'old-model',
  source: 'SYNTHETIC',
  synthetic: true,
  isActive: false,
  threshold: 0.65,
  trainedThreshold: 0.65,
  thresholdSource: 'TRAINED',
  thresholdCurve: [],
  metrics: {},
  parameters: {},
  trainingRows: 1000,
  positiveRows: 300,
  trainedAt: '2026-11-18T03:00:00Z',
  ...overrides,
});

test('deletion requires confirmation, cancellation is safe, and successful deletion refreshes history', async () => {
  const user = userEvent.setup();
  const remove = vi.spyOn(engagementApi, 'remove').mockResolvedValue({ deleted: true });
  const onChanged = vi.fn();
  render(
    <MemoryRouter>
      <HistoryPanel models={[historyModel()]} onChanged={onChanged} />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole('button', { name: 'Xóa mô hình old-model' }));
  expect(remove).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(remove).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'old-model' }));
  const detail = screen.getByRole('dialog', { name: 'Chi tiết mô hình' });
  expect(within(detail).getByText('Mô phỏng')).toBeVisible();
  await user.click(within(detail).getByRole('button', { name: 'Xóa mô hình' }));
  await user.click(screen.getByRole('button', { name: 'Xóa mô hình' }));
  expect(remove).toHaveBeenCalledWith('old', expect.any(AbortSignal));
  expect(onChanged).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a serving model cannot be deleted and backend conflicts keep the confirmation open', async () => {
  const user = userEvent.setup();
  const remove = vi
    .spyOn(engagementApi, 'remove')
    .mockRejectedValue(
      new AppError({ category: 'conflict', code: 'AI_ENGAGEMENT_MODEL_IN_USE', status: 409 }),
    );
  const onChanged = vi.fn();
  render(
    <MemoryRouter>
      <HistoryPanel
        models={[
          historyModel(),
          historyModel({
            id: 'active',
            modelVersion: 'serving',
            isActive: true,
          }),
        ]}
        onChanged={onChanged}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole('button', { name: 'Xóa mô hình serving' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Xóa mô hình old-model' }));
  await user.click(screen.getByRole('button', { name: 'Xóa mô hình' }));
  expect(await screen.findByText(/Mô hình đang được dùng để phân loại/)).toBeVisible();
  expect(remove).toHaveBeenCalledOnce();
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(onChanged).not.toHaveBeenCalled();
});

test('advanced settings edited in their dialog are kept and any source can activate after training', async () => {
  const user = userEvent.setup();
  vi.spyOn(engagementApi, 'trainingData').mockResolvedValue({
    rows: 0,
    companies: 0,
    nonRenewals: 0,
    associations: 0,
    excludedDemoObservations: 0,
    pendingObservations: 0,
    observationDates: 0,
  });
  const train = vi.spyOn(engagementApi, 'train').mockResolvedValue({
    modelVersion: 'preview',
    metrics: {},
    isActive: true,
  } as EngagementModel);
  const onTrained = vi.fn();
  render(
    <MemoryRouter>
      <TrainPanel onTrained={onTrained} />
    </MemoryRouter>,
  );
  await user.selectOptions(screen.getByRole('combobox', { name: 'Nguồn dữ liệu' }), 'SYNTHETIC');
  expect(screen.queryByLabelText('LR: hệ số C')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tham số nâng cao' }));
  const advanced = screen.getByRole('dialog', { name: 'Tham số thuật toán' });
  await user.clear(within(advanced).getByLabelText('LR: hệ số C'));
  await user.type(within(advanced).getByLabelText('LR: hệ số C'), '25');
  await user.click(within(advanced).getByRole('button', { name: 'Xong' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Đã chỉnh khác mặc định')).toBeVisible();
  expect(screen.getByLabelText('Cảnh báo đúng tối thiểu (%)')).toHaveValue(60);
  await user.clear(screen.getByLabelText('Phát hiện tối thiểu (%)'));
  await user.type(screen.getByLabelText('Phát hiện tối thiểu (%)'), '57');
  await user.click(
    screen.getByRole('checkbox', { name: 'Dùng mô hình này ngay sau khi huấn luyện' }),
  );
  await user.click(screen.getByRole('button', { name: 'Huấn luyện' }));
  expect(train).toHaveBeenCalledWith(
    expect.objectContaining({
      source: 'SYNTHETIC',
      activate: true,
      parameters: expect.objectContaining({ lrC: 25, targetPrecision: 0.6, minimumRecall: 0.57 }),
    }),
    expect.any(AbortSignal),
  );
  expect(onTrained).toHaveBeenCalledOnce();
});

test('shows the assumptions behind simulated alert quality for the active model', async () => {
  vi.spyOn(engagementApi, 'schedule').mockRejectedValue(new Error('unavailable'));
  vi.spyOn(engagementApi, 'models').mockResolvedValue([
    historyModel({
      isActive: true,
      metrics: { quality: { validation: { precision_at_10pct: 0.24, b2b_recall: 0.48 } } },
    }),
  ]);
  render(
    <MemoryRouter>
      <EngagementModelsPanel />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Nếu 10% hội viên/)).toHaveTextContent('24%');
  expect(screen.getByText(/Khi chỉ có dữ liệu B2B/)).toHaveTextContent('48%');
});
