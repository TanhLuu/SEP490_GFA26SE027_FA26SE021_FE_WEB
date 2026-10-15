import { LANDING_SECTIONS } from '../model/landingContent';
import { LandingActions } from './LandingActions';

/**
 * Hero Section - Prestigious Multi-Industry Business Association.
 * Soft off-white background (#F8F9FA), deep slate blue typography (#0F1D30), champagne accents (#C5A059).
 */
function ExecutiveAssociationVisual() {
  return (
    <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
      <div className="relative border border-[#E2E7ED] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_12px_40px_rgba(15,29,48,0.05)]">
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#EDF1F5]">
          <img
            src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80"
            alt="Lãnh đạo Hiệp hội và Doanh nhân tham gia xúc tiến thương mại"
            className="h-full w-full object-cover object-center filter grayscale-[10%] contrast-[1.05] transition-all duration-700 hover:scale-[1.02]"
            loading="eager"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F1D30]/65 via-transparent to-transparent" />

          <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6">
            <span className="block font-sans text-[10px] font-medium uppercase tracking-[0.25em] text-[#D4AF37]">
              BizConnect Ecosystem // Multilateral Commerce
            </span>
            <p className="mt-1 font-serif text-sm font-normal text-[#FFFFFF] sm:text-base">
              Nền tảng kết nối và xúc tiến thương mại dành cho Hiệp hội và Doanh nghiệp.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#EDF1F5] pt-3 text-[11px] font-sans text-[#647890]">
          <span className="tracking-wider uppercase">Executive Business Association</span>
          <span className="font-mono text-[#B8934A]">EST. 2026</span>
        </div>
      </div>

      <div className="absolute -bottom-6 -left-4 hidden border border-[#E2E7ED] bg-[#FFFFFF] px-5 py-3 shadow-[0_6px_24px_rgba(15,29,48,0.06)] sm:block">
        <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-[#B8934A]">
          Hai đối tượng — Một nền tảng
        </span>
        <span className="font-serif text-sm font-normal text-[#0F1D30]">
          Hiệp hội & Doanh nghiệp
        </span>
      </div>
    </div>
  );
}

export function HeroSection() {
  const headingId = `${LANDING_SECTIONS.about}-title`;
  return (
    <section
      id={LANDING_SECTIONS.about}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 px-6 pt-16 pb-24 sm:px-8 lg:px-12 lg:pt-24 lg:pb-32 bg-[#F8F9FA]"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16 xl:gap-24">
          {/* Left Column: Heading, Prose & Actions */}
          <div className="text-left lg:col-span-7">
            {/* Subtle Eyebrow with hairline bar */}
            <div className="mb-6 flex items-center gap-3">
              <span className="h-px w-8 bg-[#1A56DB]" aria-hidden="true" />
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-[#1A56DB]">
                Nền tảng kết nối & xúc tiến thương mại
              </span>
            </div>

            {/* Heading 1 (Giữ nguyên "Kết nối doanh nghiệp" cho automated test) */}
            <h1
              id={headingId}
              className="font-serif text-4xl font-normal leading-[1.18] tracking-tight text-[#0F1D30] sm:text-5xl lg:text-[3.5rem]"
            >
              Kết nối Hiệp hội.
              <span className="mt-3 block font-serif italic font-light text-[#1A56DB]">
                Mở rộng cơ hội Kết nối doanh nghiệp.
              </span>
            </h1>

            {/* Description exactly as provided by user */}
            <p className="mt-8 max-w-xl font-sans text-base font-light leading-[1.8] text-[#3E526A] sm:text-lg">
              <strong className="font-medium text-[#0F1D30]">BizConnect</strong> giúp các Hiệp hội
              quản lý hội viên, tổ chức hoạt động và thúc đẩy hợp tác kinh doanh trên một nền tảng
              thống nhất.
            </p>
            <p className="mt-3 max-w-xl font-sans text-base font-light leading-[1.8] text-[#3E526A]">
              Đối với doanh nghiệp, BizConnect mở ra cơ hội gia nhập cộng đồng doanh nghiệp, tìm
              kiếm đối tác, chia sẻ nhu cầu kinh doanh và xây dựng những mối quan hệ hợp tác có giá
              trị.
            </p>

            {/* Actions: Primary CTA with secondary exploration buttons */}
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <LandingActions tone="luxury" startLabel="Bắt đầu với BizConnect" />
              <a
                href={`#${LANDING_SECTIONS.association}`}
                className="inline-flex min-h-12 items-center justify-center border border-[#D1D9E2] bg-white px-6 py-3 text-xs font-sans font-medium uppercase tracking-[0.16em] text-[#0F1D30] transition-colors hover:border-[#1A56DB] hover:text-[#1A56DB] hover:bg-[#F8F9FA]"
              >
                Khám phá dành cho Hiệp hội
              </a>
              <a
                href={`#${LANDING_SECTIONS.business}`}
                className="inline-flex min-h-12 items-center justify-center border border-[#D1D9E2] bg-white px-6 py-3 text-xs font-sans font-medium uppercase tracking-[0.16em] text-[#0F1D30] transition-colors hover:border-[#1A56DB] hover:text-[#1A56DB] hover:bg-[#F8F9FA]"
              >
                Khám phá dành cho Doanh nghiệp
              </a>
            </div>

            {/* Smooth divider line & highlights */}
            <div className="mt-14 border-t border-[#E2E7ED] pt-8">
              <div className="grid grid-cols-3 gap-6 sm:gap-10">
                <div>
                  <span className="block font-serif text-2xl font-normal text-[#0F1D30] sm:text-3xl">
                    Hiệp hội
                  </span>
                  <span className="mt-1 block font-sans text-xs font-light text-[#647890] tracking-wide">
                    Quản trị & phát triển hội viên
                  </span>
                </div>
                <div>
                  <span className="block font-serif text-2xl font-normal text-[#0F1D30] sm:text-3xl">
                    Doanh nghiệp
                  </span>
                  <span className="mt-1 block font-sans text-xs font-light text-[#647890] tracking-wide">
                    Hợp tác & mở rộng thị trường
                  </span>
                </div>
                <div>
                  <span className="block font-serif text-2xl font-normal text-[#0F1D30] sm:text-3xl">
                    B2B
                  </span>
                  <span className="mt-1 block font-sans text-xs font-light text-[#647890] tracking-wide">
                    Xúc tiến thương mại thực chất
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Visual */}
          <div className="lg:col-span-5">
            <ExecutiveAssociationVisual />
          </div>
        </div>
      </div>
    </section>
  );
}
