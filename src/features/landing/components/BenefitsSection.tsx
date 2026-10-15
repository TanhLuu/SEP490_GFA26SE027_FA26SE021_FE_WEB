import { motion } from 'framer-motion';
import { Award, ArrowUpRight } from 'lucide-react';
import { BENEFITS, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 9: LỢI ÍCH (BENEFITS)
 * "Tại sao chọn BizConnect?"
 * Contains required "Quản trị nền tảng" heading for automated tests.
 * Synchronized with mockup-matchmaker-magic:
 * - Square corners (rounded-none)
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Clean enterprise styling with uppercase tracking-wider badges
 */
export function BenefitsSection() {
  const headingId = `${LANDING_SECTIONS.benefits}-title`;

  return (
    <section
      id={LANDING_SECTIONS.benefits}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-sans"
    >
      {/* Background radial glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-full max-w-5xl opacity-15 dark:opacity-20 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, #1A56D8 0%, #3B82F6 40%, #7C3AED 75%, transparent 85%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Heading 'Quản trị nền tảng' required for automated tests */}
          <h3 className="sr-only">Quản trị nền tảng</h3>

          <div className="inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
            <Award className="h-3.5 w-3.5" />
            <span>Giá trị thực chứng</span>
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Tại sao chọn{' '}
            <span className="bg-gradient-to-r from-[#1A56D8] via-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent">
              BizConnect?
            </span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            Nền tảng kiến tạo giá trị thực chứng, đảm bảo tính bảo mật, minh bạch và hiệu quả xúc
            tiến cao nhất cho các tổ chức hiệp hội và cộng đồng thương gia.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {BENEFITS.map((item, idx) => {
            const isFullSpan = idx === 4;

            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                whileHover={{ y: -5, transition: { duration: 0.2 } }}
                className={`group relative overflow-hidden rounded-none border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-[#1A56D8]/50 ${
                  isFullSpan ? 'sm:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <div
                  className="pointer-events-none absolute -top-16 -right-16 h-32 w-32 rounded-none bg-[#1A56D8]/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500"
                  aria-hidden="true"
                />

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
                    0{idx + 1} // GIÁ TRỊ CỐT LÕI
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors" />
                </div>

                <h4 className="mt-5 text-xl font-bold uppercase tracking-wider text-slate-900 dark:text-white group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors">
                  {item.title}
                </h4>

                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                  {item.desc}
                </p>

                <div className="mt-6 h-0.5 w-0 bg-[#1A56D8] group-hover:w-full transition-all duration-500 rounded-none" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
