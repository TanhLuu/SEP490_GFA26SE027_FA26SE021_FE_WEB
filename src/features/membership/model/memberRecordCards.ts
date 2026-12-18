import type { StatusTone } from '@/shared/ui';
import { text, type Row } from '@/shared/types/records';

/** Where a purchased package term stands today (the API keeps only PENDING / PAID / VOID). */
export type PackageTermState = 'active' | 'upcoming' | 'pending' | 'ended' | 'replaced' | 'void';

export interface PackageTermView {
  state: PackageTermState;
  label: string;
  tone: StatusTone;
  /** Share of the term already used, 0–1, only while it runs. */
  progress: number | null;
  /** Whole days left, only while it runs. */
  daysLeft: number | null;
}

const DAY = 86_400_000;

const LABELS: Record<PackageTermState, { label: string; tone: StatusTone }> = {
  active: { label: 'Đang hiệu lực', tone: 'success' },
  upcoming: { label: 'Đã thanh toán, chưa bắt đầu', tone: 'info' },
  pending: { label: 'Chờ thanh toán', tone: 'warning' },
  ended: { label: 'Đã kết thúc', tone: 'neutral' },
  replaced: { label: 'Đã thay bằng gói khác', tone: 'neutral' },
  void: { label: 'Đã hủy', tone: 'neutral' },
};

function time(row: Row, key: string): number | null {
  const value = Date.parse(text(row, key));
  return Number.isNaN(value) ? null : value;
}

export function packageTermView(row: Row, now: number): PackageTermView {
  const status = text(row, 'status');
  const starts = time(row, 'startsAt');
  const ends = time(row, 'endsAt');
  let state: PackageTermState;
  if (status === 'VOID') state = 'void';
  else if (status === 'PENDING') state = 'pending';
  else if (time(row, 'replacedAt') !== null) state = 'replaced';
  else if (ends !== null && ends <= now) state = 'ended';
  else if (starts !== null && starts > now) state = 'upcoming';
  else state = 'active';
  const running = state === 'active' && starts !== null && ends !== null && ends > starts;
  return {
    state,
    ...LABELS[state],
    progress: running ? Math.min(1, Math.max(0, (now - starts) / (ends - starts))) : null,
    daysLeft: running ? Math.max(0, Math.ceil((ends - now) / DAY)) : null,
  };
}

/** The running term first, then the newest purchases. */
export function orderPackageTerms(rows: readonly Row[], now: number): Row[] {
  const rank = (row: Row) => (packageTermView(row, now).state === 'active' ? 0 : 1);
  return [...rows].sort(
    (a, b) => rank(a) - rank(b) || (time(b, 'createdAt') ?? 0) - (time(a, 'createdAt') ?? 0),
  );
}

/** Membership history, newest first. */
export function orderHistory(rows: readonly Row[]): Row[] {
  return [...rows].sort((a, b) => (time(b, 'occurredAt') ?? 0) - (time(a, 'occurredAt') ?? 0));
}

export const membershipStatusTone: Record<string, StatusTone> = {
  PENDING_FEE: 'warning',
  ACTIVE: 'success',
  EXPIRED: 'neutral',
  SUSPENDED: 'danger',
  CANCELLED: 'neutral',
};

const DATE = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function formatTermDate(value: string): string | null {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : DATE.format(parsed);
}
