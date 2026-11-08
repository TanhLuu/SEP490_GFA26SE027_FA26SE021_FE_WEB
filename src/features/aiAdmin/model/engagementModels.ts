import { getErrorMessage, normalizeError } from '@/core/errors';

/** Member non-renewal classifiers trained and switched by Super Admin (ai-service via Platform). */
export type ModelSource = 'SYNTHETIC' | 'CSV' | 'OBSERVED';
export type Algorithm = 'logistic_regression' | 'random_forest';

export interface ThresholdPoint {
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  flaggedShare: number;
}

export interface EngagementModel {
  id: string;
  modelVersion: string;
  source: ModelSource;
  synthetic: boolean;
  isActive: boolean;
  selectedAlgorithm: Algorithm;
  threshold: number;
  trainedThreshold: number;
  thresholdSource: 'TRAINED' | 'MANUAL';
  thresholdCurve: ThresholdPoint[];
  /** `{ logistic_regression | random_forest: { validation | test: { auc, f1, precision, recall, brier } } }`. */
  metrics: Record<string, Record<string, Record<string, number>>>;
  /** Snake-case keys as trained: companies, seed, rf_trees, … */
  parameters: Record<string, number>;
  trainingRows: number;
  positiveRows: number;
  createdByAccountId: string | null;
  trainedAt: string;
}

export interface TrainingParameters {
  companies: number;
  observationsPerCompany: number;
  seed: number;
  lrC: number;
  rfTrees: number;
  rfMaxDepth: number;
  rfMinSamplesLeaf: number;
}

/** Same bounds as Platform and the AI service validate. */
export const PARAMETER_FIELDS: readonly {
  key: keyof TrainingParameters;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  syntheticOnly?: boolean;
}[] = [
  {
    key: 'companies',
    label: 'Số doanh nghiệp mô phỏng',
    hint: '50–2.000',
    min: 50,
    max: 2000,
    step: 1,
    syntheticOnly: true,
  },
  {
    key: 'observationsPerCompany',
    label: 'Số lần quan sát mỗi doanh nghiệp',
    hint: '1–10',
    min: 1,
    max: 10,
    step: 1,
    syntheticOnly: true,
  },
  {
    key: 'seed',
    label: 'Seed ngẫu nhiên',
    hint: 'Cùng seed cho cùng kết quả',
    min: 1,
    max: 2147483647,
    step: 1,
  },
  {
    key: 'lrC',
    label: 'LR: hệ số C',
    hint: '0,01–100; nhỏ hơn thì mô hình đơn giản hơn',
    min: 0.01,
    max: 100,
    step: 0.01,
  },
  { key: 'rfTrees', label: 'RF: số cây', hint: '10–500', min: 10, max: 500, step: 1 },
  { key: 'rfMaxDepth', label: 'RF: độ sâu tối đa', hint: '2–12', min: 2, max: 12, step: 1 },
  {
    key: 'rfMinSamplesLeaf',
    label: 'RF: số mẫu tối thiểu ở lá',
    hint: '1–50',
    min: 1,
    max: 50,
    step: 1,
  },
];

export const DEFAULT_PARAMETERS: TrainingParameters = {
  companies: 400,
  observationsPerCompany: 5,
  seed: 20261108,
  lrC: 1,
  rfTrees: 150,
  rfMaxDepth: 6,
  rfMinSamplesLeaf: 5,
};

export const ALGORITHM_LABELS: Record<Algorithm, string> = {
  logistic_regression: 'Hồi quy logistic (LR)',
  random_forest: 'Rừng ngẫu nhiên (RF)',
};

export const SOURCE_LABELS: Record<ModelSource, string> = {
  SYNTHETIC: 'Mô phỏng',
  CSV: 'CSV tải lên',
  OBSERVED: 'Dữ liệu thật các hiệp hội',
};

export const CSV_COLUMNS =
  'company_key,events_attended,community_participations,b2b_posts_published,b2b_connections_made,previous_total,days_to_term_end,non_renewal';

export function parameterErrors(values: TrainingParameters, source: ModelSource): string | null {
  for (const field of PARAMETER_FIELDS) {
    if (field.syntheticOnly && source !== 'SYNTHETIC') continue;
    const value = values[field.key];
    if (!Number.isFinite(value) || value < field.min || value > field.max)
      return `${field.label} phải trong khoảng ${field.hint}.`;
  }
  return null;
}

/** The validation point closest to a threshold (the curve is sampled every 0,02). */
export function pointAt(
  curve: readonly ThresholdPoint[],
  threshold: number,
): ThresholdPoint | null {
  let best: ThresholdPoint | null = null;
  for (const point of curve)
    if (!best || Math.abs(point.threshold - threshold) < Math.abs(best.threshold - threshold))
      best = point;
  return best;
}

export const percent = (value: number | undefined) =>
  value === undefined ? '—' : `${Math.round(value * 100)}%`;

export const testMetrics = (model: EngagementModel) =>
  model.metrics[model.selectedAlgorithm]?.test ?? {};

/** Anonymised, labelled outcomes of the associations that agreed to share (Insights). */
export interface TrainingData {
  rows: number;
  companies: number;
  nonRenewals: number;
  associations: number;
  csv: string;
}

/** Same minimum the AI service requires to train and evaluate. */
export function trainingDataShortfall(data: TrainingData): string | null {
  if (data.associations === 0) return 'Chưa có hiệp hội nào đồng ý chia sẻ dữ liệu.';
  if (
    data.rows < 100 ||
    data.companies < 30 ||
    data.nonRenewals < 10 ||
    data.rows - data.nonRenewals < 10
  )
    return 'Chưa đủ dữ liệu: cần ít nhất 100 dòng, 30 doanh nghiệp, 10 trường hợp gia hạn và 10 trường hợp không gia hạn.';
  return null;
}

export interface EngagementSchedule {
  enabled: boolean;
  intervalHours: number;
  runAtHour: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  updatedAt: string;
  updatedByAccountId: string | null;
  version: number;
}

const MESSAGES: Record<string, string> = {
  AI_ENGAGEMENT_INVALID_INPUT:
    'Không huấn luyện được: dữ liệu chưa đủ (cần ít nhất 100 dòng, 30 doanh nghiệp, mỗi kết quả có ít nhất 10 dòng) hoặc tệp CSV sai cột.',
  AI_ENGAGEMENT_MODEL_NOT_FOUND: 'Mô hình không còn tồn tại. Hãy tải lại danh sách.',
  AI_ADMIN_UNAVAILABLE:
    'Không kết nối được dịch vụ AI hoặc huấn luyện quá thời gian. Vui lòng thử lại.',
  SCHEDULE_VERSION_CONFLICT: 'Lịch chạy vừa được người khác thay đổi. Tải lại rồi lưu tiếp.',
  INVALID_SCHEDULE: 'Khoảng cách chạy từ 1 đến 168 giờ, giờ chạy từ 0 đến 23.',
};

export function engagementError(failure: unknown) {
  const error = normalizeError(failure);
  return (error.code ? MESSAGES[error.code] : undefined) ?? getErrorMessage(error);
}
