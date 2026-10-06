import type { IconName } from '@/shared/ui';

/**
 * Public product copy. Describes BizConnect's product scope and direction only:
 * no customer counts, statistics, testimonials, partner logos or claims that a capability is already live.
 */

/** In-page anchors shared by the header navigation and the sections. */
export const LANDING_SECTIONS = {
  about: 'gioi-thieu',
  capabilities: 'tinh-nang',
  journey: 'hanh-trinh',
  audience: 'doi-tuong',
  faq: 'cau-hoi',
} as const;

export const LANDING_NAV = [
  { id: LANDING_SECTIONS.about, label: 'Giới thiệu' },
  { id: LANDING_SECTIONS.capabilities, label: 'Tính năng' },
  { id: LANDING_SECTIONS.journey, label: 'Hành trình' },
  { id: LANDING_SECTIONS.audience, label: 'Đối tượng sử dụng' },
  { id: LANDING_SECTIONS.faq, label: 'Hỏi đáp' },
] as const;

export interface Capability {
  icon: IconName;
  title: string;
  description: string;
  highlights: readonly string[];
}

export const CAPABILITIES: readonly Capability[] = [
  {
    icon: 'association',
    title: 'Quản lý hiệp hội',
    description:
      'Thiết lập hồ sơ tổ chức, cơ cấu ban điều hành và quy chế hoạt động cho từng hiệp hội trên một nền tảng số chuyên nghiệp.',
    highlights: [
      'Không gian làm việc biệt lập',
      'Phân bổ ban điều hành & thư ký',
      'Quản trị hồ sơ và danh mục',
    ],
  },
  {
    icon: 'members',
    title: 'Quản lý thành viên',
    description:
      'Chuẩn hóa quy trình tiếp nhận hồ sơ gia nhập, xét duyệt kết nạp và quản lý thông tin doanh nghiệp hội viên tập trung.',
    highlights: [
      'Quy trình xét duyệt trực tuyến',
      'Danh bạ hội viên phân loại',
      'Theo dõi trạng thái hội viên',
    ],
  },
  {
    icon: 'events',
    title: 'Sự kiện & tương tác',
    description:
      'Lập kế hoạch tổ chức tọa đàm, hội thảo kết nối, quản lý khách mời, vé tham dự và các kênh trao đổi trực tiếp.',
    highlights: [
      'Quản lý vé & đăng ký tham dự',
      'Điểm danh check-in tiện lợi',
      'Khảo sát ý kiến cộng đồng',
    ],
  },
  {
    icon: 'network',
    title: 'Kết nối B2B',
    description:
      'Hỗ trợ doanh nghiệp hội viên giới thiệu năng lực cốt lõi, tìm kiếm đối tác và mở rộng cơ hội hợp tác kinh doanh tin cậy.',
    highlights: [
      'Hồ sơ năng lực doanh nghiệp',
      'Ghép nối nhu cầu cung - cầu',
      'Mạng lưới đối tác uy tín',
    ],
  },
  {
    icon: 'ai',
    title: 'AI hỗ trợ',
    description:
      'Trợ lý trí tuệ nhân tạo chuyên sâu hỗ trợ tra cứu điều lệ hiệp hội, tự động hóa soạn thảo văn bản và gợi ý đối tác tiềm năng.',
    highlights: [
      'Tra cứu quy chế & điều lệ',
      'Hỗ trợ soạn thảo nội dung',
      'Gợi ý kết nối thông minh',
    ],
  },
  {
    icon: 'payments',
    title: 'Thanh toán & vận hành',
    description:
      'Tự động hóa theo dõi hội phí, biểu phí tham gia sự kiện, phát hành biên nhận và quản lý các tác vụ vận hành thường nhật.',
    highlights: [
      'Theo dõi hội phí minh bạch',
      'Biên nhận & đối soát tự động',
      'Nhắc hạn định kỳ thông minh',
    ],
  },
];

export interface JourneyStep {
  step: string;
  title: string;
  description: string;
}

export const JOURNEY_STEPS: readonly JourneyStep[] = [
  {
    step: '01',
    title: 'Kết nối',
    description: 'Gia nhập mạng lưới hiệp hội và cộng đồng doanh nghiệp chính thống.',
  },
  {
    step: '02',
    title: 'Trao đổi',
    description: 'Cập nhật thông tin hoạt động, chính sách và tương tác cùng các hội viên.',
  },
  {
    step: '03',
    title: 'Cơ hội',
    description: 'Tham gia các diễn đàn, tọa đàm và sự kiện xúc tiến thương mại chuyên ngành.',
  },
  {
    step: '04',
    title: 'Hợp tác',
    description: 'Khớp nối cung cầu và ký kết thỏa thuận giao thương B2B tin cậy.',
  },
  {
    step: '05',
    title: 'Phát triển',
    description: 'Mở rộng quy mô, nâng cao năng lực cạnh tranh và đồng hành phát triển bền vững.',
  },
];

export interface Audience {
  icon: IconName;
  title: string;
  role: string;
  description: string;
  channels: string;
  features: readonly string[];
}

