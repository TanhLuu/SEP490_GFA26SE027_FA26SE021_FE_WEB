import { motion } from 'framer-motion';
import { Icon } from '@/shared/ui';
import { LANDING_SECTIONS, PROBLEMS } from '../model/landingContent';

/**
 * Section 3: VẤN ĐỀ – "Kết nối đúng đối tác vẫn là thách thức"
 */
export function ProblemSection() {
  const headingId = `${LANDING_SECTIONS.problem}-title`;

  return (
    <section
      id={LANDING_SECTIONS.problem}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 py-28 text-center overflow-hidden"
    >
      {/* Background Ambient Glows */}
      <div
        className="pointer-events-none absolute top-1/3 left-1/4 h-[350px] w-[350px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/10 blur-[130px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-1/4 right-1/4 h-[350px] w-[350px] rounded-full bg-cyan-500/10 blur-[130px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-6xl px-6">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-400 backdrop-blur-md shadow-sm shadow-amber-500/10"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" aria-hidden="true" />
            Thực trạng & Thách thức
          </motion.div>

          {/* Section Title */}
          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight"
          >
            {PROBLEMS.title}
          </motion.h2>

          {/* Section Description */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-4 text-base sm:text-lg leading-relaxed text-slate-300/90 font-normal"
          >
            {PROBLEMS.desc}
          </motion.p>
        </div>

        {/* Problem Cards Grid */}
        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-2 text-left">
          {/* Đối với Hiệp hội */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6 }}
            className="glass backdrop-blur-2xl bg-slate-900/80 border border-slate-700/60 hover:border-cyan-500/40 shadow-xl hover:shadow-cyan-500/10 group rounded-3xl p-8 transition-all duration-300 relative overflow-hidden"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 group-hover:scale-105 transition-transform duration-200">
                <Icon name="association" className="h-5 w-5" />
              </span>
              <h3 className="text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                Đối với Hiệp hội
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4 list-none p-0 m-0">
              {PROBLEMS.association.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3.5 text-sm leading-relaxed text-slate-300 group/item"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400/80 group-hover/item:scale-125 transition-transform"
                    aria-hidden="true"
                  />
                  <span className="group-hover/item:text-slate-100 transition-colors">{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Đối với Doanh nghiệp */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6 }}
            className="glass backdrop-blur-2xl bg-slate-900/80 border border-slate-700/60 hover:border-violet-500/40 shadow-xl hover:shadow-violet-500/10 group rounded-3xl p-8 transition-all duration-300 relative overflow-hidden"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 border border-violet-500/30 text-violet-400 group-hover:scale-105 transition-transform duration-200">
                <Icon name="business" className="h-5 w-5" />
              </span>
              <h3 className="text-xl font-bold text-white group-hover:text-violet-300 transition-colors">
                Đối với Doanh nghiệp
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4 list-none p-0 m-0">
              {PROBLEMS.business.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3.5 text-sm leading-relaxed text-slate-300 group/item"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400 shadow-sm shadow-violet-400/80 group-hover/item:scale-125 transition-transform"
                    aria-hidden="true"
                  />
                  <span className="group-hover/item:text-slate-100 transition-colors">{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Conclusion Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-12 text-center"
        >
          <p className="inline-flex items-center gap-2.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-6 py-3 text-sm font-semibold text-cyan-300 backdrop-blur-xl shadow-lg shadow-cyan-500/10 hover:border-cyan-400 hover:shadow-cyan-500/20 transition-all duration-300 cursor-default">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            {PROBLEMS.conclusion}
          </p>
        </motion.div>
      </div>
    </section>
  );
}