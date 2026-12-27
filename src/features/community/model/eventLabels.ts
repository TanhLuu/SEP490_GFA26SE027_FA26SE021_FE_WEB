import { type CommunityErrorCopy } from './communityErrors';

export const PAGE_SIZE = 20;

export const EVENT_ERRORS: CommunityErrorCopy = {
  conflict:
    'Sự kiện vừa được cập nhật ở nơi khác hoặc trạng thái hiện tại không cho phép thao tác này. Dữ liệu mới nhất đã được tải lại.',
  validation:
    'Thông tin sự kiện chưa hợp lệ: kiểm tra thời gian bắt đầu/kết thúc, khoảng đăng ký, sức chứa và liên kết trực tuyến.',
  forbidden:
    'Chưa dùng được sự kiện: gói nền tảng của hiệp hội đã hết hạn hoặc không gồm sự kiện, hoặc tài khoản chưa được cấp quyền.',
  unavailable:
    'Không thể hoàn tất vì dịch vụ liên quan (ví dụ cấu hình phí sự kiện) đang gián đoạn. Trạng thái sự kiện chưa thay đổi.',
};
