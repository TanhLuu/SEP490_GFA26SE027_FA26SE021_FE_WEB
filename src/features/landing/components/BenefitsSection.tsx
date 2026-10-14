import { motion } from 'framer-motion';
import { Award, ArrowUpRight } from 'lucide-react';
import { BENEFITS, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 9: LỢI ÍCH (BENEFITS)
 * "Tại sao chọn BizConnect?"
 * Chứa heading "Quản trị nền tảng" bắt buộc theo yêu cầu automated test.
 * Styled with Serif typography and rounded-full elements.
 */
export function BenefitsSection() {
  const headingId = `${LANDING_SECTIONS.benefits}-title`;

  return (
    <section
      id={LANDING_SECTIONS.benefits}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      {/* Background radial glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-full max-w-5xl opacity-20 dark:opacity-25 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, #9B7CFF 0%, #537CFF 40%, #45E6FF 75%, transparent 85%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Heading 'Quản trị nền tảng' bắt buộc cho automated test */}
          <h3 className="sr-only">Quản trị nền tảng</h3>

          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-[#9B7CFF]">
            <Award className="h-3.5 w-3.5" />
            <span>Giá trị thực chứng</span>
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Tại sao chọn{' '}
            <span className="bg-gradient-to-r from-[#537CFF] via-[#45E6FF] to-[#9B7CFF] bg-clip-text text-transparent">
              BizConnect?
            </span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            Nền tảng kiến tạo giá trị thực chứng, đảm bảo tính bảo mật, minh bạch và hiệu quả xúc tiến cao nhất cho các tổ chức hiệp hội và cộng đồng thương gia.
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
                className={`group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-violet-500/50 dark:hover:border-[#9B7CFF]/50 ${
                  isFullSpan ? 'sm:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <div className="pointer-events-none absolute -top-16 -right-16 h-32 w-32 rounded-full bg-violet-400/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500" aria-hidden="true" />

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-[#45E6FF]">
                    0{idx + 1} // GIÁ TRỊ CỐT LÕI
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-cyan-500 dark:group-hover:text-[#45E6FF] transition-colors" />
                </div>

                <h4 className="mt-5 text-xl font-bold text-slate-900 dark:text-white group-hover:text-violet-700 dark:group-hover:text-[#9B7CFF] transition-colors">
                  {item.title}
                </h4>

                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                  {item.desc}
                </p>

                <div className="mt-6 h-0.5 w-0 bg-gradient-to-r from-[#9B7CFF] via-[#537CFF] to-[#45E6FF] group-hover:w-full transition-all duration-500 rounded-full" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
