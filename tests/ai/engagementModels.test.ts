import { expect, test } from 'vitest';
import {
  modelSourceLabel,
  qualityItems,
  testMetrics,
  type EngagementModel,
} from '@/features/aiAdmin/model/engagementModels';

test('WEB-AI-006 [N] the two figures shown first are the precision and recall of the test group', () => {
  const model = {
    metrics: {
      test: { auc: 0.73, precision: 0.645, recall: 0.697 },
      validation: { precision: 0.1 },
    },
  } as unknown as EngagementModel;
  expect(testMetrics(model).auc).toBe(0.73);
  expect(qualityItems(model).map((item) => [item.label, item.value])).toEqual([
    ['Cảnh báo đúng', '65%'],
    ['Phát hiện', '70%'],
  ]);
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
