import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LandingButton } from './LandingButton';

export function FinalCtaSection() {
  const { status } = useAuth();

  return (
    <section
      id="get-started"
      className="scroll-mt-24 bg-white px-6 py-16 sm:py-20"
      aria-labelledby="landing-cta-title"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 rounded-3xl bg-green-800 px-7 py-10 text-white sm:px-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between lg:px-14">
        <div className="max-w-2xl">
          <h2 id="landing-cta-title" className="text-3xl font-semibold leading-tight sm:text-4xl">
            Cùng BizConnect mở rộng cơ hội hợp tác
          </h2>
          <p className="mt-4 text-base leading-7 text-green-50 sm:text-lg">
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
            <Link to={status === 'authenticated' ? APP_ENTRY_PATH : authPaths.register}>
              Bắt đầu với BizConnect <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
            </Link>
          </LandingButton>
          <LandingButton
            asChild
            variant="ghost"
            size="lg"
            className="rounded-full border border-green-100 bg-white px-6 font-semibold !text-green-900 shadow-sm shadow-green-900/10 transition-colors hover:!border-green-200 hover:!bg-white hover:!text-green-900 hover:shadow-green-900/20"
          >
            <a href="#features">Khám phá nền tảng</a>
          </LandingButton>
        </div>
      </div>
    </section>
  );
}
