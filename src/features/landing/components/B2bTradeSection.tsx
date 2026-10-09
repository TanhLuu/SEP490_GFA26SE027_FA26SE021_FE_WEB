import { B2B_STEPS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 7: XÚC TIẾN THƯƠNG MẠI B2B
 * "Từ nhu cầu kinh doanh đến những kết nối có giá trị"
 */
export function B2bTradeSection() {
  const headingId = `${LANDING_SECTIONS.b2b}-title`;
  return (
    <section
      id={LANDING_SECTIONS.b2b}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#FFFFFF] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <SectionHeading
          id={headingId}
          eyebrow="XÚC TIẾN THƯƠNG MẠI B2B"
          title="Từ nhu cầu kinh doanh đến những kết nối có giá trị"
          description="BizConnect không chỉ giúp doanh nghiệp tìm thấy nhau, mà còn hỗ trợ các bước trong quá trình xây dựng quan hệ hợp tác."
        />

        {/* 4 Bước quy trình */}
        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {B2B_STEPS.map((step) => (
            <div
              key={step.step}
              className="relative border border-[#E2E7ED] bg-[#F8F9FA] p-8 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB]"
            >
              <span className="inline-block border border-[#1A56DB]/25 bg-[#EBF2FE] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1A56DB]">
                {step.step}
              </span>
              <h3 className="mt-4 font-serif text-xl font-normal text-[#0F1D30]">
                {step.title}
              </h3>
              <p className="mt-3 font-sans text-sm font-light leading-[1.75] text-[#3E526A]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Thông điệp nổi bật */}
        <div className="mx-auto mt-14 max-w-2xl border border-[#26538A] bg-gradient-to-r from-[#184478] via-[#153B6A] to-[#102F54] p-8 text-center text-white shadow-[0_16px_40px_rgba(26,86,219,0.12)]">
          <p className="font-serif text-lg font-normal italic leading-relaxed sm:text-xl text-[#FFFFFF]">
            “Mỗi kết nối là một cơ hội. Mỗi cuộc gặp là một bước tiến trong hành trình phát triển doanh nghiệp.”
          </p>
        </div>
      </div>
    </section>
  );
}

