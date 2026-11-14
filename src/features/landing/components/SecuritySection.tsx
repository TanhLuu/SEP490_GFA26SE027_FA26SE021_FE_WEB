import { BadgeCheck, KeyRound, Lightbulb, LockKeyhole, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLandingReveal } from '../model/useLandingReveal';

const SECURITY_ITEMS = [
  {
    icon: LockKeyhole,
    title: 'Dữ liệu riêng cho từng hiệp hội',
    description:
      'Dữ liệu của mỗi hiệp hội được tách biệt. Người dùng chỉ được truy cập thông tin theo quyền được cấp.',
  },
  {
    icon: KeyRound,
    title: 'Quyền rõ ràng cho từng người',
    description:
      'Quản trị viên, nhân viên và hội viên được xem thông tin và sử dụng chức năng phù hợp với nhiệm vụ của mình.',
  },
  {
    icon: BadgeCheck,
    title: 'Hồ sơ doanh nghiệp được xét duyệt',
    description:
      'Hồ sơ đăng ký được kiểm tra và xét duyệt trước khi doanh nghiệp tham gia kết nối trên nền tảng.',
  },
  {
    icon: Lightbulb,
    title: 'AI hỗ trợ, bạn quyết định',
    description:
      'AI đề xuất đối tác và hỗ trợ tìm thông tin. Bạn xem xét gợi ý và tự quyết định bước tiếp theo.',
  },
];

export function SecuritySection() {
  const reveal = useLandingReveal();
  return (
    <section
      id="security"
      aria-labelledby="landing-security-title"
      className="scroll-mt-24 overflow-hidden bg-green-50/70 px-6 py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <motion.div {...reveal(0, 'left')}>
          <p className="text-xs font-bold uppercase tracking-widest text-green-700">
            Bảo mật & niềm tin
          </p>
          <h2
            id="landing-security-title"
            className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl"
          >
            An tâm khi quản lý và kết nối
          </h2>
          <p className="mt-6 text-base leading-7 text-slate-600 sm:text-lg">
            BizConnect giúp hiệp hội quản lý dữ liệu, cấp quyền cho từng người và sử dụng AI để hỗ
            trợ công việc.
          </p>

          <div className="mt-8 flex items-center gap-4 rounded-3xl border border-green-100 bg-white/90 p-5 shadow-lg shadow-green-900/5 sm:mt-10 sm:p-6">
            <ShieldCheck aria-hidden="true" className="h-10 w-10 shrink-0 text-green-600" />
            <p className="text-sm leading-6 text-slate-600">
              Mỗi tài khoản chỉ được xem và thao tác trong phạm vi quyền được cấp.
            </p>
          </div>
        </motion.div>

        <div className="grid gap-4 sm:grid-cols-2">
          {SECURITY_ITEMS.map(({ icon: Icon, title, description }, index) => (
            <motion.article
              key={title}
              {...reveal(index * 0.12, 'right')}
              className="landing-motion-card rounded-3xl border border-green-100 bg-white/90 p-6 shadow-lg shadow-green-900/5"
            >
              <Icon aria-hidden="true" className="h-6 w-6 text-green-600" />
              <h3 className="mt-5 text-base font-semibold leading-6 text-slate-900">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
