import '../components/landing-theme.css';
import { PageSeo } from '@/core/seo/PageSeo';
import { LandingHeader } from '../components/LandingHeader';
import { LandingFooter } from '../components/LandingFooter';
import { LandingContent } from '../components/LandingContent';
import { MARKETING_DESCRIPTION, MARKETING_TITLE } from '../model/marketingContent';

export function LandingPage() {
  return (
    <div className="landing-page min-h-screen antialiased">
      <PageSeo
        title={MARKETING_TITLE}
        description={MARKETING_DESCRIPTION}
        image="/brand/bizconnect-social.png?v=bc1"
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3"
      >
        Bỏ qua đến nội dung chính
      </a>
      <LandingHeader />
      <LandingContent />
      <LandingFooter />
    </div>
  );
}
