import { expect, test } from 'vitest';
import {
  activationIssue,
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

test('activation protects observed models and compares validation within a source', () => {
  const part = { rows: 30, companies: 20, non_renewals: 10 };
  const model = (auc: number, synthetic = false): EngagementModel => ({
    id: 'candidate',
    modelVersion: 'v1',
    source: synthetic ? 'SYNTHETIC' : 'OBSERVED',
    synthetic,
    isActive: false,
    threshold: 0.5,
    trainedThreshold: 0.5,
    thresholdSource: 'TRAINED',
    thresholdCurve: [],
    parameters: {},
    trainingRows: 150,
    positiveRows: 50,
    createdByAccountId: null,
    trainedAt: '2026-11-18T03:00:00Z',
    metrics: {
      data: { validation: part, test: part },
      validation: { auc },
      cross_validation: { folds: 5, auc: 0.8 },
      quality: { validation: { targets_met: 1, stress_passed: 1 } },
    },
  });
  const failed = model(0.8);
  failed.metrics.quality = { validation: { targets_met: 1, stress_passed: 0 } };
  expect(activationIssue(failed)).toContain('thiếu dữ liệu');
  const small = model(0.8);
  small.metrics.data = { validation: part, test: { ...part, companies: 19 } };
  expect(activationIssue(small)).toContain('Chưa đủ dữ liệu');
  expect(activationIssue(model(0.76), model(0.8))).toBeNull();
  expect(activationIssue(model(0.7), model(0.8))).toContain('AUC');
  expect(activationIssue(model(0.9, true), model(0.7))).toContain('mô phỏng');
});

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
  expect(parameterErrors({ ...DEFAULT_PARAMETERS, lrC: 101 }, 'SYNTHETIC')).toBe(
    'LR: hệ số C phải trong khoảng 0,01–100; nhỏ hơn thì mô hình đơn giản hơn.',
  );
  expect(parameterErrors({ ...DEFAULT_PARAMETERS, companies: 49 }, 'SYNTHETIC')).toContain(
    'Số doanh nghiệp mô phỏng',
  );
});
test('WEB-AI-006 [N] the threshold slider reads the nearest validation point and the selected model metrics', () => {
  expect(pointAt(curve, 0.51)?.threshold).toBe(0.5);
  expect(pointAt([], 0.5)).toBeNull();
  const model = {
    metrics: {
      test: { auc: 0.73 },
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
  for (const protocol of [2, 3]) {
    expect(modelSourceLabel({ ...model, metrics: { quality: { validation: { protocol } } } })).toBe(
      'Kỳ hội viên đã đối chiếu',
    );
  }
  expect(modelStatus(model).label).toBe('Chưa sử dụng');
  expect(modelStatus({ ...model, isActive: true }).label).toBe('Đang dùng');
});
