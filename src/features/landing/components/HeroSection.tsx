import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { LANDING_SECTIONS } from '../model/landingContent';

export function HeroSection() {
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={`${LANDING_SECTIONS.about}-title`}
      className="landing-hero relative isolate overflow-hidden scroll-mt-24 px-6 pb-20 pt-32 text-center sm:pb-24 sm:pt-40"
    >
      <div aria-hidden="true" className="landing-hero-glow pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="landing-hero-grid pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 1.3, ease: 'easeInOut' }}
          className="landing-hero-badge mx-auto inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-medium sm:text-sm"
        >
          <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
          Ghép nối đối tác bằng AI dành cho hiệp hội
        </motion.p>
        <motion.h1
          id={`${LANDING_SECTIONS.about}-title`}
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 1.5, ease: 'easeInOut' }}
          className="landing-hero-title mt-7 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl lg:text-7xl xl:text-8xl"
        >
          Biến Kết Nối Kinh Doanh
          <span className="mt-1 block">
            Thành <span className="landing-hero-accent">Cơ Hội Thực Tế.</span>
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 1.5, delay: 0.15, ease: 'easeInOut' }}
          className="mx-auto mt-8 max-w-4xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 lg:text-xl"
        >
          BizConnect mang đến cho hiệp hội doanh nghiệp một nền tảng bảo mật duy nhất để quản lý
          thành viên, tổ chức sự kiện và để AI gợi mở những đối tác, lời giới thiệu cùng cơ hội giao
          thương thực sự quan trọng.
        </motion.p>
      </div>
    </section>
  );
}
