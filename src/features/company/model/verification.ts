import type { StatusTone } from '@/shared/ui';
import type { Row } from '@/shared/types/records';
import { text } from '@/shared/types/records';
import type { RegistrationDocumentType } from './documentTypes';
import { companyFailureMessage } from './companyProfileValidation';

export type VerificationKind = 'CHANGE_REQUEST' | 'REVERIFICATION';
export type VerificationStatus =
  'AWAITING_OWNER' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export const OPEN_STATUSES: VerificationStatus[] = ['AWAITING_OWNER', 'SUBMITTED', 'UNDER_REVIEW'];

export const kindLabels: Record<VerificationKind, string> = {
  CHANGE_REQUEST: 'Yêu cầu thay đổi thông tin',
  REVERIFICATION: 'Yêu cầu xác minh lại',
};

export const statusLabels: Record<VerificationStatus, string> = {
  AWAITING_OWNER: 'Chờ doanh nghiệp bổ sung',
  SUBMITTED: 'Đã nộp, chờ duyệt',
  UNDER_REVIEW: 'Đang xem xét',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Không được duyệt',
  CANCELLED: 'Đã hủy',
};

export const statusTones: Record<VerificationStatus, StatusTone> = {
  AWAITING_OWNER: 'warning',
  SUBMITTED: 'info',
  UNDER_REVIEW: 'info',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
};

export const severityLabels: Record<string, string> = {
  NOTICE: 'Nhắc nhở (doanh nghiệp vẫn hoạt động)',
  SUSPEND: 'Đình chỉ trong thời gian xác minh',
};

/** Values that change only through a platform-approved change request, with their proposal key. */
export const verifiedFields = [
  { key: 'legalName', proposed: 'proposedLegalName', label: 'Tên pháp lý', legal: true },
  { key: 'taxId', proposed: 'proposedTaxId', label: 'Mã số thuế', legal: true },
  { key: 'displayName', proposed: 'proposedDisplayName', label: 'Tên hiển thị', legal: false },
  { key: 'email', proposed: 'proposedEmail', label: 'Email doanh nghiệp', legal: false },
  { key: 'phone', proposed: 'proposedPhone', label: 'Số điện thoại doanh nghiệp', legal: false },
  { key: 'address', proposed: 'proposedAddress', label: 'Địa chỉ doanh nghiệp', legal: false },
  { key: 'foundedDate', proposed: 'proposedFoundedDate', label: 'Ngày thành lập', legal: true },
] as const;

export const historyFieldLabels: Record<string, string> = {
  LEGAL_NAME: 'Tên pháp lý',
  TAX_ID: 'Mã số thuế',
  DISPLAY_NAME: 'Tên hiển thị',
  EMAIL: 'Email doanh nghiệp',
  PHONE: 'Số điện thoại doanh nghiệp',
  ADDRESS: 'Địa chỉ doanh nghiệp',
  FOUNDED_DATE: 'Ngày thành lập',
  DESCRIPTION: 'Giới thiệu',
  LOGO: 'Logo',
  INDUSTRY: 'Ngành nghề',
  PUBLIC_SETTINGS: 'Thông tin công khai',
};

/** Fields a company can show on its public page (Company-Membership `PublicSettings`). */
const publicFieldLabels: Record<string, string> = {
  DESCRIPTION: 'giới thiệu',
  FOUNDED_DATE: 'ngày thành lập',
  EMAIL: 'email',
  PHONE: 'số điện thoại',
  ADDRESS: 'địa chỉ',
  REPRESENTATIVE: 'người đại diện',
};

/** "Hiện thêm …; ẩn …" for a change of the public-page settings (comma-separated field codes). */
export function publicSettingsChange(oldValue: string, newValue: string): string {
  const set = (value: string) =>
    new Set(
      value
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    );
  const before = set(oldValue);
  const after = set(newValue);
  const name = (code: string) => publicFieldLabels[code] ?? code.toLowerCase();
  const shown = [...after].filter((x) => !before.has(x)).map(name);
  const hidden = [...before].filter((x) => !after.has(x)).map(name);
  const parts = [
    shown.length ? `Hiện thêm ${shown.join(', ')}` : null,
    hidden.length ? `Ẩn ${hidden.join(', ')}` : null,
  ].filter(Boolean);
  return parts.length ? `${parts.join('; ')}.` : 'Không đổi mục hiển thị.';
}

