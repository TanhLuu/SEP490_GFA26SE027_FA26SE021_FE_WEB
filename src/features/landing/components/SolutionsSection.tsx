import { motion } from 'framer-motion';
import { Icon } from '@/shared/ui';
import { CORE_VALUES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 4: GIỚI THIỆU GIẢI PHÁP
 * Title: "Năng lực của nền tảng" (Mandatory for automated tests)
 * Subtitle: "Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác"
 * Synchronized with mockup-matchmaker-magic:
 * - Square corners (rounded-none)
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Clean enterprise styling with uppercase tracking-wider badges
 */
export function SolutionsSection() {
  const headingId = `${LANDING_SECTIONS.solutions}-title`;

  return (
    <section
      id={LANDING_SECTIONS.solutions}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-sans"
    >
      <div className="mx-auto w-full max-w-7xl">
        {/* Section Heading */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
            <span className="h-1.5 w-1.5 rounded-none bg-current" aria-hidden="true" />
            Giải pháp đột phá
          </span>

          {/* Required heading "Năng lực của nền tảng" for automated test */}
          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Năng lực của nền tảng
          </h2>

          <p className="mt-3 text-lg sm:text-xl font-medium text-[#1A56D8] dark:text-[#60A5FA]">
            Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác
          </p>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            BizConnect kết nối hoạt động quản lý Hiệp hội với nhu cầu phát triển kinh doanh của
            doanh nghiệp. Thay vì chỉ là một công cụ quản lý hội viên, BizConnect hướng đến xây dựng
            một môi trường nơi Hiệp hội chủ động thúc đẩy kết nối, còn doanh nghiệp có thể tìm kiếm
            cơ hội kinh doanh và phát triển quan hệ hợp tác.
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
              className="group relative overflow-hidden rounded-none border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-10 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-[#1A56D8]/50 cursor-default"
            >
              {/* Glow overlay on hover */}
              <div
                className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-none bg-[#1A56D8]/10 opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500"
                aria-hidden="true"
              />

              <span className="flex h-12 w-12 items-center justify-center rounded-none border border-[#1A56D8]/40 bg-[#1A56D8]/10 text-[#1A56D8] dark:text-[#60A5FA] shadow-sm">
                <Icon name={val.icon} className="h-6 w-6" />
              </span>

              <h3 className="mt-6 text-xl font-bold uppercase tracking-wider text-slate-900 dark:text-white group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors">
                {val.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                {val.desc}
              </p>

              {/* Decorative bottom accent */}
              <div className="mt-6 h-1 w-16 rounded-none bg-[#1A56D8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
