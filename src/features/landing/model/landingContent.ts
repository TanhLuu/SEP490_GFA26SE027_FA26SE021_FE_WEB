import type { IconName } from '@/shared/ui';

/**
 * Public product copy. Describes BizConnect's product scope and direction only: no customer counts,
 * statistics, testimonials, partner logos or claims that a capability is already live.
 */

/** In-page anchors shared by the header navigation and the sections. */
export const LANDING_SECTIONS = {
  about: 'gioi-thieu',
  capabilities: 'tinh-nang',
  journey: 'hanh-trinh',
  audience: 'doi-tuong',
} as const;

export const LANDING_NAV = [
  { id: LANDING_SECTIONS.about, label: 'Giới thiệu' },
  { id: LANDING_SECTIONS.capabilities, label: 'Tính năng' },
  { id: LANDING_SECTIONS.audience, label: 'Đối tượng sử dụng' },
] as const;

export interface Capability {
  icon: IconName;
  title: string;
  description: string;
  /** Bento cell width on large screens. */
  wide?: boolean;
}

export const CAPABILITIES: readonly Capability[] = [
  {
    icon: 'association',
    title: 'Quản lý hiệp hội',
    description:
      'Thiết lập hồ sơ, cấu hình và đội ngũ vận hành cho từng hiệp hội trên cùng một nền tảng.',
    wide: true,
  },
  {
    icon: 'members',
    title: 'Quản lý thành viên',
    description: 'Theo dõi hồ sơ doanh nghiệp hội viên, quy trình kết nạp và trạng thái hội viên.',
  },
  {
    icon: 'events',
    title: 'Sự kiện & tương tác',
    description: 'Tổ chức sự kiện, đăng ký tham dự và truyền thông tới cộng đồng hội viên.',
  },
  {
    icon: 'network',
    title: 'Kết nối B2B',
    description:
      'Giúp doanh nghiệp tìm kiếm đối tác và mở rộng cơ hội giao thương trong mạng lưới hiệp hội.',
    wide: true,
  },
  {
    icon: 'ai',
    title: 'AI hỗ trợ',
    description:
      'Trợ lý AI hỗ trợ tra cứu thông tin, gợi ý và lập kế hoạch cho hoạt động của hiệp hội.',
  },
  {
    icon: 'payments',
    title: 'Thanh toán & vận hành',
    description: 'Quản lý hội phí, phí sự kiện, thông báo và các nghiệp vụ vận hành hằng ngày.',
    wide: true,
  },
];

export const JOURNEY_STEPS = [
  { title: 'Kết nối', description: 'Gia nhập mạng lưới hiệp hội và cộng đồng doanh nghiệp.' },
  { title: 'Trao đổi', description: 'Cập nhật thông tin và tương tác với cộng đồng hội viên.' },
  { title: 'Cơ hội', description: 'Tham gia sự kiện và khám phá đối tác tiềm năng.' },
  { title: 'Hợp tác', description: 'Kết nối giao thương B2B giữa các doanh nghiệp hội viên.' },
  { title: 'Phát triển', description: 'Gia tăng giá trị cho doanh nghiệp và hiệp hội.' },
] as const;

export interface Audience {
  icon: IconName;
  title: string;
  /** SYSTEM role name, shown as a small reference label. */
  role: string;
  description: string;
  channels: string;
}

export const AUDIENCES: readonly Audience[] = [
  {
    icon: 'platform',
    title: 'Quản trị nền tảng',
    role: 'SUPER_ADMIN',
    description:
      'Vận hành toàn bộ nền tảng, quản lý các hiệp hội tham gia và các cấu hình dùng chung.',
    channels: 'Sử dụng trên Web',
  },
  {
    icon: 'association',
    title: 'Quản trị hiệp hội',
    role: 'ASSOCIATION_ADMIN',
    description:
      'Điều hành hiệp hội: hội viên, sự kiện, truyền thông và đội ngũ vận hành của hiệp hội.',
    channels: 'Sử dụng trên Web',
  },
  {
    icon: 'business',
    title: 'Đại diện doanh nghiệp',
    role: 'BUSINESS_OWNER',
    description:
      'Theo dõi hoạt động hiệp hội, tham gia sự kiện và kết nối giao thương với doanh nghiệp khác.',
    channels: 'Sử dụng trên Web và ứng dụng di động',
  },
];

/** Product principles shown under the hero: true of the platform design, not usage metrics. */
export const PRINCIPLES: readonly { icon: IconName; title: string; description: string }[] = [
  { icon: 'association', title: 'Đa hiệp hội', description: 'Mỗi hiệp hội có không gian riêng' },
  { icon: 'layout', title: 'Đúng vai trò', description: 'Giao diện theo từng vai trò' },
  { icon: 'shield', title: 'Bảo mật', description: 'Xác thực hai lớp cho quản trị' },
  { icon: 'ai', title: 'AI hỗ trợ', description: 'Trợ lý cho hoạt động hiệp hội' },
];

/** Hero composition: the three application areas BizConnect provides. */
export const AREA_PREVIEWS: readonly { icon: IconName; title: string; tags: readonly string[] }[] =
  [
    { icon: 'platform', title: 'Quản trị nền tảng', tags: ['Hiệp hội', 'Cấu hình'] },
    {
      icon: 'association',
      title: 'Quản trị hiệp hội',
      tags: ['Hội viên', 'Sự kiện', 'Truyền thông'],
    },
    { icon: 'business', title: 'Doanh nghiệp', tags: ['Sự kiện', 'Kết nối B2B'] },
  ];
