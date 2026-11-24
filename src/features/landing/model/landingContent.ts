export const LANDING_SECTIONS = {
  about: 'gioi-thieu',
  features: 'tinh-nang',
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
  { id: 'solutions', label: 'Giải pháp' },
  { id: 'how', label: 'Cách hoạt động' },
  { id: 'security', label: 'Bảo mật' },
] as const;
