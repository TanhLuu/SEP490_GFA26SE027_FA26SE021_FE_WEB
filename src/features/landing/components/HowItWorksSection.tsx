import { HOW_IT_WORKS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 8: CÁCH THỨC HOẠT ĐỘNG
 * "Bắt đầu hành trình kết nối cùng BizConnect"
 */
export function HowItWorksSection() {
  const headingId = `${LANDING_SECTIONS.howItWorks}-title`;
  return (
    <section
      id={LANDING_SECTIONS.howItWorks}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#F8F9FA] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <SectionHeading
          id={headingId}
          eyebrow="QUY TRÌNH THAM GIA"
          title="Bắt đầu hành trình kết nối cùng BizConnect"
          description="Lộ trình khởi tạo chuẩn mực, tinh giản và được hỗ trợ đồng hành trong suốt quá trình vận hành."
        />

        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">
          {/* Cột: Dành cho Hiệp hội */}
          <div className="border border-[#E2E7ED] bg-[#FFFFFF] p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB]">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#1A56DB]">
              01 // LỘ TRÌNH TỔ CHỨC
            </span>
            <h3 className="mt-2 font-serif text-2xl font-normal text-[#0F1D30]">
              Dành cho Hiệp hội
            </h3>

            <ol className="mt-8 flex flex-col gap-5">
              {HOW_IT_WORKS.association.map((step, idx) => (
                <li key={step} className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] font-mono text-xs text-[#FFFFFF] shadow-xs">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 font-sans text-sm font-light leading-relaxed text-[#3E526A]">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Cột: Dành cho Doanh nghiệp */}
          <div className="border border-[#E2E7ED] bg-[#FFFFFF] p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB]">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#1A56DB]">
              02 // LỘ TRÌNH HỘI VIÊN
            </span>
            <h3 className="mt-2 font-serif text-2xl font-normal text-[#0F1D30]">
              Dành cho Doanh nghiệp
            </h3>

            <ol className="mt-8 flex flex-col gap-5">
              {HOW_IT_WORKS.business.map((step, idx) => (
                <li key={step} className="flex items-start gap-4">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] font-mono text-xs text-[#FFFFFF] shadow-xs">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 font-sans text-sm font-light leading-relaxed text-[#3E526A]">
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

