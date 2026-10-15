import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { B2B_STEPS, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 7: XÚC TIẾN THƯƠNG MẠI B2B
 */
export function B2bTradeSection() {
  const headingId = `${LANDING_SECTIONS.b2b}-title`;

  return (
    <section
      id={LANDING_SECTIONS.b2b}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 py-28 text-center overflow-hidden"
    >
      {/* Background Grid & Ambient Glow */}
      <div className="grid-bg absolute inset-0 opacity-40 pointer-events-none" aria-hidden="true" />
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[850px] rounded-full bg-cyan-500/10 blur-[140px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-6xl px-6">
        {/* Header Content */}
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300 backdrop-blur-md shadow-sm shadow-cyan-500/10"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" aria-hidden="true" />
            Xúc tiến thương mại B2B
          </motion.div>

          {/* Title */}
          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight"
          >
            Từ nhu cầu kinh doanh đến{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400 bg-clip-text text-transparent">
              những kết nối có giá trị
            </span>
          </motion.h2>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-4 text-base sm:text-lg leading-relaxed text-slate-300/90 font-normal"
          >
            BizConnect không chỉ giúp doanh nghiệp tìm thấy nhau, mà còn hỗ trợ từng bước trong quá
            trình xây dựng quan hệ hợp tác thương mại thực chất và bền vững.
          </motion.p>
        </div>

        {/* 4 Steps Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
          {B2B_STEPS.map((step, idx) => (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.09 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="glass backdrop-blur-2xl bg-slate-900/80 border border-slate-700/60 hover:border-cyan-500/40 shadow-xl hover:shadow-cyan-500/15 group rounded-3xl p-7 transition-all duration-300 relative overflow-hidden flex flex-col justify-between"
            >
              {/* Subtle top border accent highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div>
                <span className="inline-flex items-center justify-center rounded-full bg-cyan-500/15 border border-cyan-500/30 px-3.5 py-1 text-xs font-mono font-bold text-cyan-300 group-hover:bg-cyan-500/25 transition-colors">
                  {step.step}
                </span>

                <h3 className="mt-5 text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-slate-300/90 font-normal">
                  {step.desc}
                </p>
              </div>

              {/* Connecting Chevron Arrow for Desktop */}
              {idx < 3 && (
                <div className="absolute -right-3.5 top-1/2 -translate-y-1/2 hidden lg:flex items-center z-20">
                  <div className="p-1 rounded-full bg-slate-900 border border-slate-700/80 group-hover:border-cyan-500/50 group-hover:bg-slate-800 transition-all">
                    <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Highlight Quote Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mx-auto mt-16 max-w-3xl overflow-hidden rounded-3xl glass backdrop-blur-xl bg-slate-900/80 border border-slate-700/60 hover:border-cyan-500/30 shadow-xl shadow-cyan-500/5 p-8 text-center relative group transition-all duration-300"
        >
          <p className="text-base sm:text-xl font-medium italic text-slate-200 leading-relaxed">
            "Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến trong hành trình phát triển
            doanh nghiệp."
          </p>
          <div className="mt-4 flex items-center justify-center gap-2.5 text-xs text-cyan-400 font-bold uppercase tracking-widest">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
            <span>B2B TRADE PROMOTION ENGINE</span>
            <Sparkles className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}