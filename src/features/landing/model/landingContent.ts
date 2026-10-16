import type { IconName } from '@/shared/ui';

export const LANDING_SECTIONS = {
  about: 'gioi-thieu',
  features: 'tinh-nang',
  problem: 'van-de',
  solutions: 'giai-phap',
  association: 'hiep-hoi',
  business: 'doanh-nghiep',
  b2b: 'xuc-tien-b2b',
  howItWorks: 'cach-hoat-dong',
  security: 'bao-mat',
  benefits: 'loi-ich',
  contact: 'lien-he',
  cta: 'dang-ky',
} as const;

export const LANDING_NAV = [
  { id: LANDING_SECTIONS.about, label: 'Giới thiệu' },
  { id: 'features', label: 'Tính năng' },
  { id: 'how', label: 'Cách hoạt động' },
  { id: 'solutions', label: 'Giải pháp' },
  { id: LANDING_SECTIONS.association, label: 'Hiệp hội' },
  { id: LANDING_SECTIONS.business, label: 'Doanh nghiệp' },
  { id: LANDING_SECTIONS.b2b, label: 'Xúc tiến B2B' },
  { id: 'security', label: 'Giá trị cốt lõi' },
  { id: 'get-started', label: 'Bắt đầu' },
] as const;

export const PROBLEMS = {
  title: 'Kết nối đúng đối tác vẫn là thách thức đối với Hiệp hội và Doanh nghiệp',
  desc: 'Các Hiệp hội và doanh nghiệp đều mong muốn mở rộng mạng lưới hợp tác. Tuy nhiên, việc tìm kiếm đối tác phù hợp, quản lý hội viên và duy trì hoạt động kết nối vẫn gặp nhiều khó khăn.',
  association: [
    'Thông tin hội viên phân tán, khó quản lý tập trung và thiếu tính bảo mật đa khách thuê.',
    'Khó theo dõi mức độ tham gia các hoạt động và giá trị đem lại cho từng hội viên.',
    'Tổ chức sự kiện, phát hành vé và điểm danh check-in tốn kém thời gian.',
    'Thiếu công cụ tổng hợp báo cáo và phân tích AI để đánh giá hiệu quả xúc tiến thương mại.',
  ],
  business: [
    'Khó tiếp cận các Hiệp hội uy tín và cộng đồng doanh nghiệp thẩm định chính danh.',
    'Thiếu kênh đăng tải nhu cầu và thuật toán gợi ý đối tác theo chuỗi cung ứng.',
    'Việc kết nối còn phụ thuộc thủ công vào quan hệ truyền thống và sự may rủi.',
    'Khó quản lý nhật ký gặp gỡ B2B và đo lường tỷ lệ chuyển đổi hợp tác kinh doanh.',
  ],
  conclusion:
    'BizConnect được xây dựng để thu hẹp những khoảng cách đó bằng công nghệ AI tiên tiến.',
};

export const CORE_VALUES = [
  {
    title: 'Kết nối',
    desc: 'Đưa Hiệp hội và doanh nghiệp đến gần nhau hơn trong một hệ sinh thái thống nhất và phân lập an toàn.',
    icon: 'network' as IconName,
  },
  {
    title: 'Hợp tác',
    desc: 'Hỗ trợ doanh nghiệp tìm kiếm đối tác chiến lược và cơ hội kinh doanh thiết thực nhờ thuật toán ghép đôi AI.',
    icon: 'business' as IconName,
  },
  {
    title: 'Phát triển',
    desc: 'Giúp Hiệp hội nâng cao giá trị cho hội viên và thúc đẩy hoạt động xúc tiến thương mại hiệu quả.',
    icon: 'association' as IconName,
  },
];

