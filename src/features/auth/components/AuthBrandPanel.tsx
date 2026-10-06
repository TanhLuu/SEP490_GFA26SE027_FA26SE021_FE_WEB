import { BrandMark, Icon, type IconName } from '@/shared/ui';

const POINTS: readonly { icon: IconName; text: string }[] = [
  { icon: 'association', text: 'Quản lý hiệp hội và hội viên trên một nền tảng' },
  { icon: 'network', text: 'Sự kiện và kết nối giao thương B2B' },
  { icon: 'shield', text: 'Bảo vệ tài khoản với xác thực hai lớp' },
];

/**
 * Brand context beside the auth forms on wide screens: what BizConnect is, never live data.
 * Hidden below `lg`, where the form alone keeps the flow focused.
 */
export function AuthBrandPanel() {
  return (
    <aside
      aria-label="Giới thiệu BizConnect"
      className="hidden flex-col justify-between gap-10 bg-primary p-10 text-fg-on-action lg:flex"
    >
      <BrandMark tone="inverse" />
      <div>
        <p className="text-h2 text-balance">Nền tảng kết nối hiệp hội và doanh nghiệp.</p>
        <ul className="mt-8 flex flex-col gap-4">
          {POINTS.map((point) => (
            <li key={point.text} className="flex items-start gap-3 text-body-lg">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-hover">
                <Icon name={point.icon} className="h-5 w-5" />
              </span>
              <span className="pt-1">{point.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-caption">© {new Date().getFullYear()} BizConnect</p>
    </aside>
  );
}
