import '../components/landing-theme.css';
import { LandingHeader } from '../components/LandingHeader';
import { HeroSection } from '../components/HeroSection';
import { FeatureGridSection } from '../components/FeatureGridSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { SolutionsSection } from '../components/SolutionsSection';
import { AudienceSection } from '../components/AudienceSection';
import { BenefitsSection } from '../components/BenefitsSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { LandingFooter } from '../components/LandingFooter';
import { WorkspaceSection } from '../components/WorkspaceSection';

/**
 * Trang chủ BizConnect (/) - Light Theme Crisp Design
 */
function LandingPageContent() {
  return (
    <div className="landing-page relative min-h-screen antialiased font-sans selection:bg-green-600 selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-green-500 focus:px-6 focus:py-2.5 focus:text-white font-semibold focus:shadow-lg text-xs"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* 1. Floating Nav Island */}
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Kết nối trong một nền tảng */}
        <SolutionsSection />

        {/* 4. Nền tảng (6 Core Modules Grid) */}
        <FeatureGridSection />

        {/* 5. Quy trình kết nối */}
        <HowItWorksSection />

        {/* 6. Hai nhóm đối tượng sử dụng */}
        <AudienceSection />

        {/* 7. Không gian làm việc */}
        <WorkspaceSection />

        {/* 8. Bảo mật & niềm tin */}
        <BenefitsSection />

        {/* 9. Kêu gọi hành động */}
        <FinalCtaSection />
      </main>

      {/* 8. Footer */}
      <LandingFooter />
    </div>
  );
}

export function LandingPage() {
  return <LandingPageContent />;
}