export const AUDIENCES: readonly Audience[] = [
  {
    icon: 'platform',
    title: 'Quản trị nền tảng',
    role: 'SUPER_ADMIN',
    description:
      'Vận hành toàn bộ hệ thống BizConnect, khởi tạo các tổ chức hiệp hội và quản trị các cấu hình dùng chung.',
    channels: 'Sử dụng trên giao diện Web',
    features: [
      'Khởi tạo và cấu hình không gian hiệp hội',
      'Giám sát tài nguyên và hoạt động nền tảng',
      'Quản lý danh mục và chính sách hệ thống',
    ],
  },
  {
    icon: 'association',
    title: 'Quản trị hiệp hội',
    role: 'ASSOCIATION_ADMIN',
    description:
      'Điều hành toàn diện hoạt động của hiệp hội: quản lý hội viên, tổ chức sự kiện, truyền thông và nhân sự vận hành.',
    channels: 'Sử dụng trên giao diện Web',
    features: [
      'Phê duyệt và quản lý hồ sơ hội viên',
      'Lập kế hoạch và tổ chức sự kiện tương tác',
      'Quản lý thu hội phí và thông báo điều hành',
    ],
  },
  {
    icon: 'business',
    title: 'Đại diện doanh nghiệp',
    role: 'BUSINESS_OWNER',
    description:
      'Đại diện cho doanh nghiệp hội viên tham gia các hoạt động kết nối, đăng ký sự kiện và tìm kiếm cơ hội giao thương B2B.',
    channels: 'Sử dụng trên Web và ứng dụng di động',
    features: [
      'Xây dựng hồ sơ năng lực và nhu cầu kinh doanh',
      'Đăng ký tham dự sự kiện và tọa đàm kết nối',
      'Mở rộng quan hệ hợp tác trong mạng lưới',
    ],
  },
];

/** Product principles shown under the hero: architectural qualities of the platform. */
export const PRINCIPLES: readonly { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'association',
    title: 'Đa hiệp hội độc lập',
    description: 'Mỗi hiệp hội sở hữu một không gian làm việc số riêng biệt và an toàn.',
  },
  {
    icon: 'layout',
    title: 'Tối ưu theo vai trò',
    description: 'Giao diện và quyền hạn được cấu hình chuyên biệt cho từng chủ thể.',
  },
  {
    icon: 'shield',
    title: 'Bảo mật đa tầng',
    description: 'Cơ chế xác thực hai lớp (2FA/MFA) bảo vệ chặt chẽ tài khoản quản trị.',
  },
  {
    icon: 'ai',
    title: 'Trợ lý AI chuyên biệt',
    description: 'Hỗ trợ tra cứu quy chế, tối ưu điều hành và gợi ý kết nối kinh doanh.',
  },
];

/** Hero composition preview areas: the three distinct workspaces. */
export const AREA_PREVIEWS = [
  {
    icon: 'platform' as const,
    title: 'Quản trị nền tảng',
    roleTag: 'SUPER_ADMIN',
    scope: 'Hệ thống dùng chung',
    tags: ['Hiệp hội', 'Cấu hình', 'Tài nguyên'],
  },
  {
    icon: 'association' as const,
    title: 'Quản trị hiệp hội',
    roleTag: 'ASSOCIATION_ADMIN',
    scope: 'Điều hành hiệp hội',
    tags: ['Hội viên', 'Sự kiện', 'Hội phí'],
  },
  {
    icon: 'business' as const,
    title: 'Đại diện doanh nghiệp',
    roleTag: 'BUSINESS_OWNER',
    scope: 'Khu vực doanh nghiệp',
    tags: ['Hồ sơ B2B', 'Sự kiện', 'Giao thương'],
  },
] as const;

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'BizConnect phù hợp với những mô hình hiệp hội và tổ chức nào?',
    answer:
      'BizConnect được tối ưu hóa cho các hiệp hội doanh nghiệp ngành nghề, hội doanh nhân địa phương, câu lạc bộ xúc tiến thương mại và các liên minh kinh tế mong muốn chuẩn hóa và số hóa toàn diện quy trình quản trị.',
  },
  {
    question: 'Mỗi tài khoản có thể đảm nhiệm nhiều vai trò cùng một lúc không?',
    answer:
      'Để đảm bảo tính bảo mật và phân tách trách nhiệm chặt chẽ, BizConnect áp dụng quy tắc một tài khoản tương ứng với một vai trò xác định (Quản trị nền tảng, Quản trị hiệp hội hoặc Đại diện doanh nghiệp) tại một phiên làm việc.',
  },
  {
    question: 'Trợ lý AI hỗ trợ những tác vụ cụ thể nào trong hoạt động hiệp hội?',
    answer:
      'Trợ lý AI hỗ trợ ban điều hành tra cứu nhanh quy chế hiệp hội, soạn thảo thông báo và nội dung sự kiện, tổng hợp biên bản họp và gợi ý các doanh nghiệp có nhu cầu hợp tác tương đồng.',
  },
  {
    question: 'Nền tảng hỗ trợ người dùng trên những thiết bị nào?',
    answer:
      'BizConnect cung cấp giao diện Web tối ưu chuyên sâu cho máy tính bàn phục vụ công tác điều hành quản trị, đồng thời hỗ trợ ứng dụng di động cho đại diện doanh nghiệp để theo dõi sự kiện và giao lưu đối tác thuận tiện.',
  },
  {
    question: 'Dữ liệu giữa các hiệp hội có được bảo đảm an toàn và độc lập không?',
    answer:
      'Hoàn toàn độc lập. Kiến trúc đa hiệp hội (Multi-tenant) đảm bảo mỗi hiệp hội sở hữu một không gian dữ liệu riêng biệt, chỉ thành viên được ủy quyền mới có thể truy cập thông tin nội bộ của hiệp hội.',
  },
  {
    question: 'Doanh nghiệp thành viên bắt đầu tham gia BizConnect như thế nào?',
    answer:
      'Doanh nghiệp tạo tài khoản trên BizConnect, hoàn thiện hồ sơ năng lực và gửi yêu cầu gia nhập hiệp hội tương ứng. Sau khi ban quản trị hiệp hội phê duyệt, doanh nghiệp sẽ được kích hoạt toàn bộ quyền lợi giao thương.',
  },
];
