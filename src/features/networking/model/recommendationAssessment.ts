import type { CompanyRecommendationView } from './contracts';

/** Ranked by B2B keywords while the AI Service was unavailable; never presented as AI-verified. */
export const BASIC_RANKING = 'BASIC_KEYWORD';

export const basicRankingNotice =
  'Trợ lý AI đang tạm ngưng nên đây là gợi ý cơ bản theo từ khóa sản phẩm. Hệ thống sẽ tự kiểm tra lại bằng AI khi hoạt động trở lại.';

export function matchingAssessment(item: CompanyRecommendationView): string {
  if (item.scoreKind === BASIC_RANKING)
    return 'Bài đăng của doanh nghiệp này có từ khóa sản phẩm trùng với bài của bạn (gợi ý cơ bản, chưa qua AI). Cần xem hồ sơ và trao đổi thêm để xác nhận khả năng đáp ứng.';
  return item.scoreKind === 'EMBEDDING_COSINE'
    ? 'Hồ sơ doanh nghiệp được gợi ý theo độ tương đồng nội dung với nhu cầu của bài đăng. Cần trao đổi thêm để xác nhận khả năng đáp ứng.'
    : 'Hồ sơ doanh nghiệp có nội dung liên quan đến từ khóa trong bài đăng. Cần xem hồ sơ và trao đổi thêm để xác nhận khả năng đáp ứng.';
}
