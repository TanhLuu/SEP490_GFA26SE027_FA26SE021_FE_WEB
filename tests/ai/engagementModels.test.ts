import { expect, test } from 'vitest';
import {
  DEFAULT_PARAMETERS,
  SOURCE_LABELS,
  trainingDataShortfall,
  parameterErrors,
  pointAt,
  testMetrics,
  type EngagementModel,
  modelStatus,
  modelSourceLabel,
} from '@/features/aiAdmin/model/engagementModels';

const curve = [0.2, 0.22, 0.5, 0.52].map((threshold) => ({
  threshold,
  precision: threshold,
  recall: 1 - threshold,
  f1: 0.5,
  flaggedShare: 1 - threshold,
}));

test('WEB-AI-004 [N] default training parameters are valid; simulated-only fields are ignored for CSV', () => {
  expect(parameterErrors(DEFAULT_PARAMETERS, 'SYNTHETIC')).toBeNull();
  expect(parameterErrors({ ...DEFAULT_PARAMETERS, companies: 0 }, 'OBSERVED')).toBeNull();
});
test('WEB-AI-005 [B] out-of-range parameters are named before sending', () => {
  expect(parameterErrors({ ...DEFAULT_PARAMETERS, rfTrees: 501 }, 'SYNTHETIC')).toBe(
    'RF: số cây phải trong khoảng 10–500.',
  );
  expect(parameterErrors({ ...DEFAULT_PARAMETERS, companies: 49 }, 'SYNTHETIC')).toContain(
    'Số doanh nghiệp mô phỏng',
  );
});
test('WEB-AI-006 [N] the threshold slider reads the nearest validation point and the selected model metrics', () => {
  expect(pointAt(curve, 0.51)?.threshold).toBe(0.5);
  expect(pointAt([], 0.5)).toBeNull();
  const model = {
    selectedAlgorithm: 'random_forest',
    metrics: {
      random_forest: { test: { auc: 0.73 } },
      logistic_regression: { test: { auc: 0.72 } },
    },
  } as unknown as EngagementModel;
  expect(testMetrics(model).auc).toBe(0.73);
});

test('WEB-AI-007 [B] pooled real data below the training minimum is explained before sending', () => {
  const base = {
    rows: 150,
    companies: 40,
    nonRenewals: 20,
    associations: 2,
    csv: '',
    excludedDemoObservations: 0,
    pendingObservations: 0,
    outcomeSource: 'PAID_MEMBERSHIP_TERMS_V1',
    observationDates: 3,
  };
  expect(trainingDataShortfall(base)).toBeNull();
  expect(trainingDataShortfall({ ...base, associations: 0 })).toBe(
    'Chưa có hiệp hội nào đồng ý chia sẻ dữ liệu.',
  );
  expect(trainingDataShortfall({ ...base, nonRenewals: 9 })).toContain('Chưa đủ dữ liệu');
  expect(SOURCE_LABELS.OBSERVED).toBe('Kỳ hội viên đã đối chiếu');
});

test('historical source labels remain descriptive while status only tracks active selection', () => {
  const model = {
    source: 'OBSERVED',
    isActive: false,
    metrics: {},
  } as EngagementModel;
  expect(modelSourceLabel(model)).toBe('Dữ liệu hiệp hội (bản cũ)');
  expect(modelStatus(model).label).toBe('Chưa sử dụng');
  expect(modelStatus({ ...model, isActive: true }).label).toBe('Đang dùng');
});
