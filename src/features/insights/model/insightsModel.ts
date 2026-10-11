import { getErrorMessage, normalizeError } from '@/core/errors';
import type { StatusTone } from '@/shared/ui';
import type { ExportJobStatus, ReportAvailability, ReportCode, RiskLevel } from './contracts';

export const REPORT_LABELS: Record<ReportCode, string> = {
  MEMBERSHIP: 'Hội viên',
  EVENT_AND_COMMUNICATION: 'Sự kiện & truyền thông',
  TRADE_PROMOTION: 'Xúc tiến thương mại (B2B)',
  PAYMENT: 'Thanh toán',
  ENGAGEMENT: 'Mức độ gắn kết',
  PLATFORM: 'Nền tảng',
};

/** Names for the fixed Backend metric catalog (no catalog endpoint exists). Unknown codes show raw. */
export const METRIC_LABELS: Record<string, string> = {
  EVENT_TOTAL: 'Tổng số sự kiện',
  TENANTS_TOTAL: 'Tổng số hiệp hội',
  MEMBERSHIP_ACTIVE: 'Hội viên đang hoạt động',
  MEMBERSHIP_SUSPENDED: 'Hội viên tạm ngưng',
  MEMBERSHIP_CREATED: 'Quan hệ hội viên tạo trong kỳ',
  EVENT_CREATED: 'Sự kiện tạo trong kỳ',
  REGISTRATION_CONFIRMED: 'Đăng ký sự kiện đã xác nhận',
  ATTENDANCE_RECORDED: 'Lượt điểm danh trong kỳ',
  CONTENT_PUBLISHED: 'Bài viết đã xuất bản',
  SURVEY_RESPONSES: 'Phản hồi khảo sát trong kỳ',
  BUSINESS_NEEDS: 'Nhu cầu kinh doanh',
  TRADE_OPPORTUNITIES: 'Cơ hội giao thương',
  CONNECTIONS: 'Kết nối doanh nghiệp',
  MEETINGS: 'Lịch hẹn',
  OUTCOMES: 'Kết quả ghi nhận trong kỳ',
  INVOICE_PAID: 'Hóa đơn đã thanh toán',
  INVOICE_UNPAID: 'Hóa đơn chưa thanh toán',
  PAYMENT_COLLECTED: 'Tổng thu thành công (gộp, không phải doanh thu)',
  TENANTS_ACTIVE: 'Hiệp hội đang hoạt động',
  SUBSCRIPTIONS_ACTIVE: 'Gói đăng ký đang hiệu lực',
  ENGAGEMENT_SCORE: 'Điểm gắn kết',
};

export const SEMANTICS_LABELS: Record<string, string> = {
  CURRENT_STATE_AT_CAPTURE: 'Trạng thái tại thời điểm ghi nhận gần nhất',
  CREATED_IN_PERIOD: 'Phát sinh trong kỳ',
  RECORDED_IN_PERIOD: 'Ghi nhận trong kỳ',
  SUCCEEDED_IN_PERIOD_GROSS_NOT_REVENUE:
    'Thanh toán thành công trong kỳ (gộp, không phải doanh thu)',
  LATEST_AI_CALCULATION_NOT_PERIOD_SUM: 'Lần tính gần nhất, không cộng dồn theo kỳ',
};

export const AVAILABILITY_LABELS: Record<ReportAvailability, string> = {
  OBSERVED_DATA: 'Số liệu đã ghi nhận',
  NOT_AVAILABLE: 'Chưa có số liệu',
  LATEST_AI_PROJECTION: 'Kết quả tính gần nhất',
};

const RISK: Record<RiskLevel, { label: string; tone: StatusTone }> = {
  LOW: { label: 'Rủi ro thấp', tone: 'success' },
  MEDIUM: { label: 'Rủi ro trung bình', tone: 'warning' },
  HIGH: { label: 'Rủi ro cao', tone: 'danger' },
};
export const riskLabel = (value: string) =>
  RISK[value as RiskLevel] ?? { label: value, tone: 'neutral' as StatusTone };

const EXPORT_STATUS: Record<ExportJobStatus, { label: string; tone: StatusTone }> = {
  QUEUED: { label: 'Đang chờ xử lý', tone: 'info' },
  PROCESSING: { label: 'Đang tạo tệp', tone: 'info' },
  READY: { label: 'Sẵn sàng tải', tone: 'success' },
  FAILED: { label: 'Không tạo được', tone: 'danger' },
  EXPIRED: { label: 'Đã hết hạn', tone: 'warning' },
};
export const exportStatusLabel = (value: string) =>
  EXPORT_STATUS[value as ExportJobStatus] ?? { label: value, tone: 'neutral' as StatusTone };

