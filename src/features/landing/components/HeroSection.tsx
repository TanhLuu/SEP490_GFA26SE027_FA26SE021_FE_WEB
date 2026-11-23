import { motion } from 'framer-motion';
import { Download, Sparkles } from 'lucide-react';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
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

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 1.5, delay: 0.3, ease: 'easeInOut' }}
          className="mt-10 flex flex-col items-center gap-3"
        >
          <a
            href={MOBILE_APP_DOWNLOAD_URL}
            download
            className="landing-green-gradient inline-flex items-center gap-2.5 rounded-full bg-green-700 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-green-700/25 transition-all hover:scale-[1.02] hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            <Download aria-hidden="true" className="h-5 w-5 shrink-0" />
            Tải ứng dụng BizConnect
          </a>
          <p className="text-sm text-slate-500">Dành cho doanh nghiệp · Android 7.0 trở lên</p>
        </motion.div>
      </div>
    </section>
  );
}
