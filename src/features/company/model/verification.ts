import type { StatusTone } from '@/shared/ui';
import type { Row } from '@/shared/types/records';
import { companyFailureMessage } from './companyProfileValidation';

export type VerificationKind = 'CHANGE_REQUEST' | 'REVERIFICATION';
/** Mirrors Company-Membership `VerificationCaseStatus`. */
export type VerificationStatus =
  'AWAITING_OWNER' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

const OPEN_STATUSES: VerificationStatus[] = ['AWAITING_OWNER', 'SUBMITTED'];

export const kindLabels: Record<VerificationKind, string> = {
  CHANGE_REQUEST: 'Yêu cầu thay đổi thông tin',
  REVERIFICATION: 'Yêu cầu xác minh lại',
};

/** Optional documents the company added on its own share the reverification flow but are not a platform request. */
export const caseLabel = (item: Row) =>
  item.selfSubmitted === true ? 'Tự bổ sung giấy tờ' : kindLabels[item.kind as VerificationKind];

export const statusLabels: Record<VerificationStatus, string> = {
  AWAITING_OWNER: 'Chờ doanh nghiệp bổ sung',
  SUBMITTED: 'Đã nộp, chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Không được duyệt',
  CANCELLED: 'Đã hủy',
};

export const statusTones: Record<VerificationStatus, StatusTone> = {
  AWAITING_OWNER: 'warning',
  SUBMITTED: 'info',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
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
  VERIFICATION_REQUEST_EXPIRED:
    'Hồ sơ giấy tờ không bắt buộc đã quá hạn nên không nhận nữa. Doanh nghiệp không bị tạm đình chỉ.',
  VERIFICATION_DOCUMENT_GROUPS_MIXED:
    'Mỗi yêu cầu chỉ gồm giấy tờ bắt buộc hoặc giấy tờ không bắt buộc. Danh mục có thể vừa thay đổi; hãy chọn lại.',
  VERIFICATION_SUPPLEMENT_REQUIRED: 'Hãy bổ sung giấy tờ hoặc thông tin trước khi nộp lại.',
  DOCUMENT_TYPE_FILE_LIMIT_REACHED:
    'Loại giấy tờ này đã đủ 5 tệp trong hồ sơ. Xóa bớt một tệp trước khi tải thêm.',
  DOCUMENT_TYPE_NOT_REQUESTED: 'Chỉ nộp các loại giấy tờ được yêu cầu.',
  DOCUMENT_LIMIT_REACHED:
    'Mỗi lần nộp được tải tối đa 20 tệp; tệp đã nộp trước đó vẫn được giữ trong lịch sử.',
  VERIFICATION_CONSEQUENCE_CHANGED:
    'Hậu quả của thao tác vừa thay đổi nên chưa thực hiện. Hãy đọc lại nội dung mới rồi xác nhận lại.',
  VERIFICATION_CASE_SELF_SUBMITTED:
    'Đây là giấy tờ doanh nghiệp tự bổ sung: chỉ duyệt, yêu cầu bổ sung hoặc từ chối.',
  VERIFICATION_REASON_REQUIRED: 'Cần nhập lý do (ít nhất 5 ký tự).',
  VERIFICATION_DOCUMENT_TYPES_LIMIT:
    'Mỗi yêu cầu tối đa 10 loại giấy tờ, tính cả giấy tờ bắt buộc được giữ lại. Hãy chọn ít hơn.',
  VERIFICATION_DOCUMENT_TYPES_INVALID: 'Chọn từ 1 đến 10 loại giấy tờ khác nhau.',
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
