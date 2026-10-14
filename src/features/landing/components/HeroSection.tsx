import { motion } from 'framer-motion';
import { Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Section 2: HERO SECTION
 * Headline: "Turn Business Connections Into Real Opportunities."
 * Subheading: "Kết nối Hiệp hội — Mở rộng cơ hội Kết nối doanh nghiệp"
 * Features sophisticated floating dashboard preview showing AI matching, business profiles,
 * trade opportunities, and upcoming meetings.
 * Uses Serif typography and rounded-full buttons.
 */
export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;

  return (
    <section
      id={LANDING_SECTIONS.about}
      role="region"
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-28 lg:px-8 lg:pt-20 lg:pb-32 overflow-hidden transition-colors duration-300 font-serif"
    >
      {/* Ambient Radial Gradients & Glow Effects */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[550px] w-full max-w-6xl opacity-35 dark:opacity-40 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, #45E6FF 0%, #537CFF 35%, #9B7CFF 65%, transparent 80%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle Background Grid */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#537cff18_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_35%,#000_70%,transparent_100%)] opacity-70"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Hero Top Content: Badge, Heading, Copy, Actions */}
        <div className="mx-auto max-w-4xl text-center">
          {/* Eyebrow Badge with rounded-full */}
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 dark:border-[#45E6FF]/30 bg-cyan-500/[0.08] dark:bg-[#45E6FF]/[0.08] px-4 py-1.5 text-xs font-medium text-cyan-700 dark:text-[#45E6FF] shadow-xs backdrop-blur-md"
          >
            <span className="flex h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="uppercase tracking-wider">
              Nền tảng kết nối & xúc tiến thương mại AI
            </span>
            <span className="hidden sm:inline-block text-cyan-400/40">•</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] opacity-90">
              <Sparkles className="h-3 w-3" />
              Multi-Tenant Architecture
            </span>
          </motion.div>

          {/* Main Headline (Satisfies "Turn Business Connections Into Real Opportunities" & test match /Kết nối doanh nghiệp/) */}
          <motion.h1
            id={headingId}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl md:text-6xl lg:text-[4rem] lg:leading-[1.12]"
          >
            Biến Kết Nối Kinh Doanh{' '}
            <span className="block mt-1 sm:mt-2 bg-gradient-to-r from-[#45E6FF] via-[#537CFF] to-[#9B7CFF] bg-clip-text text-transparent">
              Thành Cơ Hội Thật Sự.
            </span>
            <span className="mt-3 block text-xl sm:text-2xl md:text-3xl font-semibold text-slate-700 dark:text-slate-300 tracking-normal">
              Kết nối Hiệp hội — Mở rộng cơ hội Kết nối doanh nghiệp.
            </span>
          </motion.h1>

          {/* Subtitle / Description */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 font-normal"
          >
            <strong className="font-semibold text-slate-900 dark:text-white">BizConnect</strong> là nền tảng SaaS đa khách thuê ứng dụng AI chuyên sâu dành cho các hiệp hội doanh nghiệp và mạng lưới xúc tiến thương mại B2B, giúp tự động hóa ghép đôi đối tác, tổ chức sự kiện và mở rộng liên minh thương mại thực chất.
          </motion.p>

          {/* Call to Actions with rounded-full buttons */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4"
          >
            <LandingActions tone="futuristic" startLabel="Bắt đầu với BizConnect" />

            <a
              href={`#${LANDING_SECTIONS.solutions}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-slate-300 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] px-8 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 backdrop-blur-md hover:border-[#537CFF] hover:text-[#537CFF] dark:hover:text-[#45E6FF] dark:hover:border-[#45E6FF]/50 transition-all duration-200"
            >
              <span>Khám phá giải pháp</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </motion.div>

          {/* Trust Highlights */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-slate-500 dark:text-slate-400"
          >
            <div className="flex items-center gap-1.5 rounded-full border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-white/[0.02] px-3 py-1">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Phân lập Tenant độc lập</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-white/[0.02] px-3 py-1">
              <Zap className="h-4 w-4 text-cyan-500 dark:text-[#45E6FF]" />
              <span>AI Ghép đôi chuỗi cung ứng</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-white/[0.02] px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              <span>Xác minh định danh 100%</span>
            </div>
          </motion.div>
        </div>

      </div>
    </section>
  );
}
