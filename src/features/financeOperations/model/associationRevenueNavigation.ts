import { isCalendarDate, todayInVietnam } from '@/shared/utils/vietnamDate';

export function revenuePeriod(search: URLSearchParams) {
  const today = todayInVietnam();
  const fromDate = search.get('fromDate') ?? today.slice(0, 7) + '-01';
  const toDate = search.get('toDate') ?? today;
  return {
    fromDate,
    toDate,
    valid: isCalendarDate(fromDate) && isCalendarDate(toDate) && fromDate <= toDate,
  };
}
