import { changedMessage } from '@/core/errors';
import { type CommunityErrorCopy } from './communityErrors';
import { type SurveyQuestionType } from './contracts';

export const SURVEY_ERRORS: CommunityErrorCopy = {
  conflict: changedMessage('Khảo sát'),
  validation:
    'Khảo sát chưa hợp lệ. Để mở khảo sát cần ít nhất một đối tượng, một câu hỏi, câu hỏi lựa chọn có tối thiểu hai phương án khác nhau và thời điểm đóng ở tương lai.',
  forbidden: 'Bạn không có quyền quản lý khảo sát của hiệp hội.',
};

export const CHOICE_TYPES: readonly SurveyQuestionType[] = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];
