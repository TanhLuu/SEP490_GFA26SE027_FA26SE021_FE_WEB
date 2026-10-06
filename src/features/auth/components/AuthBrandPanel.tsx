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
      className="relative hidden flex-col justify-between gap-10 overflow-hidden bg-inverse p-10 text-fg-inverse lg:flex"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-pill bg-primary opacity-25 blur-3xl"
      />
      <div className="relative">
        <BrandMark tone="inverse" />
      </div>
      <div className="relative">
        <p className="text-h2 text-balance">Nền tảng kết nối hiệp hội và doanh nghiệp.</p>
        <ul className="mt-8 flex flex-col gap-4">
          {POINTS.map((point) => (
            <li key={point.text} className="flex items-start gap-3 text-body text-fg-inverse-muted">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-inverse bg-inverse-raised text-fg-inverse">
                <Icon name={point.icon} className="h-4 w-4" />
              </span>
              <span className="pt-1.5">{point.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-caption text-fg-inverse-muted">
        © {new Date().getFullYear()} BizConnect
      </p>
    </aside>
  );
}
