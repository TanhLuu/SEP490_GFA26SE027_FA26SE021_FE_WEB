import { motion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck } from 'lucide-react';
import { BENEFITS, LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

/**
 * Section: GIÁ TRỊ CỐT LÕI
 */
export function BenefitsSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.benefits}-title`;

  return (
    <section
      id="security"
      aria-labelledby={headingId}
      className={`relative scroll-mt-24 overflow-hidden py-20 transition-colors duration-300 sm:py-24 ${
        isDark
          ? 'bg-gradient-to-b from-[#0a1020] to-[#080b14]'
          : 'bg-gradient-to-b from-slate-50 to-sky-50/60'
      }`}
    >
      <div className="mx-auto max-w-screen-2xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h3 className="sr-only">Quản trị nền tảng</h3>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className={`mb-5 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'border-slate-600 text-slate-200' : 'border-slate-400 text-slate-700'
            }`}
          >
            <BadgeCheck aria-hidden="true" className="h-4 w-4" />
            Giá trị thực chứng
          </motion.div>

          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className={`text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            Tại sao chọn{' '}
            <span className="bg-gradient-to-r from-blue-500 via-cyan-400 to-violet-500 bg-clip-text text-transparent">
              BizConnect?
            </span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className={`mx-auto mt-4 max-w-3xl text-base leading-relaxed sm:text-lg ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            Nền tảng kiến tạo giá trị thực chứng, đảm bảo tính bảo mật, minh bạch và hiệu quả xúc
            tiến cao nhất cho các tổ chức hiệp hội và cộng đồng thương gia.
          </motion.p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:mt-16 lg:grid-cols-6 lg:gap-8">
          {BENEFITS.map(({ title, desc }, index) => (
            <motion.article
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
              className={`group relative flex min-h-64 flex-col overflow-hidden rounded-3xl border p-7 transition-all duration-300 sm:p-8 lg:col-span-2 ${
                index === 3 ? 'lg:col-start-2' : ''
              } ${
                index === 4
                  ? 'sm:col-span-2 sm:mx-auto sm:w-1/2 lg:col-start-4 lg:mx-0 lg:w-auto'
                  : ''
              } ${
                isDark
                  ? 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                  : index % 3 === 1
                    ? 'border-slate-400 bg-gradient-to-br from-blue-100/80 via-indigo-100/80 to-violet-100/70 hover:border-slate-500'
                    : 'border-slate-400 bg-gradient-to-br from-white/90 via-sky-50/90 to-blue-100/80 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <span
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    isDark ? 'text-slate-300' : 'text-slate-800'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')} // Giá trị cốt lõi
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className={`h-5 w-5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                    isDark ? 'text-slate-300' : 'text-slate-800'
                  }`}
                />
              </div>

              <h3
                className={`mt-6 text-xl font-bold leading-snug tracking-tight sm:text-2xl ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                {title}
              </h3>

              <p
                className={`mt-3 text-sm leading-relaxed sm:text-base ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                {desc}
              </p>

              <div
                aria-hidden="true"
                className="mt-auto h-0.5 w-full origin-left scale-x-0 bg-gradient-to-r from-violet-400 to-cyan-400 pt-0 transition-transform duration-300 group-hover:mt-6 group-hover:scale-x-100"
              />
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
