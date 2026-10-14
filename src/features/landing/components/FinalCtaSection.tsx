import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { Building2, Briefcase, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 10: CALL TO ACTION – Kêu gọi hành động
 * Headline: "Your Next Business Opportunity Starts Here."
 * Subheading: "Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển"
 * Dual-card composition with Serif typography, rounded-full pill buttons, and session-aware CTAs.
 */
export function FinalCtaSection() {
  const { status } = useAuth();
  const headingId = `${LANDING_SECTIONS.cta}-title`;

  return (
    <section
      id={LANDING_SECTIONS.cta}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-24 sm:px-6 sm:py-32 lg:px-8 overflow-hidden transition-colors duration-300 font-serif"
    >
      {/* Background ambient lighting */}
      <div
        className="pointer-events-none absolute -bottom-20 left-1/2 -translate-x-1/2 h-[500px] w-full max-w-5xl opacity-25 dark:opacity-30 blur-[130px]"
        style={{
          background:
            'radial-gradient(circle at center, #45E6FF 0%, #537CFF 40%, #9B7CFF 75%, transparent 85%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-[#45E6FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Gia nhập Hệ sinh thái</span>
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Cơ hội kinh doanh tiếp theo{' '}
            <span className="block mt-1 bg-gradient-to-r from-[#45E6FF] via-[#537CFF] to-[#9B7CFF] bg-clip-text text-transparent">
              Bắt đầu tại đây.
            </span>
          </h2>

          <p className="mt-4 text-base sm:text-lg font-medium text-slate-700 dark:text-slate-300">
            Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển
          </p>

          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400 font-normal">
            Nền tảng giúp Hiệp hội quản lý hiệu quả và đồng hành cùng doanh nghiệp trên hành trình mở rộng hợp tác kinh doanh đa ngành.
          </p>
        </div>

        {/* Dual Cards: Association & Business */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {/* Cột 1: Dành cho Hiệp hội */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            whileHover={{ y: -5, transition: { duration: 0.2 } }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-12 backdrop-blur-2xl shadow-xl shadow-slate-900/5 dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)] hover:border-blue-500/50 dark:hover:border-[#537CFF]/50 transition-all duration-300"
          >
            <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-blue-500/10 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-500" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/40 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 text-blue-600 dark:text-[#537CFF]">
                  <Building2 className="h-6 w-6" />
                </span>
                <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-[#537CFF]">
                  DÀNH CHO TỔ CHỨC
                </span>
              </div>

              <h3 className="mt-6 text-2xl font-bold text-slate-900 dark:text-white">
                Bạn đại diện cho một Hiệp hội?
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                Xây dựng cộng đồng hội viên gắn kết, tổ chức sự kiện chuyên nghiệp với QR check-in, và thúc đẩy các chương trình xúc tiến thương mại B2B thực chất.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200/80 dark:border-white/10">
              {status === 'authenticated' ? (
                <Link
                  to={APP_ENTRY_PATH}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#537CFF] to-[#45E6FF] px-8 py-3.5 text-sm font-semibold text-[#080B14] shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-[1.01] active:scale-[0.99] transition-all"
                >
                  <span>Vào ứng dụng Hiệp hội</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to={authPaths.register}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#537CFF] to-[#45E6FF] px-8 py-3.5 text-sm font-semibold text-[#080B14] shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-[1.01] active:scale-[0.99] transition-all"
                >
                  <span>Bắt đầu với Hiệp hội</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </motion.div>

          {/* Cột 2: Dành cho Doanh nghiệp */}
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            whileHover={{ y: -5, transition: { duration: 0.2 } }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-8 sm:p-12 backdrop-blur-2xl shadow-xl shadow-slate-900/5 dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)] hover:border-violet-500/50 dark:hover:border-[#9B7CFF]/50 transition-all duration-300"
          >
            <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-violet-500/10 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-500" aria-hidden="true" />

            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/20 to-blue-500/20 text-violet-600 dark:text-[#9B7CFF]">
                  <Briefcase className="h-6 w-6" />
                </span>
                <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3.5 py-1 text-[11px] font-semibold text-violet-600 dark:text-[#9B7CFF]">
                  DÀNH CHO DOANH NGHIỆP
                </span>
              </div>

              <h3 className="mt-6 text-2xl font-bold text-slate-900 dark:text-white">
                Bạn là Doanh nghiệp?
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                Tìm kiếm đối tác chuỗi cung ứng chính xác bằng AI, chia sẻ nhu cầu giao thương, và tham gia đàm phán 1-on-1 trong cộng đồng doanh nghiệp chính danh.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200/80 dark:border-white/10">
              {status === 'authenticated' ? (
                <Link
                  to={APP_ENTRY_PATH}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#9B7CFF] to-[#537CFF] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:scale-[1.01] active:scale-[0.99] transition-all"
                >
                  <span>Vào ứng dụng Doanh nghiệp</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to={authPaths.register}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#9B7CFF] to-[#537CFF] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:scale-[1.01] active:scale-[0.99] transition-all"
                >
                  <span>Bắt đầu với Doanh nghiệp</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
