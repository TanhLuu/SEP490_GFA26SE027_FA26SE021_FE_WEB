import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowRight, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { BUSINESS_FEATURES, LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

/**
 * Section 6: DÀNH CHO DOANH NGHIỆP
 */
export function BusinessSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.business}-title`;

  return (
    <section
      id={LANDING_SECTIONS.business}
      aria-labelledby={headingId}
      className={`relative z-10 scroll-mt-24 overflow-hidden py-20 text-center transition-colors duration-300 sm:py-24 ${
        isDark ? 'bg-slate-950' : 'bg-gradient-to-b from-slate-50 via-violet-50/40 to-white'
      }`}
    >
      {/* Background Grid & Ambient Glow */}
      <div className="grid-bg absolute inset-0 opacity-40 pointer-events-none" aria-hidden="true" />
      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[140px] ${
          isDark ? 'bg-violet-500/10' : 'bg-violet-200/40'
        }`}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-7xl px-6 sm:px-8 xl:px-12">
        <div className="text-center">
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              isDark ? 'border-violet-700 text-violet-300' : 'border-violet-300 text-violet-800'
            }`}
          >
            <Building2
              className={`h-3.5 w-3.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}
            />
            <span>Dành cho Doanh nghiệp</span>
          </motion.div>

          {/* Main Title */}
          <motion.h2
            id={headingId}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className={`mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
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
            className={`mx-auto mt-4 max-w-2xl text-base leading-relaxed sm:text-lg ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            BizConnect giúp doanh nghiệp chủ động tiếp cận các Hiệp hội uy tín, tham gia cộng đồng
            thẩm định và khai thác những cơ hội hợp tác phù hợp với định hướng phát triển chiến
            lược.
          </motion.p>
        </div>

        {/* Feature Cards Grid */}
        <div className="mt-12 grid grid-cols-1 gap-6 text-left sm:grid-cols-2 lg:mt-16 lg:grid-cols-3 xl:grid-cols-12">
          {BUSINESS_FEATURES.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.45, delay: idx * 0.08 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-6 transition-colors duration-300 ${
                isDark
                  ? 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
                  : 'border-slate-400 bg-gradient-to-br from-white/90 via-violet-50/80 to-blue-100/70 hover:border-slate-500'
              } xl:col-span-3 ${idx === 4 ? 'xl:col-start-3' : ''}`}
            >
              {/* Top Accent Highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110 ${
                      isDark
                        ? 'border-violet-800 bg-violet-950/60 text-violet-300'
                        : 'border-violet-300 bg-violet-100 text-violet-800'
                    }`}
                  >
                    <Icon name={feat.icon} className="h-5 w-5" />
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-xs font-bold transition-colors ${
                      isDark
                        ? 'border-slate-700 text-slate-400 group-hover:border-violet-700 group-hover:text-violet-300'
                        : 'border-slate-300 text-slate-600 group-hover:border-violet-400 group-hover:text-violet-800'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                </div>

                <h4
                  className={`mt-5 text-base font-bold transition-colors ${
                    isDark
                      ? 'text-slate-100 group-hover:text-violet-300'
                      : 'text-slate-900 group-hover:text-violet-800'
                  }`}
                >
                  {feat.title}
                </h4>

                <p
                  className={`mt-2 text-xs leading-relaxed sm:text-sm ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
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
          className="mt-10 text-center sm:mt-12"
        >
          <Button
            asChild
            variant="primary"
            size="lg"
            className="btn-primary group/btn shadow-lg shadow-violet-500/20 hover:shadow-xl hover:shadow-violet-500/35 hover:scale-[1.03] active:scale-[0.98] transition-all duration-200"
          >
            <Link to={authPaths.register} className="flex items-center gap-2.5">
              <span className="font-semibold">Đăng ký doanh nghiệp</span>
              <ArrowRight className="h-4 w-4 shrink-0 group-hover/btn:translate-x-1 transition-transform" />
            </Link>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
