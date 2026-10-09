import { Icon, type IconName } from '@/shared/ui';

const POINTS: readonly { icon: IconName; text: string }[] = [
  { icon: 'association', text: 'Bảo hộ vị thế độc quyền một ngành nghề cho mỗi đại diện doanh nghiệp.' },
  { icon: 'network', text: 'Giao lưu cơ hội Referral B2B và xác thực doanh số thực chứng.' },
  { icon: 'shield', text: 'Bảo mật danh tính cấp cao với chuẩn xác thực đa tầng (MFA).' },
];

/**
 * Brand panel hiển thị bên cạnh các biểu mẫu xác thực (Auth) trên màn hình lớn.
 * Tông màu xanh dương sáng, thanh lịch (Luminous Executive Royal Blue):
 * Sang trọng, nổi bật, tinh tế và tối ưu độ tương phản cho doanh nhân.
 */
export function AuthBrandPanel() {
  return (
    <aside
      aria-label="Giới thiệu BizConnect"
      className="relative hidden flex-col justify-between gap-6 border-r border-[#26538A] bg-gradient-to-b from-[#184478] via-[#153B6A] to-[#102F54] p-6 lg:p-8 text-[#FFFFFF] lg:flex shadow-inner"
    >
      {/* Brand Header */}
      <div className="relative">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center font-serif text-[11px] font-medium tracking-wider text-[#FFFFFF] bg-[#22538F] border border-[#2E68B0] shadow-xs"
          >
            BC
          </span>
          <span className="font-serif text-base tracking-tight text-[#FFFFFF]">
            BizConnect
          </span>
        </div>
      </div>

      {/* Main Prose & Key Pillars */}
      <div className="relative">
        <div className="mb-2 flex items-center gap-2">
          <span className="h-px w-5 bg-[#F3D78F]" aria-hidden="true" />
          <span className="font-sans text-[10px] font-medium uppercase tracking-[0.2em] text-[#F3D78F]">
            Định chế liên minh
          </span>
        </div>

        <p className="font-serif text-xl font-normal leading-snug text-[#FFFFFF]">
          Hạ tầng giao thương tinh hoa dành cho giới lãnh đạo Chapter.
        </p>

        <ul className="mt-6 flex flex-col gap-3.5">
          {POINTS.map((point) => (
            <li key={point.text} className="flex items-start gap-3 text-xs font-light leading-relaxed text-[#D2E2F4]">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border border-[#2B5D99] bg-[#1A4373] text-[#F3D78F]">
                <Icon name={point.icon} className="h-3 w-3" />
              </span>
              <span className="pt-0.5">{point.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Footer footnote */}
      <div className="flex items-center justify-between border-t border-[#244E80] pt-3 font-mono text-[10px] text-[#A6C8EE]">
        <span>BIZCONNECT // PROTOCOL</span>
        <span className="text-[#F3D78F]">EST. 2026</span>
      </div>
    </aside>
  );
}
