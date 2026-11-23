import { ShieldCheck, UsersRound, Workflow } from 'lucide-react';

const POINTS = [
  { icon: UsersRound, text: 'Kết nối hiệp hội và cộng đồng doanh nghiệp trong cùng một nền tảng.' },
  { icon: Workflow, text: 'Quản lý hoạt động và cơ hội hợp tác B2B tập trung.' },
  { icon: ShieldCheck, text: 'Bảo vệ tài khoản với xác thực nhiều lớp.' },
];

/**
 * Brand panel hiển thị bên cạnh các biểu mẫu xác thực (Auth) trên màn hình lớn.
 * Brand surface paired with the public landing page's light and dark themes.
 */
export function AuthBrandPanel() {
  return (
    <aside
      aria-label="Giới thiệu BizConnect"
      className="auth-brand-panel relative hidden flex-col justify-between gap-8 overflow-hidden border-r border-green-100 bg-gradient-to-br from-green-50 via-white to-slate-50 p-7 text-slate-900 lg:flex lg:p-9"
    >
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-green-300/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative">
        <span className="inline-flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#15803d] text-xs font-bold tracking-wide text-white shadow-sm"
          >
            BC
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">BizConnect</span>
        </span>
      </div>

      <div className="relative">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-green-200/80 bg-white/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-green-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Không gian BizConnect</span>
        </div>

        <p className="max-w-sm text-2xl font-bold leading-tight tracking-tight text-slate-900">
          Mở rộng kết nối. Tạo thêm cơ hội kinh doanh.
        </p>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
          Nền tảng điều hành hiệp hội và kết nối giao thương B2B dành cho cộng đồng doanh nghiệp.
        </p>

        <ul className="mt-8 flex flex-col gap-4">
          {POINTS.map(({ icon: PointIcon, text }) => (
            <li
              key={text}
              className="flex items-start gap-3 text-xs leading-relaxed text-slate-600"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-green-100 bg-white/80 text-green-600 shadow-sm">
                <PointIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="pt-1.5">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative flex items-center gap-2 border-t border-green-100 pt-4 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        <span>Đăng nhập an toàn</span>
        <span className="ml-auto">BizConnect</span>
      </div>
    </aside>
  );
}
