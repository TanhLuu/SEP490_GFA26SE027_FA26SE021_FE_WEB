import { Link } from 'react-router';
import { ArrowRight, Download } from 'lucide-react';
import { MOBILE_APP_DOWNLOAD_URL } from '@/shared/constants/mobileApp';
import { motion } from 'framer-motion';
import { authPaths } from '@/features/auth';
import { LandingButton } from './LandingButton';
import { useLandingReveal } from '../model/useLandingReveal';

export function FinalCtaSection() {
  const reveal = useLandingReveal();
  return (
    <section
      id="get-started"
      className="scroll-mt-24 bg-white px-6 py-16 sm:py-20"
      aria-labelledby="landing-cta-title"
    >
      <motion.div
        {...reveal(0, 'zoom')}
        className="mx-auto flex max-w-6xl flex-col items-start gap-8 rounded-3xl border border-green-100 bg-green-50 px-7 py-10 text-green-950 sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between lg:px-14"
      >
        <div className="max-w-2xl">
          <h2 id="landing-cta-title" className="text-3xl font-semibold leading-tight sm:text-4xl">
            Cùng BizConnect mở rộng cơ hội hợp tác
          </h2>
          <p className="mt-4 text-base leading-7 text-green-800 sm:text-lg">
            Kết nối hiệp hội và doanh nghiệp trong một mạng lưới cùng phát triển.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-3">
          <LandingButton
            asChild
            variant="primary"
            size="lg"
            className="landing-green-gradient rounded-full px-6 font-semibold text-white"
          >
            <Link to={authPaths.login}>
              Bắt đầu với nền tảng <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
          </LandingButton>
          <a
            href={MOBILE_APP_DOWNLOAD_URL}
            download
            className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-white px-6 py-3 text-base font-semibold text-green-800 shadow-sm transition-colors hover:border-green-300 hover:bg-green-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            <Download aria-hidden="true" className="h-4 w-4 shrink-0" />
            Tải ứng dụng
          </a>
        </div>
      </motion.div>
    </section>
  );
}