const verificationErrors: Record<string, string> = {
  VERIFICATION_CASE_ALREADY_OPEN: 'Doanh nghiệp đang có một hồ sơ cùng loại chưa xử lý xong.',
  VERIFICATION_CASE_NOT_EDITABLE: 'Hồ sơ đã được nộp hoặc đã đóng, không thể chỉnh sửa.',
  VERIFICATION_CASE_NOT_FOUND: 'Không tìm thấy hồ sơ. Tải lại trang.',
  INVALID_VERIFICATION_TRANSITION: 'Trạng thái hồ sơ vừa thay đổi. Tải lại trang rồi thử lại.',
  CHANGE_REQUEST_EMPTY: 'Chưa có thông tin nào khác với hiện tại.',
  CHANGE_REQUEST_REASON_REQUIRED: 'Nêu lý do thay đổi (từ 10 đến 2.000 ký tự).',
  LEGAL_CHANGE_DOCUMENT_REQUIRED:
    'Thay đổi tên pháp lý, mã số thuế hoặc ngày thành lập cần kèm giấy tờ chứng minh.',
  REQUESTED_DOCUMENTS_MISSING: 'Chưa nộp đủ các loại giấy tờ được yêu cầu.',
  VERIFICATION_SUPPLEMENT_REQUIRED: 'Hãy bổ sung giấy tờ hoặc thông tin trước khi nộp lại.',
  DOCUMENT_ALREADY_SUBMITTED: 'Giấy tờ đã nộp để xét duyệt được giữ lại làm bằng chứng.',
  DOCUMENT_TYPE_ALREADY_UPLOADED:
    'Loại giấy tờ này đã có 1 file trong lần nộp hiện tại. Xóa file mới trước khi tải lại.',
  DOCUMENT_TYPE_NOT_REQUESTED: 'Chỉ nộp các loại giấy tờ được yêu cầu.',
  DOCUMENT_LIMIT_REACHED: 'Mỗi hồ sơ được tải tối đa 20 tệp.',
  VERIFICATION_REASON_REQUIRED: 'Cần nhập lý do (ít nhất 5 ký tự).',
  VERIFICATION_DOCUMENT_TYPES_INVALID: 'Chọn từ 1 đến 10 loại giấy tờ khác nhau.',
  VERIFICATION_DUE_DAYS_INVALID: 'Hạn nộp phải từ 1 đến 90 ngày.',
  VERIFICATION_SEVERITY_REQUIRED: 'Chọn mức độ của yêu cầu.',
  INVALID_COMPANY_STATE: 'Trạng thái doanh nghiệp không cho phép thao tác này.',
  INVALID_COMPANY_TRANSITION: 'Trạng thái doanh nghiệp vừa thay đổi. Tải lại trang rồi thử lại.',
  COMPANY_NOT_ACTIVE: 'Doanh nghiệp đang bị đình chỉ nên chưa thể gửi yêu cầu thay đổi.',
  CONCURRENCY_CONFLICT: 'Hồ sơ vừa được cập nhật. Tải lại trang rồi thử lại.',
};

export function verificationFailureMessage(code?: string): string {
  return (
    (code ? verificationErrors[code] : undefined) ??
    companyFailureMessage(code) ??
    'Chưa thực hiện được thao tác. Vui lòng thử lại.'
  );
}

export const isOpen = (status: string) => OPEN_STATUSES.includes(status as VerificationStatus);

/** Upload choices for DocumentUpload, from the case's uploadable document types. */
export function uploadTypes(view: Row): RegistrationDocumentType[] {
  const items = Array.isArray(view.uploadableDocuments) ? (view.uploadableDocuments as Row[]) : [];
  return items.map((item) => ({
    documentTypeId: text(item, 'code'),
    code: text(item, 'code'),
    name: text(item, 'name'),
    status: 'ACTIVE',
    isRequired: false,
    forBusiness: true,
    forAssociation: false,
    requiredForAssociation: false,
    version: 0,
  }));
}

export const formatDate = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

export const formatDay = (value: unknown) =>
  value
    ? new Date(`${String(value)}T00:00:00+07:00`).toLocaleDateString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
      })
    : '—';

/** Rows of a value that may still be loading (rows() requires an array). */
export const list = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);
