import { type CommunityErrorCopy } from './communityErrors';

/**
 * The account holds the voting permission (checked from live IAM before the page renders), so a 403
 * from Community means the Platform VOTING capability is not enabled for this association.
 */
export const VOTING_ERRORS: CommunityErrorCopy = {
  forbidden:
    'Biểu quyết hiện không khả dụng cho hiệp hội: tính năng do Nền tảng bật theo gói, hoặc quyền của bạn vừa thay đổi.',
  conflict:
    'Phiên biểu quyết không còn ở trạng thái cho phép thao tác này (cấu hình bị khóa sau khi mở). Dữ liệu đã được tải lại.',
  validation:
    'Phiên biểu quyết chưa hợp lệ: kiểm tra tiêu đề, thời gian (mở trước đóng), ngưỡng % và tối thiểu hai phương án để mở.',
};
