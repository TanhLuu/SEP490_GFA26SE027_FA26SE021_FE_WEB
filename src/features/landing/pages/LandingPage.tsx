import { AssociationSection } from '../components/AssociationSection';
import { B2bTradeSection } from '../components/B2bTradeSection';
import { BenefitsSection } from '../components/BenefitsSection';
import { BusinessSection } from '../components/BusinessSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { HeroSection } from '../components/HeroSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { LandingFooter } from '../components/LandingFooter';
import { LandingHeader } from '../components/LandingHeader';
import { ProblemSection } from '../components/ProblemSection';
import { SolutionsSection } from '../components/SolutionsSection';

/**
 * Trang chủ BizConnect (`/`) - Prestigious Multi-Industry Business Association:
 * 1. HEADER – Thanh điều hướng đầu trang
 * 2. HERO – Kết nối Hiệp hội – Mở rộng cơ hội Doanh nghiệp
 * 3. VẤN ĐỀ – Kết nối đúng đối tác vẫn là thách thức đối với Hiệp hội và Doanh nghiệp
 * 4. GIỚI THIỆU GIẢI PHÁP – Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác
 * 5. DÀNH CHO HIỆP HỘI – Quản trị hiệp hội hoạt động hiệu quả hơn
 * 6. DÀNH CHO DOANH NGHIỆP – Đại diện doanh nghiệp mở rộng mạng lưới
 * 7. XÚC TIẾN THƯƠNG MẠI B2B – Từ nhu cầu kinh doanh đến những kết nối có giá trị
 * 8. CÁCH THỨC HOẠT ĐỘNG – Lộ trình tham gia chuẩn mực
 * 9. LỢI ÍCH – Quản trị nền tảng & Giá trị cốt lõi
 * 10. CALL TO ACTION – Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển
 * 11. FOOTER – Chân trang
 */
export function LandingPage() {
  return (
    <div className="relative min-h-screen bg-[#F8F9FA] text-[#0F1D30] antialiased selection:bg-[#0F1D30] selection:text-[#FFFFFF]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#0F1D30] focus:bg-[#0F1D30] focus:px-4 focus:py-2 focus:text-[#FFFFFF]"
      >
        Bỏ qua đến nội dung chính
      </a>

      {/* 1. Header */}
      <LandingHeader />

      <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 focus:outline-none">
        {/* 2. Hero */}
        <HeroSection />

        {/* 3. Vấn đề */}
        <ProblemSection />

        {/* 4. Giới thiệu giải pháp (Năng lực của nền tảng) */}
        <SolutionsSection />

        {/* 5. Dành cho Hiệp hội (Quản trị hiệp hội) */}
        <AssociationSection />

        {/* 6. Dành cho Doanh nghiệp (Đại diện doanh nghiệp) */}
        <BusinessSection />

        {/* 7. Xúc tiến thương mại B2B */}
        <B2bTradeSection />

        {/* 8. Cách thức hoạt động */}
        <HowItWorksSection />

        {/* 9. Lợi ích (Quản trị nền tảng) */}
        <BenefitsSection />

        {/* 10. Kêu gọi hành động */}
        <FinalCtaSection />
      </main>

      {/* 11. Footer */}
      <LandingFooter />
    </div>
  );
}
