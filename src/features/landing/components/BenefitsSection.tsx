import { motion } from 'framer-motion';
import { ShieldCheck, Lock, KeyRound, BadgeCheck, Lightbulb } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

const TRUST_ITEMS = [
  {
    icon: Lock,
    title: 'Cô lập khách thuê',
    desc: 'Dữ liệu của từng hiệp hội được tách riêng, không khách thuê nào khác xem được.',
  },
  {
    icon: KeyRound,
    title: 'Phân quyền theo phạm vi',
    desc: 'Truy cập theo vai trò cho quản trị viên, nhân viên và thành viên, đến từng hành động.',
  },
  {
    icon: BadgeCheck,
    title: 'Hồ sơ doanh nghiệp đã xác minh',
    desc: 'Thành viên được xét duyệt trước khi xuất hiện trong ghép nối và danh bạ.',
  },
  {
    icon: Lightbulb,
    title: 'Gợi ý AI có kiểm soát',
    desc: 'AI gợi ý, con người quyết định. Quản trị viên quy định dữ liệu được phép dùng.',
  },
];

/**
 * Section: BẢO MẬT & NIỀM TIN (Light Theme)
 */
export function BenefitsSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.benefits}-title`;

  return (
    <section
      id="security"
      className={`relative scroll-mt-24 py-28 text-left overflow-hidden transition-colors duration-300 ${
        isDark
          ? 'bg-gradient-to-b from-[#0a1020] to-[#080b14]'
          : 'bg-gradient-to-b from-slate-50/50 to-sky-50/30'
      }`}
    >
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-2">
        {/* Left Column */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <h3 className="sr-only">Quản trị nền tảng</h3>

          <div
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em] shadow-sm ${
              isDark
                ? 'border-sky-900 bg-sky-950/50 text-sky-400'
                : 'border-sky-200 bg-sky-50 text-sky-600'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-ping" aria-hidden="true" />
            Bảo mật & niềm tin
          </div>

          <h2
            id={headingId}
            className={`mt-4 text-3xl font-extrabold sm:text-5xl tracking-tight leading-tight ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            Niềm tin là nền tảng của mọi kết nối
          </h2>

          <p
            className={`mt-5 text-base sm:text-lg font-medium leading-relaxed ${
              isDark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            BizConnect được thiết kế để hiệp hội luôn nắm quyền kiểm soát thành viên, dữ liệu và
            cách AI được áp dụng.
          </p>

          <div
            className={`mt-10 inline-flex items-center gap-4.5 rounded-2xl border p-5 ${
              isDark
                ? 'bg-[#0d1322] border-slate-700 shadow-lg shadow-black/20'
                : 'bg-white border-slate-200/90 shadow-lg shadow-slate-200/50'
            }`}
          >
            <div
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border text-sky-600 ${
                isDark ? 'bg-sky-950/50 border-sky-900' : 'bg-sky-50 border-sky-100'
              }`}
            >
              <ShieldCheck className="h-7 w-7 text-sky-600" />
            </div>
            <p
              className={`text-sm font-semibold leading-relaxed ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}
            >
              Các nguyên tắc bảo mật nằm sẵn trong nền tảng, <br className="hidden sm:block" />
              không phải gắn thêm về sau.
            </p>
          </div>
        </motion.div>

        {/* Right Column Grid */}
        <div className="grid gap-5 sm:grid-cols-2">
          {TRUST_ITEMS.map(({ icon: IconComp, title, desc }, idx) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className={`border hover:border-sky-400 group h-full rounded-2xl p-6 transition-all duration-300 ${
                isDark
                  ? 'bg-[#0d1322] border-slate-700/70 shadow-lg shadow-black/20 hover:shadow-xl'
                  : 'bg-white border-slate-200/90 shadow-lg shadow-slate-200/50 hover:border-sky-300 hover:shadow-xl'
              }`}
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl border text-sky-600 group-hover:scale-110 transition-transform ${
                  isDark ? 'bg-sky-950/50 border-sky-900' : 'bg-sky-50 border-sky-100'
                }`}
              >
                <IconComp className="h-5 w-5" />
              </div>

              <h3
                className={`mt-4 text-base font-bold group-hover:text-sky-500 transition-colors ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                {title}
              </h3>

              <p
                className={`mt-2 text-sm leading-relaxed font-medium ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                {desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
