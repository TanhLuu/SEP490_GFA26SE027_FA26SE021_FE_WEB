import { expect, test } from 'vitest';
import {
  modelSourceLabel,
  pointAt,
  testMetrics,
  type EngagementModel,
} from '@/features/aiAdmin/model/engagementModels';

const curve = [0.2, 0.22, 0.5, 0.52].map((threshold) => ({
  threshold,
  precision: threshold,
  recall: 1 - threshold,
  f1: 0.5,
  flaggedShare: 1 - threshold,
}));

test('WEB-AI-006 [N] the threshold slider reads the nearest validation point and the model metrics', () => {
  expect(pointAt(curve, 0.51)?.threshold).toBe(0.5);
  expect(pointAt([], 0.5)).toBeNull();
  const model = { metrics: { test: { auc: 0.73 } } } as unknown as EngagementModel;
  expect(testMetrics(model).auc).toBe(0.73);
});

test('the source label never presents simulated rows as real ones', () => {
  const model = {
    synthetic: true,
    trainingRows: 9983,
    parameters: { input_rows: 10000 },
  } as unknown as EngagementModel;
  expect(modelSourceLabel(model)).toBe('Dữ liệu mô phỏng 10.000 dòng');
  expect(modelSourceLabel({ ...model, synthetic: false, parameters: {} })).toBe(
    'Dữ liệu gia hạn thật 9.983 dòng',
  );
});
