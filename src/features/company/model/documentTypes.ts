import type { Row } from '@/shared/types/records';
export interface RegistrationDocumentType extends Row {
  documentTypeId: string;
  code: string;
  name: string;
  description?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  /** Required in the business registration. */
  isRequired: boolean;
  /** Shown in business registration and verification. */
  forBusiness: boolean;
  /** Shown in the association legal dossier and change requests. */
  forAssociation: boolean;
  requiredForAssociation: boolean;
  version: number;
}

export type DocumentAudience = 'BUSINESS' | 'ASSOCIATION';
export const documentTypeErrors: Record<string, string> = {
  DOCUMENT_TYPE_FILE_LIMIT_REACHED: 'Loại giấy tờ này đã đủ 5 tệp. Xóa tệp cũ trước khi tải thêm.',
  DOCUMENT_TYPE_REQUESTED:
    'Còn yêu cầu bổ sung đang chờ doanh nghiệp nộp loại giấy tờ này. Rút các yêu cầu đó hoặc chờ duyệt xong rồi mới ngừng dùng.',
  DOCUMENT_TYPE_IN_USE:
    'Loại giấy tờ đã có trong hồ sơ. Chọn ngừng sử dụng nếu không muốn dùng cho lần tải mới.',
  REQUIRED_DOCUMENT_TYPE_MUST_BE_ACTIVE:
    'Loại giấy tờ bắt buộc phải ở trạng thái đang sử dụng. Bỏ bắt buộc trước khi ngừng sử dụng.',
  REQUIRED_DOCUMENT_TYPE_PROTECTED: 'Bỏ bắt buộc trước khi xóa loại giấy tờ này.',
  MANDATORY_DOCUMENT_TYPE_LIMIT:
    'Mỗi bên có tối đa 10 loại giấy tờ bắt buộc. Hãy chuyển một loại khác thành không bắt buộc trước.',
  DOCUMENT_TYPE_NAME_EXISTS: 'Tên loại giấy tờ đã tồn tại.',
  DOCUMENT_TYPE_NOT_ACTIVE: 'Loại giấy tờ đã ngừng sử dụng. Tải lại danh mục và chọn loại khác.',
  DOCUMENT_TYPE_NOT_FOUND: 'Loại giấy tờ không còn tồn tại. Tải lại danh sách.',
  CONCURRENCY_CONFLICT: 'Dữ liệu đã thay đổi. Tải lại danh sách trước khi sửa tiếp.',
  DOCUMENT_TYPE_AUDIENCE_REQUIRED:
    'Chọn hiện loại giấy tờ cho Doanh nghiệp, Hiệp hội hoặc cả hai (hoặc chuyển sang ngừng sử dụng).',
  DOCUMENT_TYPE_REQUIRED_AUDIENCE_MISMATCH:
    'Chỉ đặt bắt buộc cho đối tượng đang được hiện loại giấy tờ này.',
};

export interface RegistrationDocumentChecklist {
  types: RegistrationDocumentType[];
  missingTypes: { code: string; name: string }[];
  isComplete: boolean;
}
