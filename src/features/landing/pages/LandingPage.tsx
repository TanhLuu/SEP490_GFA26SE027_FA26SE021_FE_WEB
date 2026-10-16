import { ThemeProvider, useLandingTheme } from '../context/ThemeContext';
import { LandingHeader } from '../components/LandingHeader';
import { HeroSection } from '../components/HeroSection';
import { FeatureGridSection } from '../components/FeatureGridSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { SolutionsSection } from '../components/SolutionsSection';
import { AssociationSection } from '../components/AssociationSection';
import { BusinessSection } from '../components/BusinessSection';
import { B2bTradeSection } from '../components/B2bTradeSection';
import { BenefitsSection } from '../components/BenefitsSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { LandingFooter } from '../components/LandingFooter';

/**
 * Trang chủ BizConnect (/) - Light Theme Crisp Design
 */
function LandingPageContent() {
  const { theme } = useLandingTheme();

  const containerClasses =
    theme === 'dark' ? 'dark bg-[#080B14] text-slate-100' : 'light bg-[#F5F8FF] text-slate-900';

  return (
    <div
      className={`relative min-h-screen antialiased font-sans selection:bg-sky-500 selection:text-white transition-colors duration-300 ${containerClasses}`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-sky-500 focus:px-6 focus:py-2.5 focus:text-white font-semibold focus:shadow-lg text-xs"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* 1. Floating Nav Island */}
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Nền tảng (6 Core Modules Grid) */}
        <FeatureGridSection />

        {/* 4. Cách hoạt động (6-step progressive flow) */}
        <HowItWorksSection />

        {/* 5. Giải pháp (Hiệp hội & Doanh nghiệp) */}
        <SolutionsSection />

        <BusinessSection />
        
        <AssociationSection />

        <B2bTradeSection />


        {/* 6. Bảo mật & niềm tin */}
        <BenefitsSection />

        {/* 7. Final Call to Action */}
        <FinalCtaSection />
      </main>

      {/* 8. Footer */}
      <LandingFooter />
    </div>
  );
}

export function LandingPage() {
  return (
    <ThemeProvider>
      <LandingPageContent />
    </ThemeProvider>
  );
}
