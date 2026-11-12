import { motion } from 'framer-motion';
import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

export function HeroSection() {
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={`${LANDING_SECTIONS.about}-title`}
      className="landing-hero relative isolate overflow-hidden scroll-mt-24 bg-gradient-to-br from-green-50 via-white to-white px-6 pb-20 pt-32 text-center sm:pb-24 sm:pt-40"
    >
      <div aria-hidden="true" className="landing-hero-glow pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-4xl">
        <motion.h1
          id={`${LANDING_SECTIONS.about}-title`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="landing-hero-title text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl"
        >
          Kết nối doanh nghiệp.
          <span className="mt-2 block text-green-700">Cùng nhau phát triển.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mx-auto mt-6 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8"
        >
          BizConnect giúp hiệp hội quản lý cộng đồng hội viên, kết nối doanh nghiệp với đối tác phù
          hợp và mở ra những cơ hội giao thương thiết thực trên cùng một nền tảng.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-8 flex justify-center"
        >
          <LandingActions startLabel="Khám phá BizConnect" />
        </motion.div>
      </div>
    </section>
  );
}
