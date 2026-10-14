import { motion } from 'framer-motion';
import { B2B_STEPS, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 7: XÚC TIẾN THƯƠNG MẠI B2B
 * "Từ nhu cầu kinh doanh đến những kết nối có giá trị"
 * Serif typography with rounded-full pill step numbers.
 */
export function B2bTradeSection() {
  const headingId = `${LANDING_SECTIONS.b2b}-title`;

  return (
    <section
      id={LANDING_SECTIONS.b2b}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-[#45E6FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            Xúc tiến thương mại B2B
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Từ nhu cầu kinh doanh đến{' '}
            <span className="bg-gradient-to-r from-[#45E6FF] to-[#537CFF] bg-clip-text text-transparent">
              những kết nối có giá trị
            </span>
          </h2>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            BizConnect không chỉ giúp doanh nghiệp tìm thấy nhau, mà còn hỗ trợ từng bước trong quá trình xây dựng quan hệ hợp tác thương mại thực chất và bền vững.
          </p>
        </div>

        {/* 4 Steps */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {B2B_STEPS.map((step, idx) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.09 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-7 backdrop-blur-xl shadow-md shadow-slate-900/5 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-all duration-300 hover:border-cyan-500/50 dark:hover:border-[#45E6FF]/50"
            >
              <div className="pointer-events-none absolute -top-12 -right-12 h-24 w-24 rounded-full bg-cyan-400/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500" aria-hidden="true" />

              <span className="inline-flex items-center justify-center rounded-full border border-cyan-500/40 bg-gradient-to-br from-cyan-500/15 to-blue-500/15 px-3.5 py-1 text-xs font-bold text-cyan-600 dark:text-[#45E6FF]">
                {step.step}
              </span>

              <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white group-hover:text-cyan-700 dark:group-hover:text-[#45E6FF] transition-colors">
                {step.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                {step.desc}
              </p>

              {/* Step connector line for the last item */}
              {idx < 3 && (
                <div className="absolute -right-3 top-1/2 -translate-y-1/2 hidden lg:flex items-center z-10">
                  <svg className="h-5 w-5 text-slate-300 dark:text-white/20 group-hover:text-cyan-500 dark:group-hover:text-[#45E6FF] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              )}

              <div className="mt-5 h-0.5 w-0 bg-gradient-to-r from-[#45E6FF] to-[#537CFF] group-hover:w-full transition-all duration-500 rounded-full" />
            </motion.div>
          ))}
        </div>

        {/* Highlight Quote Banner with rounded-3xl */}
        <div className="mx-auto mt-16 max-w-3xl overflow-hidden rounded-3xl border border-cyan-500/30 bg-gradient-to-r from-cyan-900/20 via-blue-900/30 to-violet-900/20 p-8 text-center backdrop-blur-2xl shadow-xl">
          <p className="text-base sm:text-lg font-medium italic text-slate-200 leading-relaxed">
            "Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến trong hành trình phát triển doanh nghiệp."
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-cyan-600 dark:text-[#45E6FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            <span>B2B TRADE PROMOTION ENGINE</span>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          </div>
        </div>
      </div>
    </section>
  );
}
