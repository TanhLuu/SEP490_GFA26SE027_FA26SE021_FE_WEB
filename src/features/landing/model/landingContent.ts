import type { IconName } from '@/shared/ui';

export const LANDING_SECTIONS = {
  about: 'gioi-thieu',
  problem: 'van-de',
  solutions: 'giai-phap',
  association: 'hiep-hoi',
  business: 'doanh-nghiep',
  b2b: 'xuc-tien-b2b',
  howItWorks: 'cach-hoat-dong',
  benefits: 'loi-ich',
  contact: 'lien-he',
  cta: 'dang-ky',
} as const;

export const LANDING_NAV = [
  { id: LANDING_SECTIONS.about, label: 'Trang chủ' },
  { id: LANDING_SECTIONS.solutions, label: 'Giải pháp' },
  { id: LANDING_SECTIONS.association, label: 'Dành cho Hiệp hội' },
  { id: LANDING_SECTIONS.business, label: 'Dành cho Doanh nghiệp' },
  { id: LANDING_SECTIONS.howItWorks, label: 'Cách hoạt động' },
  { id: LANDING_SECTIONS.contact, label: 'Liên hệ' },
] as const;

export const PROBLEMS = {
  title: 'Kết nối đúng đối tác vẫn là thách thức đối với Hiệp hội và Doanh nghiệp',
  desc: 'Các Hiệp hội và doanh nghiệp đều mong muốn mở rộng mạng lưới hợp tác. Tuy nhiên, việc tìm kiếm đối tác phù hợp, quản lý hội viên và duy trì hoạt động kết nối vẫn gặp nhiều khó khăn.',
  association: [
    'Thông tin hội viên phân tán, khó quản lý tập trung.',
    'Khó theo dõi mức độ tham gia các hoạt động của hội viên.',
    'Tổ chức sự kiện và kết nối doanh nghiệp mất nhiều thời gian.',
    'Thiếu công cụ tổng hợp và đánh giá hiệu quả xúc tiến thương mại.',
  ],
  business: [
    'Khó tiếp cận các Hiệp hội và cộng đồng doanh nghiệp phù hợp.',
    'Thiếu kênh chia sẻ nhu cầu và tìm kiếm cơ hội hợp tác.',
    'Việc tìm kiếm và kết nối đối tác còn phụ thuộc nhiều vào các mối quan hệ truyền thống.',
    'Khó theo dõi các kết nối và cuộc gặp giữa doanh nghiệp.',
  ],
  conclusion: 'BizConnect được xây dựng để thu hẹp những khoảng cách đó.',
};

export const CORE_VALUES = [
  {
    title: 'Kết nối',
    desc: 'Đưa Hiệp hội và doanh nghiệp đến gần nhau hơn trong một hệ sinh thái thống nhất.',
    icon: 'network' as IconName,
  },
  {
    title: 'Hợp tác',
    desc: 'Hỗ trợ doanh nghiệp tìm kiếm đối tác chiến lược và cơ hội kinh doanh thiết thực.',
    icon: 'business' as IconName,
  },
  {
    title: 'Phát triển',
    desc: 'Giúp Hiệp hội nâng cao giá trị cho hội viên và thúc đẩy hoạt động xúc tiến thương mại.',
    icon: 'association' as IconName,
  },
];

export const ASSOCIATION_FEATURES = [
  {
    title: 'Quản lý hội viên tập trung',
    desc: 'Tiếp nhận hồ sơ gia nhập, xét duyệt hội viên, quản lý các cấp hội viên và theo dõi trạng thái tham gia Hiệp hội.',
    icon: 'members' as IconName,
  },
  {
    title: 'Tổ chức sự kiện và hoạt động',
    desc: 'Tạo và quản lý sự kiện, tiếp nhận đăng ký, theo dõi người tham dự và hỗ trợ điểm danh bằng mã QR.',
    icon: 'events' as IconName,
  },
  {
    title: 'Truyền thông và tương tác hội viên',
    desc: 'Đăng tải thông báo, bài viết, tổ chức khảo sát và các hoạt động tương tác để tăng cường kết nối trong cộng đồng.',
    icon: 'network' as IconName,
  },
  {
    title: 'Thúc đẩy xúc tiến thương mại',
    desc: 'Đăng tải cơ hội kinh doanh, giới thiệu doanh nghiệp, kết nối các đối tác tiềm năng và theo dõi hoạt động hợp tác.',
    icon: 'payments' as IconName,
  },
  {
    title: 'Báo cáo và phân tích hoạt động',
    desc: 'Theo dõi tình hình hội viên, sự kiện, hoạt động kết nối và mức độ tham gia để hỗ trợ việc đưa ra quyết định.',
    icon: 'platform' as IconName,
  },
  {
    title: 'Hỗ trợ lập kế hoạch sự kiện bằng AI',
    desc: 'Hỗ trợ xây dựng đề xuất và kế hoạch sự kiện dựa trên mục tiêu tổ chức, giúp Hiệp hội giảm bớt công việc chuẩn bị.',
    icon: 'ai' as IconName,
  },
];

