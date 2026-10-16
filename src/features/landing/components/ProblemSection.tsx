import { motion } from 'framer-motion';
import { Icon } from '@/shared/ui';
import { LANDING_SECTIONS, PROBLEMS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

/**
 * Section 3: VẤN ĐỀ – "Kết nối đúng đối tác vẫn là thách thức"
 */
export function ProblemSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.problem}-title`;

  return (
    <section
      id={LANDING_SECTIONS.problem}
      aria-labelledby={headingId}
      className={`relative z-10 scroll-mt-24 overflow-hidden py-20 text-center transition-colors duration-300 sm:py-24 ${
        isDark ? 'bg-slate-950' : 'bg-gradient-to-b from-slate-50 to-sky-50/60'
      }`}
    >
      {/* Background Ambient Glows */}
      <div
        className="pointer-events-none absolute top-1/3 left-1/4 h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/10 blur-[130px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-1/4 right-1/4 h-[350px] w-[350px] rounded-full bg-cyan-500/10 blur-[130px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-6xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'border-amber-500/30 text-amber-300' : 'border-amber-300 text-amber-800'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            Thực trạng & Thách thức
          </motion.div>

          {/* Section Title */}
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
            {PROBLEMS.title}
          </motion.h2>

          {/* Section Description */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className={`mx-auto mt-4 max-w-3xl text-base leading-relaxed sm:text-lg ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            {PROBLEMS.desc}
          </motion.p>
        </div>

        {/* Problem Cards Grid */}
        <div className="mt-12 grid grid-cols-1 gap-6 text-left md:grid-cols-2 lg:mt-16">
          {/* Đối với Hiệp hội */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6 }}
            className={`group relative overflow-hidden rounded-3xl border p-7 transition-colors duration-300 sm:p-8 ${
              isDark
                ? 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                : 'border-slate-400 bg-gradient-to-br from-white/90 via-sky-50/90 to-blue-100/80 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105 ${
                  isDark
                    ? 'border-cyan-800 bg-cyan-950/60 text-cyan-300'
                    : 'border-cyan-300 bg-cyan-100 text-cyan-800'
                }`}
              >
                <Icon name="association" className="h-5 w-5" />
              </span>
              <h3
                className={`text-xl font-bold transition-colors ${
                  isDark
                    ? 'text-slate-100 group-hover:text-cyan-300'
                    : 'text-slate-900 group-hover:text-sky-700'
                }`}
              >
                Đối với Hiệp hội
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4 list-none p-0 m-0">
              {PROBLEMS.association.map((item) => (
                <li
                  key={item}
                  className={`group/item flex items-start gap-3.5 text-sm leading-relaxed ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500 transition-transform group-hover/item:scale-125"
                    aria-hidden="true"
                  />
                  <span
                    className={`transition-colors ${
                      isDark ? 'group-hover/item:text-slate-100' : 'group-hover/item:text-slate-950'
                    }`}
                  >
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Đối với Doanh nghiệp */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6 }}
            className={`group relative overflow-hidden rounded-3xl border p-7 transition-colors duration-300 sm:p-8 ${
              isDark
                ? 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                : 'border-slate-400 bg-gradient-to-br from-white/90 via-violet-50/80 to-blue-100/80 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105 ${
                  isDark
                    ? 'border-violet-800 bg-violet-950/60 text-violet-300'
                    : 'border-violet-300 bg-violet-100 text-violet-800'
                }`}
              >
                <Icon name="business" className="h-5 w-5" />
              </span>
              <h3
                className={`text-xl font-bold transition-colors ${
                  isDark
                    ? 'text-slate-100 group-hover:text-violet-300'
                    : 'text-slate-900 group-hover:text-violet-700'
                }`}
              >
                Đối với Doanh nghiệp
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4 list-none p-0 m-0">
              {PROBLEMS.business.map((item) => (
                <li
                  key={item}
                  className={`group/item flex items-start gap-3.5 text-sm leading-relaxed ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500 transition-transform group-hover/item:scale-125"
                    aria-hidden="true"
                  />
                  <span
                    className={`transition-colors ${
                      isDark ? 'group-hover/item:text-slate-100' : 'group-hover/item:text-slate-950'
                    }`}
                  >
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Conclusion Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-10 text-center sm:mt-12"
        >
          <p
            className={`inline-flex items-center gap-2.5 rounded-full border px-6 py-3 text-sm font-semibold ${
              isDark
                ? 'border-cyan-700 bg-cyan-950/40 text-cyan-300'
                : 'border-cyan-300 bg-white/70 text-cyan-800'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-cyan-500" />
            {PROBLEMS.conclusion}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
