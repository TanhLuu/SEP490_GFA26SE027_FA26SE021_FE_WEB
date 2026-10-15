import { motion } from 'framer-motion';
import { B2B_STEPS, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 7: XÚC TIẾN THƯƠNG MẠI B2B
 * "Từ nhu cầu kinh doanh đến những kết nối có giá trị"
 * Synchronized with mockup-matchmaker-magic:
 * - Square corners (rounded-none)
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Clean enterprise styling with uppercase tracking-wider badges
 */
export function B2bTradeSection() {
  const headingId = `${LANDING_SECTIONS.b2b}-title`;

  return (
    <section
      id={LANDING_SECTIONS.b2b}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-sans"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
            <span className="h-1.5 w-1.5 rounded-none bg-current" aria-hidden="true" />
            Xúc tiến thương mại B2B
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Từ nhu cầu kinh doanh đến{' '}
            <span className="bg-gradient-to-r from-[#1A56D8] via-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent">
              những kết nối có giá trị
            </span>
          </h2>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            BizConnect không chỉ giúp doanh nghiệp tìm thấy nhau, mà còn hỗ trợ từng bước trong quá
            trình xây dựng quan hệ hợp tác thương mại thực chất và bền vững.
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
              className="group relative overflow-hidden rounded-none border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-7 backdrop-blur-xl shadow-md shadow-slate-900/5 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-all duration-300 hover:border-[#1A56D8]/50"
            >
              <div
                className="pointer-events-none absolute -top-12 -right-12 h-24 w-24 rounded-none bg-[#1A56D8]/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500"
                aria-hidden="true"
              />

              <span className="inline-flex items-center justify-center rounded-none border border-[#1A56D8]/40 bg-[#1A56D8]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
                {step.step}
              </span>

              <h3 className="mt-4 text-xl font-bold uppercase tracking-wider text-slate-900 dark:text-white group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors">
                {step.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                {step.desc}
              </p>

              {/* Step connector line for the last item */}
              {idx < 3 && (
                <div className="absolute -right-3 top-1/2 -translate-y-1/2 hidden lg:flex items-center z-10">
                  <svg
                    className="h-5 w-5 text-slate-300 dark:text-white/20 group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </div>
              )}

              <div className="mt-5 h-0.5 w-0 bg-[#1A56D8] group-hover:w-full transition-all duration-500 rounded-none" />
            </motion.div>
          ))}
        </div>

        {/* Highlight Quote Banner with rounded-none */}
        <div className="mx-auto mt-16 max-w-3xl overflow-hidden rounded-none border border-[#1A56D8]/30 bg-white/80 dark:bg-[#0D1322]/80 p-8 text-center backdrop-blur-xl shadow-lg">
          <p className="text-base sm:text-lg font-medium italic text-slate-800 dark:text-slate-200 leading-relaxed">
            "Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến trong hành trình phát triển
            doanh nghiệp."
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[#1A56D8] dark:text-[#60A5FA] font-semibold uppercase tracking-wider">
            <span className="h-1.5 w-1.5 rounded-none bg-current" />
            <span>B2B TRADE PROMOTION ENGINE</span>
            <span className="h-1.5 w-1.5 rounded-none bg-current" />
          </div>
        </div>
      </div>
    </section>
  );
}
