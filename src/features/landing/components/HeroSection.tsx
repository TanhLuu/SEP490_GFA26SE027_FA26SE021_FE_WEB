import { motion, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  Building2,
  Globe2,
  TrendingUp,
  CalendarClock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

function Network() {
  const nodes: [number, number][] = [
    [40, 60],
    [140, 30],
    [230, 80],
    [90, 140],
    [200, 160],
    [300, 40],
    [320, 140],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [3, 4],
    [2, 4],
    [2, 5],
    [4, 6],
    [5, 6],
    [1, 3],
  ];
  return (
    <svg viewBox="0 0 360 190" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="hero-edge" x1="0" x2="1">
          <stop offset="0" stopColor="#1A56D8" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      {edges.map(([a, b], i) => {
        const p = nodes[a];
        const q = nodes[b];
        if (!p || !q) return null;
        return (
          <line
            key={i}
            x1={p[0]}
            y1={p[1]}
            x2={q[0]}
            y2={q[1]}
            stroke="url(#hero-edge)"
            strokeWidth="1.5"
            strokeOpacity="0.6"
          />
        );
      })}
      {nodes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" fill="#1A56D8" opacity="0.18" className="animate-pulse" />
          <circle cx={x} cy={y} r="4" fill={i % 2 ? '#7C3AED' : '#1A56D8'} />
        </g>
      ))}
    </svg>
  );
}

/**
 * Section 2: HERO SECTION
 * Headline: "Biến Kết Nối Kinh Doanh Thành Cơ Hội Thật Sự."
 * Subheading: "Kết nối Hiệp hội — Mở rộng cơ hội Kết nối doanh nghiệp"
 * Synchronized with mockup-matchmaker-magic:
 * - Sharp borders and square corners (rounded-none)
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Button component with asChild for link navigation
 * - Preserves region role, heading ID, and test strings
 */
export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;
  const reduce = useReducedMotion();

  return (
    <section
      id={LANDING_SECTIONS.about}
      role="region"
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-28 lg:px-8 lg:pt-20 lg:pb-32 overflow-hidden transition-colors duration-300 font-sans"
    >
      {/* Ambient Radial Gradients & Glow Effects */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[550px] w-full max-w-6xl opacity-25 dark:opacity-35 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, #1A56D8 0%, #3B82F6 40%, #7C3AED 70%, transparent 85%)',
        }}
        aria-hidden="true"
      />

      {/* Subtle Background Grid */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#1a56d818_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_35%,#000_70%,transparent_100%)] opacity-70"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Hero Top Content: Badge, Heading, Copy, Actions */}
        <div className="mx-auto max-w-4xl text-center">
          {/* Eyebrow Badge with rounded-none */}
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/[0.08] dark:bg-[#1A56D8]/[0.15] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA] shadow-xs backdrop-blur-md"
          >
            <span className="flex h-2 w-2 rounded-none bg-[#1A56D8] animate-pulse" />
            <span>Nền tảng kết nối & xúc tiến thương mại AI</span>
            <span className="hidden sm:inline-block text-[#1A56D8]/40">•</span>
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
            <span className="block mt-1 sm:mt-2 bg-gradient-to-r from-[#1A56D8] via-[#2563EB] to-[#7C3AED] bg-clip-text text-transparent">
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
            <strong className="font-semibold text-slate-900 dark:text-white">BizConnect</strong> là
            nền tảng SaaS đa khách thuê ứng dụng AI chuyên sâu dành cho các hiệp hội doanh nghiệp và
            mạng lưới xúc tiến thương mại B2B, giúp tự động hóa ghép đôi đối tác, tổ chức sự kiện và
            mở rộng liên minh thương mại thực chất.
          </motion.p>

          {/* Call to Actions with Button components */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4"
          >
            <LandingActions tone="futuristic" startLabel="Bắt đầu với BizConnect" />

            <Button asChild variant="outline" size="lg">
              <a href={`#${LANDING_SECTIONS.solutions}`}>
                <span>Khám phá giải pháp</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
          </motion.div>

          {/* Trust Highlights */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider"
          >
            <div className="flex items-center gap-1.5 rounded-none border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] px-3.5 py-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Phân lập Tenant độc lập</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-none border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] px-3.5 py-1.5">
              <Zap className="h-4 w-4 text-[#1A56D8] dark:text-[#60A5FA]" />
              <span>AI Ghép đôi chuỗi cung ứng</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-none border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] px-3.5 py-1.5">
              <span className="h-2 w-2 rounded-none bg-violet-500" />
              <span>Xác minh định danh 100%</span>
            </div>
          </motion.div>
        </div>

        {/* Floating Mockup Preview: Opportunity Space Dashboard */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.45 }}
          className="relative mx-auto mt-16 max-w-5xl"
        >
          <div className="rounded-none border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-5 sm:p-7 backdrop-blur-xl shadow-xl shadow-slate-900/5 dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)] text-left">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-none bg-slate-400/50" />
                <span className="h-2.5 w-2.5 rounded-none bg-slate-400/50" />
                <span className="h-2.5 w-2.5 rounded-none bg-slate-400/50" />
                <span className="ml-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Không gian cơ hội & Ghép nối B2B
                </span>
              </div>
              <span className="rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
                Hệ thống trực tiếp
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <div className="rounded-none border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#080B14]/70 p-4 md:col-span-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Bản đồ kết nối đối tác AI
                  </p>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Thuật toán Graph Match
                  </span>
                </div>
                <div className="h-44">
                  <Network />
                </div>
              </div>

              <div className="space-y-3">
                {[
                  {
                    i: Building2,
                    t: 'Hồ sơ doanh nghiệp',
                    s: 'Đã xác minh · Ngành Sản xuất',
                  },
                  {
                    i: Globe2,
                    t: 'Cơ hội giao thương',
                    s: 'Đang tìm đối tác xuất khẩu',
                  },
                  {
                    i: TrendingUp,
                    t: 'Đã gửi giới thiệu',
                    s: 'Đang chờ phản hồi hợp tác',
                  },
                ].map(({ i: IconComp, t, s }) => (
                  <div
                    key={t}
                    className="flex items-center gap-3 rounded-none border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#080B14]/70 p-3 hover:border-[#1A56D8]/50 transition-colors"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-none bg-[#1A56D8]/10 text-[#1A56D8] dark:text-[#60A5FA]">
                      <IconComp className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {t}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{s}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Floating Pill Badges */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reduce ? { duration: 0.5 } : { duration: 0.8, delay: 0.6 }}
            className="absolute -left-4 -bottom-6 hidden w-64 rounded-none border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0D1322]/95 p-3.5 text-left shadow-lg lg:block backdrop-blur-md"
          >
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
              <Sparkles className="h-3.5 w-3.5" /> Gợi ý ghép nối AI
            </p>
            <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              Bao bì công nghiệp ↔ Xuất khẩu nông sản
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Độ tương thích năng lực 94%
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reduce ? { duration: 0.5 } : { duration: 0.8, delay: 0.7 }}
            className="absolute -right-4 -top-6 hidden w-64 rounded-none border border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0D1322]/95 p-3.5 text-left shadow-lg lg:block backdrop-blur-md"
          >
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              <CalendarClock className="h-3.5 w-3.5" /> Lịch gặp gỡ sắp tới
            </p>
            <p className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              Họp xúc tiến song phương
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Thứ Năm · 10:00 · Trực tuyến
            </p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