export const BUSINESS_FEATURES = [
  {
    title: 'Khám phá và gia nhập Hiệp hội',
    desc: 'Tìm hiểu các Hiệp hội phù hợp với lĩnh vực hoạt động, đăng ký tham gia và tiếp cận các hoạt động dành cho hội viên.',
    icon: 'association' as IconName,
  },
  {
    title: 'Đăng tải nhu cầu kinh doanh',
    desc: 'Chia sẻ nhu cầu tìm kiếm sản phẩm, dịch vụ, nhà cung cấp hoặc đối tác để mở rộng khả năng kết nối.',
    icon: 'network' as IconName,
  },
  {
    title: 'Khám phá cơ hội hợp tác',
    desc: 'Tìm kiếm các cơ hội kinh doanh, tiếp nhận lời mời kết nối và tham gia hoạt động xúc tiến thương mại.',
    icon: 'business' as IconName,
  },
  {
    title: 'Kết nối và trao đổi trực tiếp',
    desc: 'Gửi yêu cầu kết nối, trò chuyện riêng tư và xây dựng quan hệ với những doanh nghiệp phù hợp.',
    icon: 'members' as IconName,
  },
  {
    title: 'Sắp xếp cuộc gặp kinh doanh',
    desc: 'Đề xuất lịch gặp, trao đổi và theo dõi tiến trình hợp tác với đối tác.',
    icon: 'events' as IconName,
  },
  {
    title: 'Tham gia sự kiện và giao lưu',
    desc: 'Đăng ký tham gia hội thảo, sự kiện kết nối và các hoạt động do Hiệp hội tổ chức.',
    icon: 'events' as IconName,
  },
  {
    title: 'Theo dõi hoạt động hợp tác',
    desc: 'Quản lý các kết nối, cuộc gặp và ghi nhận kết quả để tiếp tục phát triển quan hệ kinh doanh.',
    icon: 'platform' as IconName,
  },
];

export const B2B_STEPS = [
  {
    step: 'Bước 1',
    title: 'Chia sẻ nhu cầu',
    desc: 'Doanh nghiệp đăng tải nhu cầu kinh doanh hoặc khám phá những cơ hội đang có trên nền tảng.',
  },
  {
    step: 'Bước 2',
    title: 'Khám phá đối tác',
    desc: 'Tìm hiểu doanh nghiệp, cơ hội kinh doanh và các lời giới thiệu phù hợp.',
  },
  {
    step: 'Bước 3',
    title: 'Thiết lập kết nối',
    desc: 'Gửi yêu cầu kết nối, trao đổi trực tiếp và xây dựng quan hệ hợp tác.',
  },
  {
    step: 'Bước 4',
    title: 'Gặp gỡ và phát triển',
    desc: 'Sắp xếp cuộc gặp, trao đổi cơ hội và ghi nhận kết quả để tiếp tục hợp tác.',
  },
];

export const HOW_IT_WORKS = {
  association: [
    'Super Admin tạo Hiệp hội và cấp tài khoản quản trị qua email.',
    'Quản trị Hiệp hội đăng ký gói và hoàn tất thanh toán để kích hoạt.',
    'Thiết lập thông tin, quản lý hội viên và tổ chức các hoạt động.',
    'Kết nối các doanh nghiệp, phát triển cộng đồng và thúc đẩy xúc tiến thương mại.',
  ],
  business: [
    'Đăng ký tài khoản và hoàn thiện hồ sơ doanh nghiệp.',
    'Gửi hồ sơ để được xác minh và xét duyệt.',
    'Khám phá Hiệp hội, đăng ký hoặc tiếp nhận lời mời gia nhập.',
    'Hoàn thiện hồ sơ hội viên, thực hiện nghĩa vụ phí và chờ xét duyệt theo quy trình.',
    'Tham gia cộng đồng, khám phá cơ hội và kết nối với các doanh nghiệp khác.',
  ],
};

export const BENEFITS = [
  {
    title: 'Một môi trường kết nối tập trung',
    desc: 'Hiệp hội và doanh nghiệp quản lý các hoạt động, thông tin và quan hệ hợp tác trên cùng một nền tảng.',
  },
  {
    title: 'Gia tăng giá trị hội viên',
    desc: 'Hiệp hội không chỉ quản lý danh sách hội viên mà còn chủ động tạo thêm cơ hội tham gia, kết nối và hợp tác.',
  },
  {
    title: 'Hỗ trợ xúc tiến thương mại thực chất',
    desc: 'Doanh nghiệp có thể đi từ việc tìm kiếm cơ hội đến kết nối, trao đổi, gặp gỡ và theo dõi kết quả.',
  },
  {
    title: 'Quản lý minh bạch và có kiểm soát',
    desc: 'Hồ sơ được xét duyệt, quyền truy cập được phân chia theo vai trò (Quản trị nền tảng, Quản trị hiệp hội, Đại diện doanh nghiệp) và hoạt động được quản lý theo phạm vi phù hợp.',
  },
  {
    title: 'Công nghệ hỗ trợ hoạt động Hiệp hội',
    desc: 'Kết hợp công cụ quản lý, phân tích và hỗ trợ AI để giảm công việc thủ công và tăng hiệu quả tổ chức.',
  },
];