const CODE_MESSAGES: Record<string, string> = {
  REPORT_DATA_UNAVAILABLE:
    'Chưa có dữ liệu thực trong kỳ đã chọn để xuất báo cáo. Hãy chọn kỳ khác hoặc chờ đồng bộ dữ liệu.',
  INVALID_FILTER:
    'Bộ lọc không hợp lệ: kỳ báo cáo tối đa 366 ngày và ngày bắt đầu phải trước ngày kết thúc.',
  REPORT_NOT_SUPPORTED: 'Loại báo cáo này không được hỗ trợ.',
  REPORT_NOT_SUPPORTED_IN_SCOPE: 'Loại báo cáo này không hỗ trợ trong phạm vi đang xem.',
  FORMAT_NOT_SUPPORTED: 'Định dạng xuất không được hỗ trợ.',
  INVALID_RISK_LEVEL: 'Mức rủi ro không hợp lệ.',
  TENANT_SCOPE_REQUIRED: 'Báo cáo này chỉ xem được trong phạm vi một hiệp hội.',
  REPORT_LIMIT_EXCEEDED: 'Kỳ báo cáo có quá nhiều dữ liệu nguồn. Hãy thu hẹp khoảng thời gian.',
  EXPORT_QUEUE_FULL:
    'Bạn đang có quá nhiều yêu cầu xuất chưa hoàn tất. Vui lòng chờ các yêu cầu trước.',
  EXPORT_NOT_READY: 'Tệp chưa sẵn sàng để tải.',
  EXPORT_NOT_FOUND:
    'Không tìm thấy yêu cầu xuất (chỉ người yêu cầu trong cùng phạm vi mới xem được).',
  EXPORT_INTEGRITY_FAILED: 'Tệp xuất không vượt qua kiểm tra toàn vẹn. Vui lòng tạo yêu cầu mới.',
  RISK_REPLAY_CONFLICT:
    'Kết quả tính vừa xung đột với một lần tính khác. Vui lòng tải lại danh sách.',
  IAM_DEPENDENCY_UNAVAILABLE: 'Không xác minh được quyền lúc này (dịch vụ định danh gián đoạn).',
  AI_DEPENDENCY_UNAVAILABLE:
    'Dịch vụ tính mức độ gắn kết đang gián đoạn. Kết quả cũ vẫn được giữ nguyên.',
  AI_CONTRACT_INVALID:
    'Kết quả tính mức độ gắn kết không hợp lệ và đã bị bỏ qua. Kết quả cũ vẫn được giữ nguyên.',
  FORBIDDEN: 'Tài khoản không có quyền xem mục báo cáo này.',
};

export function insightsErrorMessage(error: unknown, forbidden?: string): string {
  const appError = normalizeError(error);
  const known =
    appError.code && appError.code !== 'FORBIDDEN' ? CODE_MESSAGES[appError.code] : undefined;
  if (known) return known;
  if (appError.code?.startsWith('SOURCE_'))
    return 'Nguồn số liệu đang gián đoạn. Vui lòng thử lại sau.';
  if (appError.status === 503) return 'Dịch vụ báo cáo tạm thời gián đoạn. Vui lòng thử lại sau.';
  if (appError.category === 'forbidden')
    return forbidden ?? CODE_MESSAGES.FORBIDDEN ?? getErrorMessage(appError);
  if (appError.category === 'validation')
    return CODE_MESSAGES.INVALID_FILTER ?? getErrorMessage(appError);
  return getErrorMessage(appError);
}

// ── Periods: inclusive local date inputs → half-open UTC [start, end) at UTC midnight ──────

const DAY = 86_400_000;
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export function defaultPeriodDays(days = 30): { from: string; to: string } {
  const today = Date.parse(`${isoDay(Date.now())}T00:00:00Z`);
  return { from: isoDay(today - (days - 1) * DAY), to: isoDay(today) };
}

/** `from`/`to` are `YYYY-MM-DD` (inclusive); the Backend period is `[from 00:00Z, to+1 00:00Z)`. */
export function toPeriod(from: string, to: string): { start: string; end: string } | null {
  const start = Date.parse(`${from}T00:00:00Z`);
  const last = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(last) || last < start) return null;
  const end = last + DAY;
  if ((end - start) / DAY > 366) return null;
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

export function formatValue(value: number, unit: string): string {
  if (unit === 'PERCENT') return `${value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
  return value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}
