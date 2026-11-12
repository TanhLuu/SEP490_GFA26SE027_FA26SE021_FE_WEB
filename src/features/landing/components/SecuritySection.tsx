import { BadgeCheck, KeyRound, Lightbulb, LockKeyhole, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLandingReveal } from '../model/useLandingReveal';

const SECURITY_ITEMS = [
  {
    icon: LockKeyhole,
    title: 'Cô lập khách thuê',
    description:
      'Dữ liệu của từng hiệp hội được phân lập và kiểm soát truy cập theo phạm vi tổ chức.',
  },
  {
    icon: KeyRound,
    title: 'Phân quyền theo phạm vi',
    description:
      'Quyền truy cập được quản lý theo vai trò và nhiệm vụ của quản trị viên, nhân viên và thành viên.',
  },
  {
    icon: BadgeCheck,
    title: 'Hồ sơ doanh nghiệp đã xác minh',
    description:
      'Hồ sơ doanh nghiệp được xét duyệt để hỗ trợ kết nối và giới thiệu đối tác trong mạng lưới.',
  },
  {
    icon: Lightbulb,
    title: 'Gợi ý AI có kiểm soát',
    description:
      'AI gợi ý, con người quyết định. Quản trị viên quản lý tài liệu và chính sách sử dụng AI.',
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
            Niềm tin là nền tảng của mọi kết nối
          </h2>
          <p className="mt-6 text-base leading-7 text-slate-600 sm:text-lg">
            BizConnect được thiết kế để hiệp hội luôn nắm quyền kiểm soát thành viên, dữ liệu và
            cách AI được áp dụng.
          </p>

          <div className="mt-8 flex items-center gap-4 rounded-3xl border border-green-100 bg-white/90 p-5 shadow-lg shadow-green-900/5 sm:mt-10 sm:p-6">
            <ShieldCheck aria-hidden="true" className="h-10 w-10 shrink-0 text-green-600" />
            <p className="text-sm leading-6 text-slate-600">
              Các nguyên tắc bảo mật được tích hợp trong thiết kế và vận hành nền tảng.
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
