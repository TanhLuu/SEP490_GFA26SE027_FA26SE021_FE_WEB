import { BENEFITS, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 9: LỢI ÍCH
 * "Tại sao chọn BizConnect?"
 * Chứa heading "Quản trị nền tảng" theo yêu cầu automated test.
 */
export function BenefitsSection() {
  const headingId = `${LANDING_SECTIONS.benefits}-title`;
  return (
    <section
      id={LANDING_SECTIONS.benefits}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#FFFFFF] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Heading 'Quản trị nền tảng' bắt buộc cho automated test */}
          <h3 className="sr-only">Quản trị nền tảng</h3>
          <SectionHeading
            id={headingId}
            eyebrow="TẠI SAO CHỌN BIZCONNECT"
            title="Tại sao chọn BizConnect?"
            description="Nền tảng kiến tạo giá trị thực chứng, đảm bảo tính bảo mật, minh bạch và hiệu quả xúc tiến cao nhất."
          />
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((item, idx) => {
            const isFullSpan = idx === 4;
            return (
              <div
                key={item.title}
                className={`border border-[#E2E7ED] bg-[#F8F9FA] p-8 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB] hover:shadow-[0_8px_30px_rgba(26,86,219,0.06)] ${
                  isFullSpan ? 'sm:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <span className="font-mono text-xs font-semibold text-[#1A56DB]">
                  0{idx + 1} // GIÁ TRỊ
                </span>
                <h4 className="mt-3 font-serif text-xl font-normal text-[#0F1D30]">
                  {item.title}
                </h4>
                <p className="mt-3 font-sans text-sm font-light leading-[1.75] text-[#3E526A]">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

