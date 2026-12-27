import type { FormField } from '@/shared/ui/ManagementControls';
import { getErrorMessage, type AppError } from '@/core/errors';
import { hasControlCharacters } from '@/shared/validation/controlCharacters';
interface EmailConfiguration {
  emailConfigurationId: string;
  notificationProviderId: string;
  providerCode: string;
  smtpHost: string;
  smtpPort: number;
  securityMode: string;
  authType: string;
  username: string | null;
  credentialConfigured: boolean;
  fromEmail: string;
  fromDisplayName: string;
  replyToEmail: string | null;
  status: string;
  isDefault: boolean;
  version: number;
  createdByAccountId: string;
  updatedByAccountId: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ConfigurationState {
  configured: boolean;
  configuration: EmailConfiguration | null;
}
export interface ValidationResult {
  configurationValid: boolean;
  connectionVerified: boolean;
  status: string;
  errors: string[];
}
interface TemplateVersion {
  templateVersionId: string;
  versionNo: number;
  channel: string;
  subjectTemplate: string | null;
  bodyTemplate: string;
  isActive: boolean;
  createdAt: string;
  activatedAt: string | null;
}
export interface EmailTemplate {
  notificationTemplateId: string;
  code: string;
  name: string;
  status: string;
  allowedPlaceholders: string[];
  requiredPlaceholders: string[];
  versions: TemplateVersion[];
}
/** The service keeps short English names; the Super Admin reads what each email is for. */
const TEMPLATE_NAMES: Record<string, string> = {
  ACCOUNT_HANDOVER_EMAIL: 'Bàn giao tài khoản',
  ASSOCIATION_ADMIN_WELCOME_EMAIL: 'Chào mừng quản trị viên hiệp hội',
  ASSOCIATION_STAFF_WELCOME_EMAIL: 'Chào mừng nhân sự hiệp hội',
  BUSINESS_REGISTRATION_APPROVED_EMAIL: 'Đăng ký doanh nghiệp được duyệt',
  BUSINESS_REGISTRATION_CANCELLED_EMAIL: 'Đăng ký doanh nghiệp bị hủy',
  BUSINESS_REGISTRATION_MORE_INFO_EMAIL: 'Đăng ký doanh nghiệp cần bổ sung',
  EMAIL_VERIFICATION_EMAIL: 'Xác minh email',
  MEMBERSHIP_INVITATION_EMAIL: 'Mời doanh nghiệp gia nhập hiệp hội',
  MEMBERSHIP_RENEWAL_REMINDER_EMAIL: 'Nhắc gia hạn gói hội viên',
  MFA_RESET_EMAIL: 'Đặt lại xác thực hai lớp',
  PASSWORD_RESET_EMAIL: 'Đặt lại mật khẩu',
};
export const templateName = (template: Pick<EmailTemplate, 'code' | 'name'>) =>
  TEMPLATE_NAMES[template.code] ?? template.name;

export const smtpFields: FormField[] = [
  { key: 'smtpHost', label: 'SMTP Host', required: true, max: 255 },
  { key: 'smtpPort', label: 'SMTP Port', kind: 'number', required: true, min: 1, maxValue: 65535 },
  {
    key: 'securityMode',
    label: 'Bảo mật kết nối',
    required: true,
    options: {
      NONE: 'Không bảo mật',
      STARTTLS: 'STARTTLS',
      SSL_TLS: 'SSL/TLS',
    },
  },
  {
    key: 'authType',
    label: 'Xác thực',
    required: true,
    options: {
      NONE: 'Không xác thực',
      USER_PASSWORD: 'Username/password',
      APP_PASSWORD: 'App Password',
    },
  },
  { key: 'username', label: 'Username', max: 320 },
  {
    key: 'credential',
    label: 'Mật khẩu / App Password',
    hint: 'Để trống nếu không muốn thay đổi mật khẩu đã lưu.',
    kind: 'password',
    passwordToggle: true,
    max: 4096,
    validate: (v) =>
      /^[*•●]+$/.test(v) ? 'Nhập mật khẩu mới, không nhập chuỗi che dấu.' : undefined,
  },
  { key: 'fromEmail', label: 'Email gửi', kind: 'email', required: true, max: 320 },
  { key: 'fromDisplayName', label: 'Tên người gửi', required: true, max: 150 },
  { key: 'replyToEmail', label: 'Reply-To Email', kind: 'email', max: 320 },
];
export const templateFields: FormField[] = [
  { key: 'subjectTemplate', label: 'Tiêu đề', required: true, max: 300 },
  { key: 'bodyTemplate', label: 'Nội dung mẫu', required: true, kind: 'multiline', max: 100000 },
];
export function validateTemplate(
  values: Record<string, string | number | null>,
  template: EmailTemplate,
) {
  const subject = String(values.subjectTemplate ?? '');
  const body = String(values.bodyTemplate ?? '');
  const all = subject + '\n' + body;
  const matches = [...all.matchAll(/\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}/g)].map((m) => m[1]);
  const rest = all.replace(/\{\{([a-zA-Z][a-zA-Z0-9]*)\}\}/g, '');
  if (
    /[{}]/.test(rest) ||
    matches.some((m) => !template.allowedPlaceholders.includes(m ?? '')) ||
    template.requiredPlaceholders.some((m) => !matches.includes(m))
  )
    return 'Placeholder không hợp lệ hoặc thiếu placeholder bắt buộc.';
  if (
    hasControlCharacters(subject) ||
    subject.includes('{{actionUrl}}') ||
    /<\s*(script|style|iframe|object|embed|svg|math|form|input|button|link|meta|base|textarea)\b|\bon[a-z]+\s*=|(?:javascript|vbscript|data)\s*:/i.test(
      body,
    )
  )
    return 'Mẫu chỉ hỗ trợ nội dung email thụ động; backend kiểm tra HTML và placeholder.';
  return undefined;
}
const messages: Record<string, string> = {
  EMAIL_CREDENTIAL_REQUIRED: 'Cấu hình cần username và mật khẩu / App Password.',
  EMAIL_CONFIGURATION_INVALID: 'Kiểm tra host, port, địa chỉ email và mật khẩu / App Password.',
  EMAIL_PROVIDER_INVALID: 'Cấu hình SMTP không hợp lệ.',
  TEMPLATE_PLACEHOLDER_INVALID: 'Placeholder không phù hợp mẫu này.',
  EMAIL_TEMPLATE_INVALID: 'Nội dung mẫu email chưa hợp lệ.',
  IAM_IDENTITY_UNAVAILABLE:
    'Notification chưa xác minh được quyền qua IAM. Thử lại khi kết nối sẵn sàng.',
  CONCURRENCY_CONFLICT:
    'Cấu hình hoặc phiên bản đang hoạt động đã thay đổi. Vui lòng tải lại và thử lại.',
  INVALID_REQUEST:
    'Thông tin cấu hình chưa hợp lệ. Vui lòng kiểm tra lại host, port, email hoặc xác thực.',
  EMAIL_CONFIGURATION_NOT_FOUND: 'Chưa có cấu hình email nào được lưu.',
  EMAIL_TEMPLATE_NOT_FOUND: 'Không tìm thấy mẫu email được yêu cầu.',
  EMAIL_TEMPLATE_VERSION_NOT_FOUND: 'Không tìm thấy phiên bản mẫu email được yêu cầu.',
  CREDENTIAL_ENCRYPTION_UNAVAILABLE:
    'Dịch vụ mã hóa thông tin tạm thời không khả dụng. Vui lòng liên hệ quản trị viên.',
};
export const notificationError = (e: AppError): string => {
  const message = e.code ? messages[e.code] : undefined;
  if (message) return message;
  if (e.status === 400) {
    return 'Thông tin yêu cầu chưa hợp lệ. Vui lòng kiểm tra lại.';
  }
  if (e.status === 404) {
    return 'Không tìm thấy tài nguyên yêu cầu.';
  }
  if (e.status === 409) {
    return (
      messages.CONCURRENCY_CONFLICT ??
      'Cấu hình hoặc phiên bản đang hoạt động đã thay đổi. Vui lòng tải lại và thử lại.'
    );
  }
  if (e.status === 429) {
    return 'Thao tác quá nhanh hoặc vượt quá tần suất kiểm tra. Vui lòng thử lại sau ít phút.';
  }
  if (e.status === 503) {
    return 'Dịch vụ tạm thời không khả dụng (kết nối IAM, mã hóa hoặc SMTP). Vui lòng thử lại sau.';
  }
  return getErrorMessage(e) ?? 'Đã xảy ra lỗi.';
};
