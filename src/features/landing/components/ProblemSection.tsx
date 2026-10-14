import { motion } from 'framer-motion';
import { Icon } from '@/shared/ui';
import { LANDING_SECTIONS, PROBLEMS } from '../model/landingContent';

/**
 * Section 3: VẤN ĐỀ – "Kết nối đúng đối tác vẫn là thách thức"
 * Dual problem card layout with Serif typography and rounded-full pill badges.
 */
export function ProblemSection() {
  const headingId = `${LANDING_SECTIONS.problem}-title`;

  return (
    <section
      id={LANDING_SECTIONS.problem}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            Thực trạng & Thách thức
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            {PROBLEMS.title}
          </h2>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {PROBLEMS.desc}
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
          {/* Đối với Hiệp hội */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.5 }}
            className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-10 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] hover:border-blue-500/50 dark:hover:border-[#537CFF]/50 transition-all duration-300"
          >
            <div className="pointer-events-none absolute top-0 right-0 h-40 w-40 translate-x-10 -translate-y-10 rounded-full bg-blue-400/10 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-700" aria-hidden="true" />

            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-500/40 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-600 dark:text-[#537CFF]">
                <Icon name="association" className="h-5 w-5" />
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Đối với Hiệp hội
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4">
              {PROBLEMS.association.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500 dark:bg-[#537CFF]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Đối với Doanh nghiệp */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.5 }}
            className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-10 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] hover:border-violet-500/50 dark:hover:border-[#9B7CFF]/50 transition-all duration-300"
          >
            <div className="pointer-events-none absolute top-0 right-0 h-40 w-40 translate-x-10 -translate-y-10 rounded-full bg-violet-400/10 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-700" aria-hidden="true" />

            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/20 to-blue-500/20 text-violet-600 dark:text-[#9B7CFF]">
                <Icon name="business" className="h-5 w-5" />
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                Đối với Doanh nghiệp
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4">
              {PROBLEMS.business.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500 dark:bg-[#9B7CFF]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Conclusion Bar with rounded-full */}
        <div className="mt-12 text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 px-6 py-3 text-sm font-semibold text-cyan-700 dark:text-[#45E6FF] backdrop-blur-md shadow-md">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            {PROBLEMS.conclusion}
          </p>
        </div>
      </div>
    </section>
  );
}
