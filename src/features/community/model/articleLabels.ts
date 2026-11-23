import { type CommunityErrorCopy } from './communityErrors';

export const ARTICLE_ERRORS: CommunityErrorCopy = {
  conflict:
    'Bài viết đã được người khác cập nhật hoặc không còn ở trạng thái cho phép thao tác này. Hãy tải lại để xem phiên bản mới nhất.',
  validation: 'Bài viết chưa hợp lệ: kiểm tra tiêu đề và nội dung.',
  forbidden: 'Bạn không có quyền quản lý tin tức của hiệp hội.',
};
