import type { CompanyRecommendationView } from './contracts';

export function matchingAssessment(item: CompanyRecommendationView): string {
  return item.scoreKind === 'EMBEDDING_COSINE'
    ? 'Hồ sơ doanh nghiệp được gợi ý theo độ tương đồng nội dung với nhu cầu của bài đăng. Cần trao đổi thêm để xác nhận khả năng đáp ứng.'
    : 'Hồ sơ doanh nghiệp có nội dung liên quan đến từ khóa trong bài đăng. Cần xem hồ sơ và trao đổi thêm để xác nhận khả năng đáp ứng.';
}