/** 6 Tính năng cốt lõi theo thiết kế chuẩn Enterprise SaaS */
export const SIX_CORE_FEATURES = [
  {
    id: 'association-management',
    title: 'Quản trị Hiệp hội',
    titleEn: 'Association Management',
    desc: 'Kiến trúc đa khách thuê phân lập dữ liệu độc lập. Quản lý toàn bộ tổ chức, phân cấp quyền hạn chi tiết và kiểm soát dòng thông tin nội bộ an toàn.',
    badge: 'Multi-Tenant RBAC',
    gradient: 'from-[#45E6FF]/20 to-[#537CFF]/20',
    iconColor: '#45E6FF',
    accentBorder: 'hover:border-[#45E6FF]/50',
    tags: ['Tenant Isolation', 'Custom Roles', 'Audit Log'],
  },
  {
    id: 'membership-benefits',
    title: 'Hội viên & Phúc lợi',
    titleEn: 'Membership & Benefits',
    desc: 'Tự động hóa toàn bộ vòng đời hội viên từ tiếp nhận hồ sơ, xét duyệt, phân loại cấp bậc hội viên đến thu phí định kỳ và kích hoạt đặc quyền.',
    badge: 'Lifecycle Engine',
    gradient: 'from-[#537CFF]/20 to-[#9B7CFF]/20',
    iconColor: '#537CFF',
    accentBorder: 'hover:border-[#537CFF]/50',
    tags: ['Auto Tiering', 'Dues Tracking', 'Perks Hub'],
  },
  {
    id: 'events-qr-checkin',
    title: 'Sự kiện & Check-in QR',
    titleEn: 'Events & QR Check-in',
    desc: 'Lên lịch sự kiện hội thảo, diễn đàn xúc tiến, phát hành vé điện tử mã hóa và hỗ trợ check-in tốc độ cao bằng mã QR bảo mật chống gian lận.',
    badge: 'Real-time Attendance',
    gradient: 'from-[#9B7CFF]/20 to-[#45E6FF]/20',
    iconColor: '#9B7CFF',
    accentBorder: 'hover:border-[#9B7CFF]/50',
    tags: ['Dynamic QR', 'Self Check-in', 'Instant Analytics'],
  },
  {
    id: 'ai-partner-matching',
    title: 'AI Ghép đôi đối tác',
    titleEn: 'AI Partner Matching',
    desc: 'Thuật toán học máy phân tích hồ sơ năng lực, quy mô và nhu cầu chuỗi cung ứng để gợi ý đối tác tiềm năng với độ chính xác và tương thích cao nhất.',
    badge: 'Smart Engine 98.4%',
    gradient: 'from-[#45E6FF]/25 to-[#9B7CFF]/25',
    iconColor: '#45E6FF',
    accentBorder: 'hover:border-[#45E6FF]/50',
    tags: ['Neural Match', 'Supply Fit', 'Verified Trust'],
  },
  {
    id: 'trade-opportunities',
    title: 'Cơ hội xúc tiến thương mại',
    titleEn: 'Trade Promotion Opportunities',
    desc: 'Không gian mở để doanh nghiệp công bố nhu cầu mua sắm sỉ, tìm đại lý, gói thầu sản xuất và tiếp nhận chào giá chính thống từ các đối tác thẩm định.',
    badge: 'B2B Marketplace',
    gradient: 'from-[#537CFF]/20 to-[#45E6FF]/20',
    iconColor: '#537CFF',
    accentBorder: 'hover:border-[#537CFF]/50',
    tags: ['Demand Feeds', 'B2B RFQ', 'Verified Deals'],
  },
  {
    id: 'referrals-meetings-analytics',
    title: 'Giới thiệu, Lịch gặp & Phân tích',
    titleEn: 'Referrals, Meetings & Analytics',
    desc: 'Tạo cơ chế gửi thư giới thiệu uy tín, xếp lịch họp 1-on-1 trực tiếp hoặc trực tuyến, kèm bảng điều khiển trực quan hóa tỷ lệ chuyển đổi hợp tác.',
    badge: 'Executive Suite',
    gradient: 'from-[#9B7CFF]/20 to-[#537CFF]/20',
    iconColor: '#9B7CFF',
    accentBorder: 'hover:border-[#9B7CFF]/50',
    tags: ['1-on-1 Scheduler', 'Referral Flow', 'ROI Dashboard'],
  },
];

