import { getErrorMessage, normalizeError } from '@/core/errors';

type Scores = Record<string, number>;

/** The member non-renewal classifier, trained offline and shipped with the AI service. */
export interface EngagementModel {
  modelVersion: string;
  source: 'SYNTHETIC' | 'OBSERVED';
  synthetic: boolean;
  trainedAt: string;
  /** Members at or above this non-renewal probability are flagged, in every association. */
  threshold: number;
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

/** When the classification runs, shared by every association (Insights). */
export interface EngagementSchedule {
  enabled: boolean;
  intervalHours: number;
  runAtHour: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  version: number;
}

export type EngagementScheduleChange = Omit<EngagementSchedule, 'lastRunAt' | 'nextRunAt'>;

const MESSAGES: Record<string, string> = {
  AI_ADMIN_UNAVAILABLE: 'Không kết nối được dịch vụ AI. Vui lòng thử lại.',
  SCHEDULE_VERSION_CONFLICT: 'Cài đặt vừa được thay đổi ở nơi khác. Tải lại trang rồi lưu tiếp.',
  INVALID_SCHEDULE: 'Khoảng cách chạy từ 1 đến 168 giờ, giờ chạy từ 0 đến 23.',
};

export function engagementError(failure: unknown) {
  const error = normalizeError(failure);
  return (error.code ? MESSAGES[error.code] : undefined) ?? getErrorMessage(error);
}
