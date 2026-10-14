import { motion } from 'framer-motion';
import {
  Search,
  Sparkles,
  ShieldCheck,
  Network,
  Calendar,
  Trophy,
  ArrowRight,
  GitBranch,
} from 'lucide-react';
import { HOW_IT_WORKS_STEPS, LANDING_SECTIONS } from '../model/landingContent';

const STEP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  search: Search,
  sparkles: Sparkles,
  shield: ShieldCheck,
  network: Network,
  calendar: Calendar,
  trophy: Trophy,
};

/**
 * Section: CÁCH THỨC HOẠT ĐỘNG (HOW IT WORKS)
 * Flow: Discover a Need → AI Matching → Referral → Connection → Meeting → Outcome.
 * Serif typography with rounded-full timeline pills and glowing nodes.
 */
export function HowItWorksSection() {
  const headingId = `${LANDING_SECTIONS.howItWorks}-title`;

  return (
    <section
      id={LANDING_SECTIONS.howItWorks}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-slate-200/80 dark:border-white/10 px-4 py-20 sm:px-6 sm:py-28 lg:px-8 transition-colors duration-300 font-serif"
    >
      {/* Background Radial Glow */}
      <div
        className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 h-[500px] w-full max-w-6xl opacity-20 dark:opacity-25 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, #45E6FF 0%, #537CFF 50%, #9B7CFF 80%, transparent 85%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl">
        {/* Section Heading */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-[#9B7CFF]">
            <GitBranch className="h-3.5 w-3.5" />
            <span>Quy trình Xúc tiến chuẩn hoá</span>
          </div>

          <h2
            id={headingId}
            className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl"
          >
            Cách thức hoạt động
          </h2>

          <p className="mt-3 text-lg sm:text-xl font-medium text-cyan-700 dark:text-[#45E6FF]">
            Discover a Need → AI Matching → Referral → Connection → Meeting → Outcome
          </p>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
            Quy trình khép kín từ lúc phát sinh bài toán cung ứng cho đến khi ký kết thỏa thuận thương mại, được bảo chứng và dẫn dắt bởi trí tuệ nhân tạo và hệ sinh thái Hiệp hội.
          </p>
        </div>

        {/* 6 Steps Interactive Progressive Grid */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {HOW_IT_WORKS_STEPS.map((step, idx) => {
            const IconComp = STEP_ICONS[step.icon] || Sparkles;

            return (
              <motion.div
                key={step.stepNumber}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                whileHover={{ y: -5, transition: { duration: 0.2 } }}
                className="group relative overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0D1322]/80 p-7 sm:p-8 backdrop-blur-xl shadow-lg shadow-slate-900/5 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-cyan-500/50 dark:hover:border-[#45E6FF]/50"
              >
                {/* Luminous Step Number Glow */}
                <div className="flex items-center justify-between">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110"
                    style={{
                      background: `linear-gradient(135deg, ${step.glowColor}25, ${step.glowColor}45)`,
                      border: `1px solid ${step.glowColor}60`,
                      color: step.glowColor,
                    }}
                  >
                    <IconComp className="h-6 w-6" />
                  </div>

                  <span className="text-2xl font-black text-slate-300 dark:text-white/20 group-hover:text-cyan-600 dark:group-hover:text-[#45E6FF] transition-colors">
                    {step.stepNumber}
                  </span>
                </div>

                {/* Step Titles */}
                <div className="mt-6">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-600 dark:text-[#45E6FF]">
                    {step.enTitle}
                  </span>
                  <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                </div>

                {/* Description */}
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-normal">
                  {step.desc}
                </p>

                {/* Connection visual flow tag */}
                <div className="mt-6 flex items-center justify-between border-t border-slate-100 dark:border-white/5 pt-4 text-xs text-slate-400 dark:text-slate-400">
                  <span className="rounded-full bg-slate-100 dark:bg-white/[0.04] px-2.5 py-0.5 border border-slate-200/50 dark:border-white/5">
                    Giai đoạn {idx + 1}/6
                  </span>
                  {idx < 5 && (
                    <span className="flex items-center gap-1 text-cyan-600 dark:text-[#45E6FF] font-medium">
                      <span>Bước kế tiếp</span>
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                  {idx === 5 && (
                    <span className="text-emerald-500 font-semibold flex items-center gap-1">
                      <span>Thành công</span>
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Highlight Quote Banner with rounded-3xl */}
        <div className="mx-auto mt-16 max-w-4xl overflow-hidden rounded-3xl border border-blue-500/30 bg-gradient-to-r from-blue-900/30 via-slate-900/60 to-violet-900/30 p-8 sm:p-10 text-center backdrop-blur-2xl shadow-xl shadow-blue-500/5">
          <p className="text-base sm:text-xl font-medium italic text-slate-200">
            “Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến. BizConnect biến mạng lưới quan hệ thành giá trị kinh doanh đo lường được.”
          </p>
          <div className="mt-4 flex items-center justify-center gap-3 text-xs text-cyan-600 dark:text-[#45E6FF]">
            <span className="rounded-full bg-cyan-500/10 px-3 py-1 border border-cyan-500/20">TIÊU CHUẨN XÚC TIẾN THƯƠNG MẠI B2B</span>
            <span>•</span>
            <span className="rounded-full bg-blue-500/10 px-3 py-1 border border-blue-500/20">ALGORITHM-POWERED TRUST</span>
          </div>
        </div>
      </div>
    </section>
  );
}
