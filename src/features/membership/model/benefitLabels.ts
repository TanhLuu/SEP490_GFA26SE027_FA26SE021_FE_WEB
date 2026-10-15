/**
 * Vietnamese wording for the benefit catalog enums. Values come from the API; an unknown value
 * (added in a newer Backend) falls back to its raw code instead of disappearing.
 */
const MEASURE: Record<string, string> = {
  COUNTER: 'Đếm số lần sử dụng',
  CONCURRENT: 'Đếm số đang mở cùng lúc',
};
const RESET: Record<string, string> = {
  NONE: 'Không đặt lại',
  MONTH: 'Đặt lại đầu mỗi tháng',
  TERM: 'Đặt lại mỗi kỳ hội viên',
};
const DEFAULT_WHEN_UNSET: Record<string, string> = {
  UNLIMITED: 'Được dùng, không giới hạn',
  NOT_INCLUDED: 'Không được dùng',
};
const SERVICES: Record<string, string> = {
  'b2b-networking-service': 'Kết nối B2B',
  'company-membership-service': 'Hội viên & trợ lý AI',
};

const label = (labels: Record<string, string>) => (value: string) => labels[value] ?? value;
export const measureLabel = label(MEASURE);
export const resetLabel = label(RESET);
export const defaultWhenUnsetLabel = label(DEFAULT_WHEN_UNSET);
export const serviceLabel = label(SERVICES);
