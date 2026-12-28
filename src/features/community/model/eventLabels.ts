import { changedMessage } from '@/core/errors';
import { type CommunityErrorCopy } from './communityErrors';

export const PAGE_SIZE = 20;

export const EVENT_ERRORS: CommunityErrorCopy = {
  conflict: changedMessage('Sự kiện'),
  validation:
    'Thông tin sự kiện chưa hợp lệ: kiểm tra thời gian bắt đầu/kết thúc, khoảng đăng ký, sức chứa và liên kết trực tuyến.',
  forbidden:
    'Chưa dùng được sự kiện: gói nền tảng của hiệp hội đã hết hạn hoặc không gồm sự kiện, hoặc tài khoản chưa được cấp quyền.',
  unavailable:
    'Không thể hoàn tất vì dịch vụ liên quan (ví dụ cấu hình phí sự kiện) đang gián đoạn. Trạng thái sự kiện chưa thay đổi.',
};
