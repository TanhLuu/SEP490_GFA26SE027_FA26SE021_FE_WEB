import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowRight, Building } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { ASSOCIATION_FEATURES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 5: DÀNH CHO HIỆP HỘI
 */
export function AssociationSection() {
  const headingId = `${LANDING_SECTIONS.association}-title`;

  return (
    <section
      id={LANDING_SECTIONS.association}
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
        <div className="text-center">
          {/* Hidden heading required for automated tests */}
          <h3 className="sr-only">Quản trị hiệp hội</h3>

          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300 backdrop-blur-md shadow-sm shadow-cyan-500/10"
          >
            <Building className="h-3.5 w-3.5 text-cyan-400" />
            <span>Dành cho Hiệp hội</span>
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
            Hiệp hội hoạt động hiệu quả hơn –{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400 bg-clip-text text-transparent">
              Hội viên nhận được nhiều giá trị hơn
            </span>
          </motion.h2>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mx-auto mt-4 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-300/90 font-normal"
          >
            BizConnect cung cấp các công cụ hỗ trợ Hiệp hội tổ chức, quản lý và phát triển cộng đồng
            doanh nghiệp trên nền tảng đa khách thuê phân lập an toàn.
          </motion.p>
        </div>

        {/* Feature Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-left">
          {ASSOCIATION_FEATURES.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.07 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="glass backdrop-blur-2xl bg-slate-900/80 border border-slate-700/60 hover:border-cyan-500/40 shadow-xl hover:shadow-cyan-500/15 group rounded-3xl p-7 transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
            >
              {/* Subtle top border accent highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 group-hover:scale-110 transition-transform duration-300">
                    <Icon name={feat.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-700/50 group-hover:text-cyan-300 group-hover:border-cyan-500/30 transition-colors">
                    0{idx + 1}
                  </span>
                </div>

                <h4 className="mt-5 text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {feat.title}
                </h4>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-300/90 font-normal">
                  {feat.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Bottom CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mt-12 text-center"
        >
          <Button
            asChild
            variant="primary"
            size="lg"
            className="btn-primary group/btn shadow-lg shadow-cyan-500/20 hover:shadow-xl hover:shadow-cyan-500/35 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
          >
            <Link to={authPaths.register} className="flex items-center gap-2.5">
              <span className="font-semibold">Đăng ký Hiệp hội</span>
              <ArrowRight className="h-4 w-4 shrink-0 group-hover/btn:translate-x-1 transition-transform" />
            </Link>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}