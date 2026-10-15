import { useEffect } from 'react';
import { ThemeProvider, useLandingTheme } from '../context/ThemeContext';
import { AssociationSection } from '../components/AssociationSection';
import { B2bTradeSection } from '../components/B2bTradeSection';
import { BenefitsSection } from '../components/BenefitsSection';
import { BusinessSection } from '../components/BusinessSection';
import { FeatureGridSection } from '../components/FeatureGridSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { HeroSection } from '../components/HeroSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { LandingFooter } from '../components/LandingFooter';
import { LandingHeader } from '../components/LandingHeader';
import { ProblemSection } from '../components/ProblemSection';
import { SolutionsSection } from '../components/SolutionsSection';

/**
 * Nội dung Trang chủ BizConnect (`/`) với hỗ trợ chuyển đổi giao diện Dark/Light:
 * - Toàn bộ font chữ được chuyển sang Serif (Playfair Display)
 * - Tất cả các button được bo tròn các góc (rounded-full)
 * - Header & Footer đồng bộ hoàn hảo với toàn bộ nội dung trang
 * 1. HEADER – Navigation bar với logo, menu điều hướng, theme toggle và CTAs
 * 2. HERO – "Turn Business Connections Into Real Opportunities" & Floating 3D Dashboard
 * 3. 6 CORE FEATURES – 6 trụ cột công nghệ (Association, Membership, Events, AI Matching, Trade, Analytics)
 * 4. VẤN ĐỀ – Thực trạng và thách thức đối với Hiệp hội & Doanh nghiệp
 * 5. GIỚI THIỆU GIẢI PHÁP – Năng lực của nền tảng & 3 giá trị cốt lõi
 * 6. CÁCH THỨC HOẠT ĐỘNG – Discover a Need → AI Matching → Referral → Connection → Meeting → Outcome
 * 7. DÀNH CHO HIỆP HỘI – Quản trị hiệp hội
 * 8. DÀNH CHO DOANH NGHIỆP – Đại diện doanh nghiệp
 * 9. XÚC TIẾN THƯƠNG MẠI B2B – Kết nối thương gia đa chiều
 * 10. BẢO MẬT & TIN CẬY – Tenant Isolation, Scoped Permissions, Verified Profiles, Controlled AI
 * 11. LỢI ÍCH – Quản trị nền tảng & Giá trị thực chứng
 * 12. CALL TO ACTION – "Your Next Business Opportunity Starts Here"
 * 13. FOOTER – Chân trang
 */
function LandingPageContent() {
  const { theme } = useLandingTheme();

  // Đồng bộ class .dark trên thẻ html cho toàn bộ Tailwind CSS tokens
  useEffect(() => {
    const rootEl = document.documentElement;
    if (theme === 'dark') {
      rootEl.classList.add('dark');
    } else {
      rootEl.classList.remove('dark');
    }
    return () => {
      rootEl.classList.remove('dark');
    };
  }, [theme]);

  const containerClasses =
    theme === 'dark' ? 'dark bg-[#080B14] text-slate-100' : 'bg-[#F5F8FF] text-slate-900';

  return (
    <div
      className={`relative min-h-screen antialiased font-sans selection:bg-[#1A56D8] selection:text-white transition-colors duration-300 ${containerClasses}`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-none focus:bg-[#1A56D8] focus:px-6 focus:py-2.5 focus:text-white font-semibold focus:shadow-lg uppercase tracking-wider text-xs"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* 1. Header with responsive menu, theme toggle, and rounded pill buttons */}
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {/* 2. Hero with floating 3D dashboard preview */}
        <HeroSection />

        {/* 3. 6 Core Enterprise Features Grid */}
        <FeatureGridSection />

        {/* 4. Vấn đề và thực trạng */}
        <ProblemSection />

        {/* 5. Giới thiệu giải pháp (Năng lực của nền tảng) */}
        <SolutionsSection />

        {/* 6. Cách thức hoạt động (6-step progressive flow) */}
        <HowItWorksSection />

        {/* 7. Dành cho Hiệp hội (Quản trị hiệp hội) */}
        <AssociationSection />

        {/* 8. Dành cho Doanh nghiệp (Đại diện doanh nghiệp) */}
        <BusinessSection />

        {/* 9. Xúc tiến thương mại B2B */}
        <B2bTradeSection />

        {/* 10. Lợi ích (Quản trị nền tảng) */}
        <BenefitsSection />

        {/* 11. Final Call to Action */}
        <FinalCtaSection />
      </main>

      {/* 12. Footer */}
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
