export const MARKETING_TITLE = 'BizConnect — Quản lý hiệp hội và kết nối doanh nghiệp';
export const MARKETING_DESCRIPTION =
  'Nền tảng SaaS giúp hiệp hội quản lý hội viên, hội phí và sự kiện. Doanh nghiệp tìm đối tác B2B, gửi lời giới thiệu và sử dụng trợ lý AI theo tài liệu hiệp hội.';

/** Header links; each id is a section of LandingContent. */
export const LANDING_NAV = [
  { id: 'gioi-thieu', label: 'Giới thiệu' },
  { id: 'solutions', label: 'Giải pháp' },
  { id: 'ai', label: 'Ứng dụng AI' },
  { id: 'faq', label: 'Câu hỏi thường gặp' },
] as const;

export const LANDING_FAQS = [
  {
    question: 'BizConnect dành cho ai?',
    answer:
      'BizConnect phục vụ hiệp hội doanh nghiệp và doanh nghiệp tham gia mạng lưới. Quản trị viên và nhân sự hiệp hội làm việc trên Web; doanh nghiệp sử dụng ứng dụng Android.',
  },
  {
    question: 'Hiệp hội có không gian riêng không?',
    answer:
      'Mỗi hiệp hội có dữ liệu, phân quyền và trang giới thiệu riêng. Trang công khai có thể giới thiệu hiệp hội, gói hội viên, tin tức và sự kiện theo thiết lập của hiệp hội.',
  },
  {
    question: 'Doanh nghiệp bắt đầu như thế nào?',
    answer:
      'Tải ứng dụng Android, đăng ký tài khoản và hoàn thiện hồ sơ doanh nghiệp. Sau khi hồ sơ được duyệt, bạn có thể tìm hiệp hội phù hợp và gửi đơn xin gia nhập.',
  },
  {
    question: 'AI hỗ trợ những công việc nào?',
    answer:
      'AI hỗ trợ gợi ý đối tác B2B, trả lời câu hỏi dựa trên tài liệu hiệp hội và phân tích mức độ gắn kết hội viên. Các chức năng và hạn mức sử dụng phụ thuộc gói đã mua; gợi ý AI không bảo đảm kết quả hợp tác.',
  },
  {
    question: 'Có thể dùng trợ lý AI với tài liệu của hiệp hội không?',
    answer:
      'Có. Hiệp hội quản lý tài liệu kiến thức; hội viên đủ điều kiện chọn tài liệu để đặt câu hỏi và xem nguồn trích dẫn. Câu trả lời cần được đối chiếu với tài liệu gốc khi sử dụng.',
  },
] as const;