/** Lộ trình 6 bước: Discover a Need → AI Matching → Referral → Connection → Meeting → Outcome */
export const HOW_IT_WORKS_STEPS = [
  {
    stepNumber: '01',
    enTitle: 'Discover a Need',
    title: 'Xác định Nhu cầu',
    desc: 'Doanh nghiệp đăng tải nhu cầu tìm nhà cung ứng, giải pháp kỹ thuật hoặc thị trường tiêu thụ mới với các tiêu chí định lượng rõ ràng.',
    icon: 'search',
    glowColor: '#45E6FF',
  },
  {
    stepNumber: '02',
    enTitle: 'AI Matching',
    title: 'AI Ghép đôi Phù hợp',
    desc: 'Hệ thống AI xử lý đối chiếu hồ sơ năng lực, đánh giá độ tin cậy và xếp hạng những đối tác phù hợp nhất theo thời gian thực.',
    icon: 'sparkles',
    glowColor: '#537CFF',
  },
  {
    stepNumber: '03',
    enTitle: 'Referral',
    title: 'Giới thiệu Đảm bảo',
    desc: 'Hiệp hội hoặc đối tác liên minh bảo chứng chuyển tiếp cơ hội, đảm bảo uy tín và tư cách pháp lý của hai bên tham gia.',
    icon: 'shield',
    glowColor: '#9B7CFF',
  },
  {
    stepNumber: '04',
    enTitle: 'Connection',
    title: 'Thiết lập Kết nối',
    desc: 'Kích hoạt kênh tương tác trực tiếp, trao đổi hồ sơ năng lực và các điều khoản hợp tác sơ bộ trên môi trường bảo mật.',
    icon: 'network',
    glowColor: '#45E6FF',
  },
  {
    stepNumber: '05',
    enTitle: 'Meeting',
    title: 'Sắp xếp Cuộc gặp B2B',
    desc: 'Tự động hóa xếp lịch gặp gỡ 1-on-1, đồng bộ lịch làm việc và chuẩn bị nội dung đàm phán thương mại giữa các đại diện.',
    icon: 'calendar',
    glowColor: '#537CFF',
  },
  {
    stepNumber: '06',
    enTitle: 'Outcome',
    title: 'Ghi nhận Kết quả',
    desc: 'Ký kết thỏa thuận hợp tác, ghi nhận giá trị hợp đồng thương mại và theo dõi lộ trình phát triển quan hệ đối tác bền vững.',
    icon: 'trophy',
    glowColor: '#9B7CFF',
  },
];

/** Bảo mật & Tin cậy theo tiêu chuẩn Doanh nghiệp */
export const SECURITY_TRUST_ITEMS = [
  {
    title: 'Phân lập Đa khách thuê (Tenant Isolation)',
    titleEn: 'Multi-Tenant Data Isolation',
    desc: 'Dữ liệu của từng Hiệp hội và Doanh nghiệp được cách ly logic và kiểm soát truy cập nghiêm ngặt. Tuyệt đối không xảy ra hiện tượng rò rỉ hay xem chéo trái phép.',
    badge: 'Database Schema Isolation',
  },
  {
    title: 'Phân quyền Theo phạm vi (Scoped Permissions)',
    titleEn: 'Granular Role-Based Access Control',
    desc: 'Mô hình phân quyền chuẩn mực với 3 vai trò hệ thống và các vai trò nhân viên tùy biến theo từng Hiệp hội, đảm bảo đúng người, đúng quyền hạn.',
    badge: 'Zero-Trust RBAC',
  },
  {
    title: 'Xác minh Hồ sơ Doanh nghiệp (Verified Profiles)',
    titleEn: 'KYB & Verified Business Identities',
    desc: 'Tất cả doanh nghiệp tham gia xúc tiến thương mại đều trải qua quy trình xác thực mã số thuế, đại diện pháp luật và thẩm định từ Hiệp hội quản lý.',
    badge: '100% KYC / KYB Compliant',
  },
  {
    title: 'AI Khuyến nghị Có Kiểm soát (Controlled AI)',
    titleEn: 'Safe & Governed AI Recommendations',
    desc: 'Mô hình AI chỉ hoạt động trong phạm vi dữ liệu được phép, tôn trọng bí mật kinh doanh và không sử dụng dữ liệu riêng tư của doanh nghiệp để đào tạo bên ngoài.',
    badge: 'Enterprise AI Governance',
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
    desc: 'Hiệp hội và doanh nghiệp quản lý các hoạt động, thông tin và quan hệ hợp tác trên cùng một nền tảng đa khách thuê.',
  },
  {
    title: 'Gia tăng giá trị hội viên',
    desc: 'Hiệp hội không chỉ quản lý danh sách hội viên mà còn chủ động tạo thêm cơ hội tham gia, kết nối và hợp tác thiết thực.',
  },
  {
    title: 'Hỗ trợ xúc tiến thương mại thực chất',
    desc: 'Doanh nghiệp có thể đi từ việc tìm kiếm cơ hội đến kết nối, trao đổi, gặp gỡ và theo dõi kết quả đo lường được.',
  },
  {
    title: 'Quản lý minh bạch và có kiểm soát',
    desc: 'Hồ sơ được xét duyệt, quyền truy cập được phân chia theo vai trò (Quản trị nền tảng, Quản trị hiệp hội, Đại diện doanh nghiệp) và hoạt động được quản lý an toàn.',
  },
  {
    title: 'Công nghệ AI hỗ trợ vận hành',
    desc: 'Kết hợp công cụ quản lý, phân tích dữ liệu và thuật toán ghép đôi AI để giảm bớt công việc thủ công và tối đa hóa cơ hội giao thương.',
  },
];
