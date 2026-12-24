import { getErrorMessage, normalizeError } from '@/core/errors';

type Scores = Record<string, number>;

export interface ThresholdPoint {
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  flaggedShare: number;
}

/** The member non-renewal classifier, trained offline and shipped with the AI service. */
export interface EngagementModel {
  modelVersion: string;
  source: 'SYNTHETIC' | 'OBSERVED';
  synthetic: boolean;
  trainedAt: string;
  /** Suggested by training; the shared threshold the Super Admin chose is in the schedule. */
  threshold: number;
  thresholdCurve: ThresholdPoint[];
  metrics: {
    test?: Scores;
    validation?: Scores;
    cross_validation?: Scores;
    data?: Record<string, Scores>;
    quality?: Record<string, Scores>;
    baseline?: Record<string, Scores>;
  };
  /** Snake-case keys as trained: input_rows, seed, lr_c, … */
  parameters: Record<string, number>;
  trainingRows: number;
  positiveRows: number;
}

export function modelSourceLabel(model: EngagementModel): string {
  const rows = (model.parameters.input_rows ?? model.trainingRows).toLocaleString('vi-VN');
  return `${model.synthetic ? 'Dữ liệu mô phỏng' : 'Dữ liệu gia hạn thật'} ${rows} dòng`;
}

/** The validation point closest to a threshold. */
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

/** When the classification runs and the alert threshold, shared by every association (Insights). */
export interface EngagementSchedule {
  enabled: boolean;
  intervalHours: number;
  runAtHour: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  version: number;
  /** null uses the threshold suggested by training. */
  threshold: number | null;
}

export type EngagementScheduleChange = Omit<EngagementSchedule, 'lastRunAt' | 'nextRunAt'>;

const MESSAGES: Record<string, string> = {
  AI_ADMIN_UNAVAILABLE: 'Không kết nối được dịch vụ AI. Vui lòng thử lại.',
  SCHEDULE_VERSION_CONFLICT: 'Cài đặt vừa được thay đổi ở nơi khác. Tải lại trang rồi lưu tiếp.',
  INVALID_SCHEDULE: 'Khoảng cách chạy từ 1 đến 168 giờ, giờ chạy từ 0 đến 23.',
  INVALID_ENGAGEMENT_THRESHOLD: 'Ngưỡng gắn cờ phải từ 5% đến 95%.',
};

export function engagementError(failure: unknown) {
  const error = normalizeError(failure);
  return (error.code ? MESSAGES[error.code] : undefined) ?? getErrorMessage(error);
}
