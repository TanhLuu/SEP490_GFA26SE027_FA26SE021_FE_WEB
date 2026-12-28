import { changedMessage } from '@/core/errors';
import type { Field } from '@/shared/ui/RecordForm';
import { fileSizeMessage } from '@/shared/utils/fileMessages';
import { issuableTaxId } from '@/shared/validation/taxId';

export function companyFieldError(field: Field, value: string): string | undefined {
  value = value.trim();
  if (!value) return field.required ? 'Vui lòng nhập thông tin.' : undefined;
  if (field.max && value.length > field.max) return `Tối đa ${field.max} ký tự.`;
  if (
    [...value].some(
      (c) => /[\p{Cc}]/u.test(c) && !(field.key === 'description' && /[\r\n\t]/.test(c)),
    )
  )
    return 'Thông tin chứa ký tự không hợp lệ.';
  const min = (
    { legalName: 2, displayName: 2, address: 5, description: 10 } as Record<string, number>
  )[field.key];
  if (min && value.length < min) return `Nhập ít nhất ${min} ký tự.`;
  if (field.key === 'taxId' && !issuableTaxId(value))
    return 'Mã số thuế gồm 10 chữ số, hoặc 13 chữ số dạng 0123456787-001 với chi nhánh, và phải đúng chữ số kiểm tra.';
  if (field.key === 'phone' && !/^0[0-9]{9}$/.test(value))
    return 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng 0.';
  if (field.key === 'email' && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value))
    return 'Nhập địa chỉ email hợp lệ.';
  if (field.key === 'foundedDate') {
    const date = new Date(value + 'T00:00:00Z');
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value ||
      value < '1900-01-01' ||
      value > today
    )
      return 'Chọn ngày thành lập hợp lệ từ 01/01/1900 đến hôm nay.';
  }
}

export function companyFailureMessage(code?: string): string | undefined {
  if (code === 'INVALID_INDUSTRY_SELECTION')
    return 'Chọn tối đa 20 ngành nghề khác nhau từ danh mục hệ thống.';
  if (code === 'INDUSTRY_NOT_ACTIVE')
    return 'Ngành nghề vừa chọn không còn sử dụng. Mở danh mục và chọn lại trước khi lưu.';
  if (code === 'PUBLIC_PROFILE_SETTINGS_REQUIRED')
    return 'Cần chọn đầy đủ thiết lập công khai trước khi lưu.';
  if (code === 'PUBLIC_PROFILE_FIELD_EMPTY')
    return 'Thông tin được chọn công khai đang trống. Cập nhật thông tin doanh nghiệp rồi thử lại.';
  if (code === 'REGISTRATION_DOCUMENT_COUNT_LIMIT')
    return 'Mỗi hồ sơ được tải tối đa 20 tệp. Hãy xóa tệp không còn sử dụng trước khi tải thêm.';
  if (code === 'REGISTRATION_DOCUMENT_TOTAL_LIMIT')
    return fileSizeMessage('50 MB', 'Toàn bộ tệp trong hồ sơ');
  if (code === 'DOCUMENT_CONTENT_INVALID')
    return 'Tệp bị lỗi hoặc không đọc được. Vui lòng chọn PDF hoặc ảnh hợp lệ.';
  if (code === 'DOCUMENT_PAGE_LIMIT') return 'PDF được có từ 1 đến 200 trang.';
  if (code === 'DOCUMENT_IMAGE_DIMENSIONS_INVALID')
    return 'Ảnh không hợp lệ hoặc vượt quá 20 triệu điểm ảnh.';
  if (code === 'REGISTRATION_DOCUMENTS_REQUIRED')
    return 'Hồ sơ chưa đủ giấy tờ bắt buộc. Tải lại hồ sơ để xem loại còn thiếu.';
  if (code === 'INVALID_REGISTRATION_TRANSITION') return changedMessage('Hồ sơ');
  if (code === 'REGISTRATION_ACCOUNT_CONFLICT')
    return 'Tài khoản đang có nhiều hồ sơ doanh nghiệp. Liên hệ quản trị viên để đối soát trước khi nộp hoặc duyệt.';
  if (code === 'REGISTRATION_ALREADY_EXISTS')
    return 'Bạn đã có hồ sơ doanh nghiệp. Mở hồ sơ hiện có để theo dõi hoặc bổ sung.';
  if (code === 'ACCOUNT_ADMINISTERS_ASSOCIATION')
    return 'Tài khoản này đang quản trị một hiệp hội nên không đăng ký doanh nghiệp được. Dùng tài khoản khác.';
  if (code === 'COMPANY_TAX_ID_IN_USE')
    return 'Mã số thuế này đã có trên hệ thống. Vui lòng kiểm tra lại hoặc liên hệ hỗ trợ.';
  if (code === 'COMPANY_TAX_ID_INVALID')
    return 'Mã số thuế gồm 10 chữ số, hoặc 13 chữ số dạng 0123456787-001 với chi nhánh, và phải đúng chữ số kiểm tra.';
  const labels: Record<string, string> = {
    TAX_ID: 'Mã số thuế',
    LEGAL_NAME: 'Tên pháp lý',
    DISPLAY_NAME: 'Tên hiển thị',
    EMAIL: 'Email doanh nghiệp',
    PHONE: 'Số điện thoại doanh nghiệp',
    ADDRESS: 'Địa chỉ doanh nghiệp',
    FOUNDED_DATE: 'Ngày thành lập',
    DESCRIPTION: 'Giới thiệu',
  };
  const match = /^COMPANY_(.+)_(REQUIRED|INVALID)$/.exec(code ?? '');
  const field = match?.[1];
  if (field && labels[field])
    return (
      labels[field] +
      (match?.[2] === 'REQUIRED' ? ' không được để trống.' : ' chưa hợp lệ. Vui lòng kiểm tra lại.')
    );
}
