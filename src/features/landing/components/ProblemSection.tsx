import { Icon } from '@/shared/ui';
import { LANDING_SECTIONS, PROBLEMS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 3: VẤN ĐỀ
 * "Kết nối đúng đối tác vẫn là thách thức đối với Hiệp hội và Doanh nghiệp"
 */
export function ProblemSection() {
  const headingId = `${LANDING_SECTIONS.problem}-title`;
  return (
    <section
      id={LANDING_SECTIONS.problem}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#FFFFFF] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <SectionHeading
          id={headingId}
          eyebrow="THỰC TRẠNG & THÁCH THỨC"
          title={PROBLEMS.title}
          description={PROBLEMS.desc}
        />

        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">
          {/* Card: Đối với Hiệp hội */}
          <div className="border border-[#E2E7ED] bg-[#F8F9FA] p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB] hover:shadow-[0_8px_30px_rgba(26,86,219,0.06)]">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] text-[#FFFFFF] shadow-xs">
                <Icon name="association" className="h-4 w-4" />
              </span>
              <h3 className="font-serif text-xl font-normal text-[#0F1D30]">Đối với Hiệp hội</h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4">
              {PROBLEMS.association.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm font-light leading-relaxed text-[#3E526A]"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#1A56DB]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Card: Đối với Doanh nghiệp */}
          <div className="border border-[#E2E7ED] bg-[#F8F9FA] p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB] hover:shadow-[0_8px_30px_rgba(26,86,219,0.06)]">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] text-[#FFFFFF] shadow-xs">
                <Icon name="business" className="h-4 w-4" />
              </span>
              <h3 className="font-serif text-xl font-normal text-[#0F1D30]">
                Đối với Doanh nghiệp
              </h3>
            </div>

            <ul className="mt-6 flex flex-col gap-4">
              {PROBLEMS.business.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm font-light leading-relaxed text-[#3E526A]"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#1A56DB]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Conclusion bar */}
        <div className="mt-12 text-center">
          <p className="inline-block border border-[#1A56DB]/25 bg-[#EBF2FE] px-6 py-2.5 font-sans text-sm font-medium text-[#1A56DB] tracking-wide shadow-xs">
            {PROBLEMS.conclusion}
          </p>
        </div>
      </div>
    </section>
  );
}
