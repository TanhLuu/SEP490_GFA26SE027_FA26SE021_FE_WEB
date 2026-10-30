import type { Row } from '@/shared/types/records';
export const DOCUMENT_TYPES_ADMIN = '/company-membership/api/admin/registration-document-types';
export interface RegistrationDocumentType extends Row {
  documentTypeId: string;
  code: string;
  name: string;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  isRequired: boolean;
  version: number;
}
export const documentTypeErrors: Record<string, string> = {
  DOCUMENT_TYPE_ALREADY_UPLOADED: 'Loại giấy tờ này đã có 1 file. Xóa file cũ trước khi tải lại.',
  DOCUMENT_TYPE_IN_USE:
    'Loại giấy tờ đã có trong hồ sơ. Chọn ngừng sử dụng nếu không muốn dùng cho lần tải mới.',
  REQUIRED_DOCUMENT_TYPE_MUST_BE_ACTIVE:
    'Loại giấy tờ bắt buộc phải ở trạng thái đang sử dụng. Bỏ bắt buộc trước khi ngừng sử dụng.',
  REQUIRED_DOCUMENT_TYPE_PROTECTED: 'Bỏ bắt buộc trước khi xóa loại giấy tờ này.',
  DOCUMENT_TYPE_NAME_EXISTS: 'Tên loại giấy tờ đã tồn tại.',
  DOCUMENT_TYPE_NOT_ACTIVE: 'Loại giấy tờ đã ngừng sử dụng. Tải lại danh mục và chọn loại khác.',
  DOCUMENT_TYPE_NOT_FOUND: 'Loại giấy tờ không còn tồn tại. Tải lại danh sách.',
  CONCURRENCY_CONFLICT: 'Dữ liệu đã thay đổi. Tải lại danh sách trước khi sửa tiếp.',
};

export interface RegistrationDocumentChecklist {
  types: RegistrationDocumentType[];
  missingTypes: { code: string; name: string }[];
  isComplete: boolean;
}
