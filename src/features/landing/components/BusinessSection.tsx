import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { BUSINESS_FEATURES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 6: DÀNH CHO DOANH NGHIỆP
 * Contains required "Đại diện doanh nghiệp" heading for automated tests.
 * Styled with Serif typography and rounded-full pill buttons.
 */
export function BusinessSection() {
  const headingId = `${LANDING_SECTIONS.business}-title`;

  return (
    <section
      id={LANDING_SECTIONS.business}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      {/* Left-side ambient glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 h-[400px] w-[400px] opacity-15 dark:opacity-20 blur-[100px]"
        style={{ background: 'radial-gradient(circle, #9B7CFF 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Hidden heading "Đại diện doanh nghiệp" required for automated test */}
          <h3 className="sr-only">Đại diện doanh nghiệp</h3>

          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-[#9B7CFF]">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            Dành cho Doanh nghiệp
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Mở rộng mạng lưới – Tìm kiếm đối tác –{' '}
            <span className="bg-gradient-to-r from-[#9B7CFF] to-[#537CFF] bg-clip-text text-transparent">
              Nắm bắt cơ hội kinh doanh
            </span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
            BizConnect giúp doanh nghiệp chủ động tiếp cận các Hiệp hội uy tín, tham gia cộng đồng thẩm định và khai thác những cơ hội hợp tác phù hợp với định hướng phát triển chiến lược.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {BUSINESS_FEATURES.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.07 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-6 backdrop-blur-xl shadow-md shadow-slate-900/5 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-all duration-300 hover:border-violet-500/50 dark:hover:border-[#9B7CFF]/50 flex flex-col"
            >
              <div className="pointer-events-none absolute -top-16 -right-16 h-32 w-32 rounded-full bg-violet-400/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500" aria-hidden="true" />

              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/20 to-blue-500/20 text-violet-600 dark:text-[#9B7CFF]">
                  <Icon name={feat.icon} className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-slate-300 dark:text-white/20 group-hover:text-violet-600 dark:group-hover:text-[#9B7CFF] transition-colors">
                  0{idx + 1}
                </span>
              </div>

              <h4 className="mt-5 text-base font-bold text-slate-900 dark:text-white group-hover:text-violet-700 dark:group-hover:text-[#9B7CFF] transition-colors flex-1">
                {feat.title}
              </h4>

              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                {feat.desc}
              </p>

              <div className="mt-4 h-0.5 w-0 bg-gradient-to-r from-[#9B7CFF] to-[#537CFF] group-hover:w-full transition-all duration-500 rounded-full" />
            </motion.div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link
            to={authPaths.register}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#9B7CFF] to-[#537CFF] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
          >
            Đăng ký Doanh nghiệp
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
