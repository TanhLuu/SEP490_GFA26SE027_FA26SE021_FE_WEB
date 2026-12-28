import { changedMessage } from '@/core/errors';
import { type CommunityErrorCopy } from './communityErrors';

export const ARTICLE_ERRORS: CommunityErrorCopy = {
  conflict: changedMessage('Bài viết'),
  validation: 'Bài viết chưa hợp lệ: kiểm tra tiêu đề và nội dung.',
  forbidden: 'Bạn không có quyền quản lý tin tức của hiệp hội.',
};
