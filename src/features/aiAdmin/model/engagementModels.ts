import { getErrorMessage, normalizeError } from '@/core/errors';

/** Member non-renewal classifiers trained and switched by Super Admin (ai-service via Platform). */
export type ModelSource = 'SYNTHETIC' | 'OBSERVED';
type Scores = Record<string, number>;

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
  threshold: number;
  trainedThreshold: number;
  thresholdSource: 'TRAINED' | 'MANUAL';
  thresholdCurve: ThresholdPoint[];
  metrics: {
    test?: Scores;
    validation?: Scores;
    cross_validation?: Scores;
    data?: Record<string, Scores>;
    quality?: Record<string, Scores>;
    baseline?: Record<string, Scores>;
  };
  /** Snake-case keys as trained: companies, seed, lr_c, … */
  parameters: Record<string, number>;
  trainingRows: number;
  positiveRows: number;
  trainedAt: string;
}

export function activationIssue(model: EngagementModel, active?: EngagementModel): string | null {
  const metrics = model.metrics;
  const cv = metrics?.cross_validation;
  if (!cv) return 'Bản cũ chưa được kiểm định chéo nên không dùng được. Hãy huấn luyện bản mới.';
  const data = model.metrics.data;
  for (const part of [data?.validation, data?.test]) {
    const rows = part?.rows ?? 0;
    const positives = part?.non_renewals ?? 0;
    if (rows < 30 || (part?.companies ?? 0) < 20 || Math.min(positives, rows - positives) < 10)
      return 'Chưa đủ dữ liệu để kích hoạt. Mỗi tập kiểm định và kiểm thử cần ít nhất 30 mẫu từ 20 doanh nghiệp, với ít nhất 10 mẫu gia hạn và 10 mẫu không gia hạn.';
  }
  if (model.metrics.quality?.validation?.stress_passed !== 1)
    return 'Mô hình chưa qua kiểm tra khi thiếu dữ liệu hoặc khi hội viên tăng số lần tham gia. Hãy huấn luyện lại trước khi kích hoạt.';
  const auc = metrics?.validation?.auc ?? 0;
  if (
    (cv.folds ?? 0) < 3 ||
    (cv.auc ?? 0) <= 0.5 ||
    auc <= 0.5 ||
    model.metrics.quality?.validation?.targets_met !== 1
  )
    return 'Mô hình chưa đạt mục tiêu cảnh báo đã đặt khi huấn luyện.';
  if (!active) return null;
  if (active.synthetic !== model.synthetic)
    return model.synthetic
      ? 'Không thể thay mô hình dùng dữ liệu thực bằng mô hình mô phỏng.'
      : null;
  const previous = active.metrics?.validation?.auc;
  return previous !== undefined && auc < previous - 0.05
    ? 'Khả năng phân biệt (AUC) kém mô hình đang dùng quá 0,05.'
    : null;
}

export interface TrainingParameters {
  companies: number;
  observationsPerCompany: number;
  seed: number;
  lrC: number;
  targetPrecision: number;
  minimumRecall: number;
  maximumFlaggedShare: number;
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
  /** Typed and shown as a percentage, sent as a fraction. */
  percent?: boolean;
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
  {
    key: 'targetPrecision',
    label: 'Cảnh báo đúng tối thiểu (%)',
    hint: '5–95%',
    min: 0.05,
    max: 0.95,
    step: 0.01,
    percent: true,
  },
  {
    key: 'minimumRecall',
    label: 'Phát hiện tối thiểu (%)',
    hint: '5–95%',
    min: 0.05,
    max: 0.95,
    step: 0.01,
    percent: true,
  },
  {
    key: 'maximumFlaggedShare',
    label: 'Hội viên bị gắn cờ tối đa (%)',
    hint: '5–95%',
    min: 0.05,
    max: 0.95,
    step: 0.01,
    percent: true,
  },
];

export const DEFAULT_PARAMETERS: TrainingParameters = {
  companies: 400,
  observationsPerCompany: 5,
  seed: 20261108,
  lrC: 1,
  targetPrecision: 0.6,
  minimumRecall: 0.5,
  maximumFlaggedShare: 0.4,
};

export const SOURCE_LABELS: Record<ModelSource, string> = {
  SYNTHETIC: 'Mô phỏng',
  OBSERVED: 'Kỳ hội viên đã đối chiếu',
};

export function modelSourceLabel(model: EngagementModel): string {
  if (model.source === 'OBSERVED' && (model.metrics.quality?.validation?.protocol ?? 0) < 2)
    return 'Dữ liệu hiệp hội (bản cũ)';
  return SOURCE_LABELS[model.source];
}

export function modelStatus(model: EngagementModel): {
  label: string;
  tone: 'success' | 'neutral';
} {
  if (model.isActive) return { label: 'Đang dùng', tone: 'success' };
  return { label: 'Chưa sử dụng', tone: 'neutral' };
}

export function parameterErrors(values: TrainingParameters, source: ModelSource): string | null {
  for (const field of PARAMETER_FIELDS) {
    if (field.syntheticOnly && source !== 'SYNTHETIC') continue;
    const value = values[field.key];
    if (!Number.isFinite(value) || value < field.min || value > field.max)
      return `${field.label} phải trong khoảng ${field.hint}.`;
  }
  return null;
}

/** The validation point closest to a threshold (new models sample every 0,01). */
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

export const testMetrics = (model: EngagementModel) => model.metrics?.test ?? {};

/** The two figures a non-technical reader needs; the statistics behind them stay in the technical part. */
export function qualityItems(model: EngagementModel) {
  const metrics = testMetrics(model);
  return [
    {
      label: 'Cảnh báo đúng',
      value: percent(metrics.precision),
      hint: 'Trong số bị gắn cờ, thật sự không gia hạn',
    },
    {
      label: 'Phát hiện',
      value: percent(metrics.recall),
      hint: 'Trong số không gia hạn, đã được gắn cờ trước',
    },
  ];
}

/** Anonymised, labelled outcomes of the associations that agreed to share (Insights). */
export interface TrainingData {
  rows: number;
  companies: number;
  nonRenewals: number;
  associations: number;
  excludedDemoObservations: number;
  pendingObservations: number;
  observationDates: number;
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
  if (data.observationDates < 3)
    return 'Cần quan sát từ ít nhất 3 ngày khác nhau để tách học và kiểm tra theo thời gian.';
  return null;
}

export interface EngagementSchedule {
  enabled: boolean;
  intervalHours: number;
  runAtHour: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  version: number;
}

const MESSAGES: Record<string, string> = {
  AI_ENGAGEMENT_MODEL_IN_USE:
    'Mô hình đang được dùng để phân loại. Kích hoạt một bản đủ điều kiện khác trước khi xóa.',
  AI_TRAINING_DATA_UNAVAILABLE:
    'Không tải được dữ liệu huấn luyện từ các hiệp hội. Vui lòng thử lại.',
  AI_TRAINING_DATA_UNVERIFIED:
    'Dữ liệu huấn luyện chưa được đối chiếu với kỳ hội viên đã thanh toán nên chưa dùng được.',
  AI_ENGAGEMENT_INVALID_INPUT:
    'Kiểm tra dữ liệu huấn luyện (ít nhất 100 dòng, 30 doanh nghiệp, mỗi kết quả có ít nhất 10 dòng) và điều kiện kích hoạt mô hình.',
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
