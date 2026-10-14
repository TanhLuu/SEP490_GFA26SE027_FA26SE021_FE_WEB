import { motion } from 'framer-motion';
import { Icon } from '@/shared/ui';
import { CORE_VALUES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 4: GIỚI THIỆU GIẢI PHÁP
 * Title: "Năng lực của nền tảng" (Required for automated test)
 * Subtitle: "Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác"
 * Serif typography with rounded-full pill accents.
 */
export function SolutionsSection() {
  const headingId = `${LANDING_SECTIONS.solutions}-title`;

  return (
    <section
      id={LANDING_SECTIONS.solutions}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      <div className="mx-auto w-full max-w-7xl">
        {/* Section Heading */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-[#45E6FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            Giải pháp đột phá
          </span>

          {/* Required heading "Năng lực của nền tảng" for automated test */}
          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Năng lực của nền tảng
          </h2>

          <p className="mt-3 text-lg sm:text-xl font-medium text-cyan-700 dark:text-[#45E6FF]">
            Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác
          </p>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            BizConnect kết nối hoạt động quản lý Hiệp hội với nhu cầu phát triển kinh doanh của doanh nghiệp.
            Thay vì chỉ là một công cụ quản lý hội viên, BizConnect hướng đến xây dựng một môi trường nơi Hiệp hội
            chủ động thúc đẩy kết nối, còn doanh nghiệp có thể tìm kiếm cơ hội kinh doanh và phát triển quan hệ hợp tác.
          </p>
        </div>

        {/* 3 Core Value Cards */}
        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3 sm:gap-8">
          {CORE_VALUES.map((val, idx) => (
            <motion.div
              key={val.title}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-10 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-cyan-500/50 dark:hover:border-[#45E6FF]/50 cursor-default"
            >
              {/* Glow overlay on hover */}
              <div className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full bg-cyan-400/10 dark:bg-[#45E6FF]/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500" aria-hidden="true" />

              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 text-cyan-600 dark:text-[#45E6FF] shadow-md">
                <Icon name={val.icon} className="h-6 w-6" />
              </span>

              <h3 className="mt-6 text-2xl font-bold text-slate-900 dark:text-white group-hover:text-cyan-700 dark:group-hover:text-[#45E6FF] transition-colors">
                {val.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                {val.desc}
              </p>

              {/* Decorative bottom accent */}
              <div className="mt-6 h-1 w-16 rounded-full bg-gradient-to-r from-[#45E6FF] to-[#537CFF] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
