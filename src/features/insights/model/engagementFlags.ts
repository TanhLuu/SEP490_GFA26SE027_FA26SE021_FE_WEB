import type { StatusTone } from '@/shared/ui';
import type { EngagementClassification, EngagementFlag, EngagementSort } from './contracts';

export const CLASSIFICATION_LABELS: Record<
  EngagementClassification,
  { label: string; tone: StatusTone }
> = {
  NEEDS_ATTENTION: { label: 'Cần quan tâm', tone: 'danger' },
  NORMAL: { label: 'Bình thường', tone: 'success' },
  INSUFFICIENT_DATA: { label: 'Chưa đủ dữ liệu', tone: 'neutral' },
};

export const classificationLabel = (flag: EngagementFlag | null | undefined) =>
  flag
    ? CLASSIFICATION_LABELS[flag.classification]
    : { label: 'Chưa phân loại', tone: 'neutral' as StatusTone };

export function membershipTermLabel(flag: EngagementFlag | null | undefined): string {
  if (flag?.alreadyRenewed) return 'Đã gia hạn';
  const days = flag?.daysToTermEnd;
  return days === null || days === undefined ? '—' : `Còn ${days} ngày`;
}

export const SORT_LABELS: Record<EngagementSort, string> = {
  name: 'Tên doanh nghiệp',
  attention: 'Cần quan tâm trước',
  priority: 'Ưu tiên chăm sóc',
  term_end: 'Sắp hết hạn trước',
};

export function careLabel(flag?: EngagementFlag | null) {
  if (flag?.classification !== 'NEEDS_ATTENTION' || flag.alreadyRenewed) return null;
  return flag.carePriority === 3
    ? 'Ưu tiên rất cao'
    : flag.carePriority === 2
      ? 'Ưu tiên cao'
      : 'Theo dõi';
}

export const ACTIVITY_LABELS: Record<string, string> = {
  EVENTS_ATTENDED: 'Sự kiện đã điểm danh',
  COMMUNITY_PARTICIPATIONS: 'Khảo sát/biểu quyết',
  B2B_POSTS_PUBLISHED: 'Bài giao thương',
  B2B_CONNECTIONS_MADE: 'Kết nối',
};

/** "3 → 1 ↓": thirty days before, then the last thirty days; null now means the activity did not apply. */
export function activityTrend(current: number | null, previous: number | null): string {
  if (current === null) return 'Không áp dụng';
  const before = previous ?? 0;
  const arrow = current > before ? '↑' : current < before ? '↓' : '=';
  return `${before} → ${current} ${arrow}`;
}

export const percent = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : `${Math.round(value * 100)}%`;

/** Change against an earlier count, e.g. "+2 so với tháng trước"; empty when unknown. */
export function delta(now: number, before: number | null | undefined, period: string): string {
  if (before === null || before === undefined) return '';
  const change = now - before;
  if (change === 0) return `Không đổi so với ${period}`;
  return `${change > 0 ? '+' : ''}${change} so với ${period}`;
}
