import '../components/landing-theme.css';
import { MotionConfig } from 'framer-motion';
import { LandingHeader } from '../components/LandingHeader';
import { HeroSection } from '../components/HeroSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { SolutionsSection } from '../components/SolutionsSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { LandingFooter } from '../components/LandingFooter';
import { SecuritySection } from '../components/SecuritySection';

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

      {/* 1. Header */}
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Kết nối trong một nền tảng */}
        <SolutionsSection />

        {/* 4. Quy trình kết nối */}
        <HowItWorksSection />

        {/* 5. Bảo mật và niềm tin */}
        <SecuritySection />

        {/* 6. Kêu gọi hành động */}
        <FinalCtaSection />
      </main>

      {/* 7. Footer */}
      <LandingFooter />
    </div>
  );
}

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <LandingPageContent />
    </MotionConfig>
  );
}
