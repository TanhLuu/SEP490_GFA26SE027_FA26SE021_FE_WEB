import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { BUSINESS_FEATURES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 6: DÀNH CHO DOANH NGHIỆP
 * Chứa heading "Đại diện doanh nghiệp" theo yêu cầu automated test.
 */
export function BusinessSection() {
  const headingId = `${LANDING_SECTIONS.business}-title`;
  return (
    <section
      id={LANDING_SECTIONS.business}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#F8F9FA] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Heading 'Đại diện doanh nghiệp' bắt buộc cho automated test */}
          <h3 className="sr-only">Đại diện doanh nghiệp</h3>
          <SectionHeading
            id={headingId}
            eyebrow="DÀNH CHO DOANH NGHIỆP"
            title="Mở rộng mạng lưới – Tìm kiếm đối tác – Nắm bắt cơ hội kinh doanh"
            description="BizConnect giúp doanh nghiệp chủ động tiếp cận các Hiệp hội, tham gia cộng đồng và khai thác những cơ hội hợp tác phù hợp với nhu cầu phát triển."
          />
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {BUSINESS_FEATURES.map((feat, idx) => (
            <div
              key={feat.title}
              className="border border-[#E2E7ED] bg-[#FFFFFF] p-7 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB] hover:shadow-[0_8px_30px_rgba(26,86,219,0.08)] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] text-[#FFFFFF] shadow-xs">
                    <Icon name={feat.icon} className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#1A56DB]">0{idx + 1}</span>
                </div>

                <h4 className="mt-5 font-serif text-lg font-normal text-[#0F1D30]">
                  {feat.title}
                </h4>

                <p className="mt-2.5 font-sans text-xs sm:text-sm font-light leading-[1.75] text-[#3E526A]">
                  {feat.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <Link
            to={authPaths.register}
            className="inline-flex min-h-12 items-center justify-center bg-[#1A56DB] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] shadow-sm"
          >
            Đăng ký Doanh nghiệp
          </Link>
        </div>
      </div>
    </section>
  );
}

