import { type CommunityErrorCopy } from './communityErrors';

/** Why the last attempt to take the voter list failed (stable Backend codes). */
const VOTER_LIST_FAILURES: Record<string, string> = {
  MEMBERSHIP_DIRECTORY_UNAVAILABLE: 'Dịch vụ hội viên tạm thời không phản hồi.',
  COMMUNITY_LOOKUP_TOO_LARGE: 'Số hội viên vượt giới hạn 10.000 của một phiên.',
  VOTER_LIST_ACCESS_DENIED: 'Hệ thống không được phép đọc danh sách hội viên.',
  VOTER_LIST_FAILED: 'Lỗi không xác định khi chốt danh sách.',
  VOTING_DISABLED: 'Gói dịch vụ của hiệp hội hiện không còn tính năng biểu quyết.',
  VOTING_CAPABILITY_UNAVAILABLE:
    'Chưa kiểm tra được gói dịch vụ vì dịch vụ Nền tảng không phản hồi.',
};
export const voterListFailure = (code: string | null | undefined) =>
  code ? (VOTER_LIST_FAILURES[code] ?? VOTER_LIST_FAILURES.VOTER_LIST_FAILED) : null;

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
