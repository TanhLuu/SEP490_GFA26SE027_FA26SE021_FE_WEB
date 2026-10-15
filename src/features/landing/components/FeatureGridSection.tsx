import { motion } from 'framer-motion';
import {
  Building2,
  Users,
  QrCode,
  Sparkles,
  TrendingUp,
  Activity,
  ArrowRight,
  Shield,
  Layers,
} from 'lucide-react';
import { LANDING_SECTIONS, SIX_CORE_FEATURES } from '../model/landingContent';

const FEATURE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'association-management': Building2,
  'membership-benefits': Users,
  'events-qr-checkin': QrCode,
  'ai-partner-matching': Sparkles,
  'trade-opportunities': TrendingUp,
  'referrals-meetings-analytics': Activity,
};

/**
 * Section: 6 CORE ENTERPRISE FEATURES GRID
 * Synchronized with mockup-matchmaker-magic:
 * - Square corners (rounded-none)
 * - Brand Primary: #1A56D8, Hover: #1E40AF
 * - Clean enterprise styling with uppercase tracking-wider badges
 */
export function FeatureGridSection() {
  const headingId = `${LANDING_SECTIONS.features}-title`;

  return (
    <section
      id={LANDING_SECTIONS.features}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-sans"
    >
      {/* Background ambient lighting */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-full max-w-5xl opacity-15 dark:opacity-25 blur-[100px]"
        style={{
          background:
            'radial-gradient(circle at center, #1A56D8 0%, #3B82F6 40%, #7C3AED 70%, transparent 80%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-none border border-[#1A56D8]/30 bg-[#1A56D8]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#1A56D8] dark:text-[#60A5FA]">
            <Layers className="h-3.5 w-3.5" />
            <span>Trụ cột công nghệ B2B</span>
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Hệ thống tính năng toàn diện
          </h2>

          <p className="mt-3 text-lg sm:text-xl font-medium text-[#1A56D8] dark:text-[#60A5FA]">
            Sáu giải pháp cốt lõi vận hành trên kiến trúc Multi-Tenant hiện đại
          </p>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            Kết hợp sức mạnh phân lập đa khách thuê với trí tuệ nhân tạo chuyên sâu để tự động hóa
            hoạt động của Hiệp hội và tối đa hóa cơ hội giao thương B2B của Doanh nghiệp.
          </p>
        </div>

        {/* 6 Core Feature Cards Grid */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {SIX_CORE_FEATURES.map((feature, idx) => {
            const IconComponent = FEATURE_ICONS[feature.id] || Shield;

            return (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="group relative overflow-hidden rounded-none border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-7 sm:p-8 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-[#1A56D8]/50"
              >
                {/* Luminous Glow Gradient on Card Hover */}
                <div
                  className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-none opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-500"
                  style={{
                    background: `radial-gradient(circle, ${feature.iconColor}20 0%, transparent 70%)`,
                  }}
                  aria-hidden="true"
                />

                {/* Top Row: Icon & Badge */}
                <div className="flex items-center justify-between">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-none shadow-sm transition-transform duration-300 group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${feature.iconColor}22, ${feature.iconColor}44)`,
                      border: `1px solid ${feature.iconColor}55`,
                      color: feature.iconColor,
                    }}
                  >
                    <IconComponent className="h-6 w-6" />
                  </div>

                  <span className="rounded-none border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {feature.badge}
                  </span>
                </div>

                {/* Card Title & En Title */}
                <div className="mt-6">
                  <h3 className="text-xl font-bold uppercase tracking-wider text-slate-900 dark:text-white group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors">
                    {feature.title}
                  </h3>
                  <span className="block mt-0.5 text-xs uppercase tracking-wider text-slate-400 dark:text-slate-400">
                    {feature.titleEn}
                  </span>
                </div>

                {/* Description */}
                <p className="mt-3.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                  {feature.desc}
                </p>

                {/* Bottom Tags with rounded-none */}
                <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 dark:border-white/5 pt-4">
                  {feature.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-none bg-slate-100 dark:bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-white/5"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Action Link with rounded-none */}
                <div className="mt-5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-none bg-slate-100/80 dark:bg-white/[0.04] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 group-hover:text-[#1A56D8] dark:group-hover:text-[#60A5FA] transition-colors">
                    <span>Khám phá tính năng</span>
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
