import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { B2B_STEPS, LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

/**
 * Section 7: XÚC TIẾN THƯƠNG MẠI B2B
 */
export function B2bTradeSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.b2b}-title`;

  return (
    <section
      id={LANDING_SECTIONS.b2b}
      aria-labelledby={headingId}
      className={`relative z-10 scroll-mt-24 overflow-hidden py-20 text-center transition-colors duration-300 sm:py-24 ${
        isDark ? 'bg-slate-950' : 'bg-gradient-to-b from-white via-cyan-50/50 to-slate-50'
      }`}
    >
      <div className="relative mx-auto w-full max-w-6xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'border-cyan-700 text-cyan-300' : 'border-cyan-300 text-cyan-800'
            }`}
          >
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Xúc tiến thương mại B2B
          </motion.div>

          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className={`mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            Từ nhu cầu kinh doanh đến{' '}
            <span className="bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
              những kết nối có giá trị
            </span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className={`mx-auto mt-4 max-w-3xl text-base leading-relaxed sm:text-lg ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            BizConnect không chỉ giúp doanh nghiệp tìm thấy nhau, mà còn hỗ trợ từng bước trong quá
            trình xây dựng quan hệ hợp tác thương mại thực chất và bền vững.
          </motion.p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 text-left sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          {B2B_STEPS.map((step, index) => (
            <motion.article
              key={step.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: index * 0.09 }}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-7 transition-colors duration-300 ${
                isDark
                  ? 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                  : index % 2 === 0
                    ? 'border-slate-400 bg-gradient-to-br from-white/90 via-cyan-50/80 to-blue-100/80 hover:border-slate-500'
                    : 'border-slate-400 bg-gradient-to-br from-white/90 via-blue-50/80 to-indigo-100/80 hover:border-slate-500'
              }`}
            >
              <div>
                <span
                  className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-semibold ${
                    isDark
                      ? 'border-cyan-800 bg-cyan-950/50 text-cyan-300'
                      : 'border-cyan-300 bg-cyan-50 text-cyan-800'
                  }`}
                >
                  {step.step}
                </span>

                <h3
                  className={`mt-5 text-xl font-bold transition-colors ${
                    isDark
                      ? 'text-slate-100 group-hover:text-cyan-300'
                      : 'text-slate-900 group-hover:text-cyan-800'
                  }`}
                >
                  {step.title}
                </h3>

                <p
                  className={`mt-3 text-sm leading-relaxed sm:text-base ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
                  {step.desc}
                </p>
              </div>

              {index < B2B_STEPS.length - 1 ? (
                <ArrowRight
                  aria-hidden="true"
                  className={`mt-8 h-4 w-4 self-end ${
                    isDark ? 'text-slate-500' : 'text-slate-700'
                  }`}
                />
              ) : null}
            </motion.article>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className={`mx-auto mt-12 max-w-3xl rounded-3xl border p-7 text-center sm:mt-16 sm:p-8 ${
            isDark
              ? 'border-slate-700 bg-slate-900/80'
              : 'border-slate-300 bg-gradient-to-r from-blue-50 to-cyan-50'
          }`}
        >
          <p
            className={`text-base font-medium italic leading-relaxed sm:text-xl ${
              isDark ? 'text-slate-200' : 'text-slate-800'
            }`}
          >
            “Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến trong hành trình phát triển
            doanh nghiệp.”
          </p>
          <div
            className={`mt-4 flex items-center justify-center gap-2.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'text-cyan-300' : 'text-cyan-800'
            }`}
          >
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            <span>B2B Trade Promotion Engine</span>
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
