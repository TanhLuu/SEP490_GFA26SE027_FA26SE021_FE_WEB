import { AudienceSection } from '../components/AudienceSection';
import { CapabilitiesSection } from '../components/CapabilitiesSection';
import { FaqSection } from '../components/FaqSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { HeroSection } from '../components/HeroSection';
import { JourneySection } from '../components/JourneySection';
import { LandingFooter } from '../components/LandingFooter';
import { LandingHeader } from '../components/LandingHeader';
import { PrinciplesStrip } from '../components/PrinciplesStrip';

/**
 * Public BizConnect introduction at `/`. Full-width marketing composition with its own header/footer;
 * the narrow PublicLayout shell stays dedicated to the auth card pages.
 */
export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-30 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-primary"
      >
        Bỏ qua đến nội dung chính
      </a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <HeroSection />
        <PrinciplesStrip />
        <CapabilitiesSection />
        <JourneySection />
        <AudienceSection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
