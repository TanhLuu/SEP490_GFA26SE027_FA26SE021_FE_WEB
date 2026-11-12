import { motion } from 'framer-motion';
import { Search, Brain, Send, Handshake, CalendarCheck } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';

const STEPS = [
  { icon: Search, title: 'Xác định nhu cầu' },
  { icon: Brain, title: 'Tìm đối tác phù hợp' },
  { icon: Send, title: 'Được giới thiệu' },
  { icon: Handshake, title: 'Bắt đầu trao đổi' },
  { icon: CalendarCheck, title: 'Gặp gỡ và theo dõi' },
];

/**
 * Section: CÁCH HOẠT ĐỘNG (How It Works - Light Theme)
 */
export function HowItWorksSection() {
  const theme: string = 'light';
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.howItWorks}-title`;

  return (
    <section
      id="how"
      className={`relative scroll-mt-24 py-28 text-center overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#0a1020]' : 'bg-slate-50/50'
      }`}
    >
      {/* Soft green ambient glow */}
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[400px] w-[800px] rounded-full blur-[130px] ${
          isDark ? 'bg-green-500/10' : 'bg-green-100/60'
        }`}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Eyebrow & Title */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false }}
          transition={{ duration: 1.3, ease: 'easeInOut' }}
          className="text-xs font-bold uppercase tracking-[0.25em] text-green-600"
        >
          Cách hoạt động
        </motion.p>

        <motion.h2
          id={headingId}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false }}
          transition={{ duration: 1.5, delay: 0.15, ease: 'easeInOut' }}
          className={`mx-auto mt-4 max-w-3xl text-3xl font-extrabold sm:text-5xl tracking-tight leading-tight ${
            isDark ? 'text-slate-100' : 'text-slate-900'
          }`}
        >
          Từ nhu cầu đến cuộc gặp, từng bước rõ ràng
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false }}
          transition={{ duration: 1.5, delay: 0.25, ease: 'easeInOut' }}
          className={`mx-auto mt-5 max-w-2xl text-base sm:text-lg font-medium ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          BizConnect hỗ trợ doanh nghiệp tìm đối tác, được giới thiệu, trao đổi và theo sát cuộc
          gặp.
        </motion.p>

        {/* Steps Flow with Horizontal Line */}
        <div className="relative mt-20">
          {/* Connecting Line */}
          <motion.div
            className="absolute top-7 right-[8%] left-[8%] hidden h-[2px] origin-left bg-gradient-to-r from-green-400 via-green-500 to-green-500 shadow-sm shadow-green-200 lg:block z-0"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: false }}
            transition={{ duration: 2.4, ease: 'easeInOut' }}
          />

          <ol className="relative z-10 m-0 grid list-none grid-cols-2 gap-8 p-0 sm:grid-cols-3 lg:grid-cols-5">
            {STEPS.map(({ icon: IconComp, title }, idx) => (
              <motion.li
                key={title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, margin: '-50px' }}
                transition={{ duration: 1.3, delay: idx * 0.18, ease: 'easeInOut' }}
                className="flex flex-col items-center text-center group cursor-pointer"
              >
                {/* Circle Icon Node */}
                <div
                  className={`group-hover:border-green-400 group-hover:shadow-green-500/15 group-hover:scale-110 active:scale-95 relative grid h-14 w-14 place-items-center rounded-full text-green-600 transition-all duration-300 ${
                    isDark
                      ? 'bg-slate-900 border border-slate-700 shadow-lg shadow-black/30'
                      : 'bg-white border border-slate-200/90 shadow-lg shadow-slate-200/60'
                  }`}
                >
                  <IconComp className="h-6 w-6 group-hover:text-green-500 transition-colors" />
                </div>

                <span className="mt-4 text-[11px] font-mono font-bold tracking-wider text-slate-500">
                  0{idx + 1}
                </span>
                <span
                  className={`mt-1 text-sm font-bold group-hover:text-green-500 transition-colors ${
                    isDark ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  {title}
                </span>
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
