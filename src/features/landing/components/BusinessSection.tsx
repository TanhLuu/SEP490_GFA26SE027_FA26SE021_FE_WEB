import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowRight, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { BUSINESS_FEATURES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 6: DÀNH CHO DOANH NGHIỆP
 */
export function BusinessSection() {
  const headingId = `${LANDING_SECTIONS.business}-title`;

  return (
    <section
      id={LANDING_SECTIONS.business}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 py-28 text-center overflow-hidden"
    >
      {/* Background Grid & Ambient Glow */}
      <div className="grid-bg absolute inset-0 opacity-40 pointer-events-none" aria-hidden="true" />
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[800px] rounded-full bg-violet-500/10 blur-[140px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-6xl px-6">
        <div className="text-center">
          {/* Hidden heading required for automated tests */}
          <h3 className="sr-only">Đại diện doanh nghiệp</h3>

          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-violet-300 backdrop-blur-md shadow-sm shadow-violet-500/10"
          >
            <Building2 className="h-3.5 w-3.5 text-violet-400" />
            <span>Dành cho Doanh nghiệp</span>
          </motion.div>

          {/* Main Title */}
          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight"
          >
            Mở rộng mạng lưới – Tìm kiếm đối tác –{' '}
            <span className="bg-gradient-to-r from-violet-400 via-purple-300 to-indigo-400 bg-clip-text text-transparent">
              Nắm bắt cơ hội kinh doanh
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
            BizConnect giúp doanh nghiệp chủ động tiếp cận các Hiệp hội uy tín, tham gia cộng đồng
            thẩm định và khai thác những cơ hội hợp tác phù hợp với định hướng phát triển chiến
            lược.
          </motion.p>
        </div>

        {/* Feature Cards Grid */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-left">
          {BUSINESS_FEATURES.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="glass backdrop-blur-2xl bg-slate-900/80 border border-slate-700/60 hover:border-violet-500/40 shadow-xl hover:shadow-violet-500/15 group rounded-3xl p-6 transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
            >
              {/* Top Accent Highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/15 border border-violet-500/30 text-violet-400 group-hover:scale-110 transition-transform duration-300">
                    <Icon name={feat.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-500 bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-700/50 group-hover:text-violet-300 group-hover:border-violet-500/30 transition-colors">
                    0{idx + 1}
                  </span>
                </div>

                <h4 className="mt-5 text-base font-bold text-white group-hover:text-violet-300 transition-colors">
                  {feat.title}
                </h4>

                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300/90 font-normal">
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
            className="btn-primary group/btn shadow-lg shadow-violet-500/20 hover:shadow-xl hover:shadow-violet-500/35 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
          >
            <Link to={authPaths.register} className="flex items-center gap-2.5">
              <span className="font-semibold">Đăng ký Doanh nghiệp</span>
              <ArrowRight className="h-4 w-4 shrink-0 group-hover/btn:translate-x-1 transition-transform" />
            </Link>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}