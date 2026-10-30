import { motion } from 'framer-motion';
import { Search, Brain, Send, Handshake, CalendarCheck, Trophy } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';
import { useLandingTheme } from '../context/ThemeContext';

const STEPS = [
  { icon: Search, title: 'Xác định nhu cầu' },
  { icon: Brain, title: 'Ghép nối AI' },
  { icon: Send, title: 'Giới thiệu' },
  { icon: Handshake, title: 'Kết nối' },
  { icon: CalendarCheck, title: 'Cuộc họp' },
  { icon: Trophy, title: 'Kết quả' },
];

/**
 * Section: CÁCH HOẠT ĐỘNG (How It Works - Light Theme)
 */
export function HowItWorksSection() {
  const { theme } = useLandingTheme();
  const isDark = theme === 'dark';
  const headingId = `${LANDING_SECTIONS.howItWorks}-title`;

  return (
    <section
      id="how"
      className={`relative scroll-mt-24 py-28 text-center overflow-hidden transition-colors duration-300 ${
        isDark ? 'bg-[#0a1020]' : 'bg-slate-50/50'
      }`}
    >
      {/* Light Grid Background */}
      <div
        className={`absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none ${
          isDark ? 'opacity-[0.07]' : 'opacity-40'
        }`}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[400px] w-[800px] rounded-full blur-[130px] ${
          isDark ? 'bg-sky-500/10' : 'bg-sky-100/60'
        }`}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Eyebrow & Title */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-xs font-bold uppercase tracking-[0.25em] text-sky-600"
        >
          Cách hoạt động
        </motion.p>

        <motion.h2
          id={headingId}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className={`mx-auto mt-4 max-w-3xl text-3xl font-extrabold sm:text-5xl tracking-tight leading-tight ${
            isDark ? 'text-slate-100' : 'text-slate-900'
          }`}
        >
          Từ một nhu cầu đến kết quả đo lường được
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className={`mx-auto mt-5 max-w-2xl text-base sm:text-lg font-medium ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          Mỗi kết nối đều đi theo một hành trình rõ ràng và có thể theo dõi.
        </motion.p>

        {/* Steps Flow with Horizontal Line */}
        <div className="relative mt-20">
          {/* Connecting Line */}
          <motion.div
            className="absolute top-7 right-[8%] left-[8%] hidden h-[2px] origin-left bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 shadow-sm shadow-sky-200 lg:block z-0"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.4, ease: 'easeInOut' }}
          />

          <ol className="relative z-10 grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-6 list-none p-0 m-0">
            {STEPS.map(({ icon: IconComp, title }, idx) => (
              <motion.li
                key={title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="flex flex-col items-center text-center group cursor-pointer"
              >
                {/* Circle Icon Node */}
                <div
                  className={`group-hover:border-sky-400 group-hover:shadow-sky-500/15 group-hover:scale-110 active:scale-95 relative grid h-14 w-14 place-items-center rounded-full text-sky-600 transition-all duration-300 ${
                    isDark
                      ? 'bg-slate-900 border border-slate-700 shadow-lg shadow-black/30'
                      : 'bg-white border border-slate-200/90 shadow-lg shadow-slate-200/60'
                  }`}
                >
                  <IconComp className="h-6 w-6 group-hover:text-sky-500 transition-colors" />
                </div>

                <span className="mt-4 text-[11px] font-mono font-bold tracking-wider text-slate-500">
                  0{idx + 1}
                </span>
                <span
                  className={`mt-1 text-sm font-bold group-hover:text-sky-500 transition-colors ${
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
