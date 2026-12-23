import { addDays, isCalendarDate, todayInVietnam } from '@/shared/utils/vietnamDate';

export interface InvoicePeriod {
  fromDate: string;
  toDate: string;
}
const MAX_DAYS = 366;

/** Quick choices of the period filter, on the Vietnam calendar. */
export function periodPresets(today = todayInVietnam()) {
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(monthStart, -1);
  return [
    { value: 'month', label: 'Tháng này', fromDate: monthStart, toDate: today },
    {
      value: 'last-month',
      label: 'Tháng trước',
      fromDate: `${lastMonthEnd.slice(0, 7)}-01`,
      toDate: lastMonthEnd,
    },
    { value: 'days-30', label: '30 ngày qua', fromDate: addDays(today, -29), toDate: today },
    { value: 'year', label: 'Năm nay', fromDate: `${today.slice(0, 4)}-01-01`, toDate: today },
  ];
}

/** Both dates or none: a half-filled or malformed address means every date. */
export function periodFromUrl(params: URLSearchParams): InvoicePeriod | null {
  const fromDate = params.get('fromDate') ?? '';
  const toDate = params.get('toDate') ?? '';
  return isCalendarDate(fromDate) && isCalendarDate(toDate) ? { fromDate, toDate } : null;
}

/** Why a period cannot be listed, in the words shown to the person; null when it can. */
export function periodProblem(period: InvoicePeriod | null): string | null {
  if (!period) return null;
  if (period.fromDate > period.toDate) return 'Ngày bắt đầu không được sau ngày kết thúc.';
  return addDays(period.fromDate, MAX_DAYS) <= period.toDate
    ? 'Mỗi lần chỉ xem tối đa 1 năm. Hãy chọn khoảng ngày ngắn hơn.'
    : null;
}

const day = (value: string) => value.split('-').reverse().join('/');
export function periodLabel(period: InvoicePeriod | null): string {
  return period
    ? `Phát hành từ ${day(period.fromDate)} đến ${day(period.toDate)}`
    : 'Từ trước đến nay';
}
