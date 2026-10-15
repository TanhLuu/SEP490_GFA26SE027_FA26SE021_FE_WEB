import { getErrorMessage, normalizeError } from '@/core/errors';
import type { StatusTone } from '@/shared/ui';
import type { ExportJobStatus, ReportAvailability, ReportCode, RiskLevel } from './contracts';

export const REPORT_LABELS: Record<ReportCode, string> = {
  MEMBERSHIP: 'Hội viên',
  EVENT_AND_COMMUNICATION: 'Sự kiện & truyền thông',
  TRADE_PROMOTION: 'Xúc tiến thương mại (B2B)',
  PAYMENT: 'Thanh toán',
  ENGAGEMENT: 'Điểm hoạt động hội viên',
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
  BUSINESS_NEEDS: 'Bài đăng B2B',
  CONNECTIONS: 'Kết nối doanh nghiệp',
  MEETINGS: 'Lịch hẹn',
  OUTCOMES: 'Kết quả ghi nhận trong kỳ',
  INVOICE_PAID: 'Hóa đơn đã thanh toán',
  INVOICE_UNPAID: 'Hóa đơn chưa thanh toán',
  PAYMENT_COLLECTED: 'Tổng thu thành công (gộp, không phải doanh thu)',
  TENANTS_ACTIVE: 'Hiệp hội đang hoạt động',
  SUBSCRIPTIONS_ACTIVE: 'Gói đăng ký đang hiệu lực',
  ENGAGEMENT_SCORE: 'Điểm hoạt động',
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
  LOW: { label: 'Hoạt động cao', tone: 'success' },
  MEDIUM: { label: 'Hoạt động trung bình', tone: 'warning' },
  HIGH: { label: 'Hoạt động thấp', tone: 'danger' },
  UNKNOWN: { label: 'Chưa đủ dữ liệu', tone: 'neutral' },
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
  INVALID_CAPABILITY:
    'Cấu hình kiểm tra quyền lợi của hệ thống chưa khớp. Vui lòng liên hệ quản trị viên.',
  PACKAGE_CAPABILITY_DISABLED:
    'Gói hiệp hội chưa bao gồm chức năng này. Vui lòng kiểm tra quyền lợi của gói đang dùng.',
  PLATFORM_CAPABILITY_UNAVAILABLE: 'Chưa kiểm tra được quyền lợi của gói. Vui lòng thử lại sau.',
  PLATFORM_CAPABILITY_INVALID: 'Kết quả kiểm tra quyền lợi chưa hợp lệ. Vui lòng thử lại sau.',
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
  ENGAGEMENT_DATA_INSUFFICIENT: 'Chưa đủ hoạt động để đánh giá. Hãy tính lại khi có dữ liệu mới.',
  AI_ANALYSIS_JOB_NOT_FOUND: 'Không tìm thấy yêu cầu phân tích của bạn trong hiệp hội này.',
  AI_ANALYSIS_QUEUE_LIMIT: 'Bạn đang có nhiều yêu cầu phân tích. Vui lòng chờ kết quả trước.',
  AI_ANALYSIS_REQUEST_CONFLICT:
    'Yêu cầu phân tích đã thuộc một doanh nghiệp khác. Vui lòng tải lại trang.',
  AI_NARRATIVE_FAILED: 'Không thể hoàn tất phân tích. Bạn có thể thử phân tích lại.',
  AI_NARRATIVE_INVALID_RESPONSE: 'Chưa nhận được kết quả phân tích hợp lệ. Vui lòng kiểm tra lại.',
  AI_CONTEXT_NOT_FOUND: 'Chưa đủ dữ liệu tham chiếu để AI giải thích kết quả của hội viên này.',
  AI_MODEL_NOT_CONFIGURED:
    'Gói hiệp hội chưa có mô hình Chat đang hoạt động. Vui lòng liên hệ quản trị viên.',
  AI_PROVIDER_TIMEOUT:
    'Mô hình AI phản hồi quá thời gian chờ. Vui lòng bấm lại để thử một lần mới.',
  AI_DEPENDENCY_TIMEOUT:
    'Dịch vụ AI chưa phản hồi kịp. Bấm lại để kiểm tra cùng yêu cầu, tránh tạo trùng.',
  AI_PROVIDER_UNAVAILABLE: 'Chưa kết nối được nhà cung cấp AI. Vui lòng thử lại.',
  AI_PROVIDER_REJECTED: 'Nhà cung cấp AI từ chối yêu cầu. Vui lòng kiểm tra cấu hình mô hình.',
  AI_PROVIDER_CAPACITY_EXCEEDED: 'AI đang xử lý quá nhiều yêu cầu. Vui lòng thử lại sau.',
  AI_PROVIDER_INVALID_RESPONSE: 'AI trả kết quả chưa hợp lệ. Vui lòng thử lại.',
  AI_ENGAGEMENT_INVALID_RESPONSE: 'AI trả kết quả chưa hợp lệ. Vui lòng thử lại.',
  AI_CONTEXT_PERSISTENCE_UNAVAILABLE:
    'Chưa đọc được dữ liệu tham chiếu của AI. Vui lòng thử lại sau.',
  AI_TOKEN_BUDGET_EXCEEDED: 'Hiệp hội đã hết hạn mức token AI của gói trong kỳ hiện tại.',
  AI_ENTITLEMENT_DENIED: 'Quyền sử dụng AI của hiệp hội chưa có hiệu lực. Vui lòng kiểm tra gói.',
  AI_DEPENDENCY_UNAVAILABLE:
    'Dịch vụ tính mức độ gắn kết đang gián đoạn. Kết quả cũ vẫn được giữ nguyên.',
  AI_CONTRACT_INVALID:
    'Kết quả tính mức độ gắn kết không hợp lệ và đã bị bỏ qua. Kết quả cũ vẫn được giữ nguyên.',
  FORBIDDEN: 'Tài khoản không có quyền xem mục báo cáo này.',
  POLICY_CHANGED: 'Chính sách vừa được người khác cập nhật. Hãy tải lại rồi sửa tiếp.',
  POLICY_WINDOW_INVALID: 'Kỳ đánh giá hoạt động cố định là 30 ngày.',
  POLICY_EXPIRING_WINDOW_INVALID: 'Số ngày cảnh báo sắp hết hạn phải từ 0 đến 366.',
  POLICY_THRESHOLDS_INVALID:
    'Ngưỡng điểm phải từ 0 đến 100; ngưỡng Trung bình không được lớn hơn ngưỡng Cao và điểm nền phải bằng 0.',
  POLICY_INTERVAL_INVALID: 'Chu kỳ tự động phân tích phải từ 1 đến 8760 giờ.',
  POLICY_WEIGHTS_INVALID:
    'Chọn trong 5 tiêu chí được hỗ trợ; điểm từ 0 đến 100, số lần tối đa là số nguyên từ 1 đến 1.000.000 và ít nhất một tiêu chí có điểm.',
  POLICY_PRECISION_INVALID: 'Điểm và mức tối đa chỉ dùng tối đa 2 chữ số thập phân.',
  POLICY_SIGNAL_UNKNOWN: 'Chính sách có tín hiệu không còn trong danh mục. Hãy tải lại trang.',
  POLICY_NOT_OVERRIDDEN: 'Hiệp hội đang dùng chính sách mặc định của nền tảng.',
  ENGAGEMENT_POLICY_EMPTY: 'Chính sách chưa có tín hiệu nào được tính điểm.',
  ENGAGEMENT_POLICY_NOT_CONFIGURED: 'Nền tảng chưa có chính sách mặc định.',
  MEMBERSHIP_NOT_FOUND: 'Doanh nghiệp không còn là hội viên của hiệp hội.',
  SIGNAL_ALREADY_EXISTS: 'Mã tín hiệu đã tồn tại.',
  SIGNAL_NOT_FOUND: 'Không tìm thấy tín hiệu.',
  SIGNAL_CHANGED: 'Tín hiệu vừa được cập nhật. Hãy tải lại rồi sửa tiếp.',
  SIGNAL_CODE_INVALID: 'Mã tín hiệu chỉ gồm chữ in hoa, số và dấu gạch dưới, bắt đầu bằng chữ cái.',
  SIGNAL_NAME_INVALID: 'Tên tín hiệu là bắt buộc, tối đa 80 ký tự.',
  SIGNAL_DESCRIPTION_INVALID: 'Mô tả tối đa 500 ký tự.',
  SIGNAL_SOURCE_INVALID: 'Dịch vụ nguồn không hợp lệ.',
  SIGNAL_INVALID: 'Thông tin tín hiệu không hợp lệ.',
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
