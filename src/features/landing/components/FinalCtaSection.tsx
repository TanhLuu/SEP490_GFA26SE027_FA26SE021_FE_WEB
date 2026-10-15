import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import { authPaths } from '@/features/auth';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 10: CALL TO ACTION – Kêu gọi hành động
 * "Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển"
 * Multi-industry Business Association - Quiet Luxury & Executive Aesthetic.
 */
export function FinalCtaSection() {
  const { status } = useAuth();
  const headingId = `${LANDING_SECTIONS.cta}-title`;

  return (
    <section
      id={LANDING_SECTIONS.cta}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#FFFFFF] px-6 py-24 sm:px-8 md:py-32 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        {/* Tiêu đề & Giới thiệu khối CTA */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="mb-3 inline-flex items-center gap-2 font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-[#1A56DB]">
            <span className="h-1 w-1 bg-[#1A56DB]" aria-hidden="true" />
            THAM GIA HỆ SINH THÁI
          </span>
          <h2
            id={headingId}
            className="font-serif text-3xl font-normal tracking-tight text-[#0F1D30] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]"
          >
            Cùng BizConnect xây dựng cộng đồng doanh nghiệp kết nối và phát triển
          </h2>
          <p className="mt-5 font-sans text-sm font-light leading-[1.8] text-[#3E526A] sm:text-base">
            Nền tảng giúp Hiệp hội quản lý hiệu quả và đồng hành cùng doanh nghiệp trên hành trình
            mở rộng hợp tác kinh doanh.
          </p>
        </div>

        {/* 2 Khối song song: Hiệp hội & Doanh nghiệp */}
        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">
          {/* Cột 1: Dành cho Hiệp hội */}
          <div className="flex flex-col justify-between border border-[#E2E7ED] bg-[#F8F9FA] p-8 sm:p-12 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB]">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#1A56DB]">
                DÀNH CHO TỔ CHỨC
              </span>
              <h3 className="mt-3 font-serif text-2xl font-normal text-[#0F1D30]">
                Bạn đại diện cho một Hiệp hội?
              </h3>
              <p className="mt-4 font-sans text-sm font-light leading-[1.8] text-[#3E526A]">
                Xây dựng cộng đồng hội viên gắn kết, tổ chức hoạt động chuyên nghiệp và thúc đẩy xúc
                tiến thương mại hiệu quả hơn.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E7ED]">
              {status === 'authenticated' ? (
                <Link
                  to={APP_ENTRY_PATH}
                  className="inline-flex min-h-12 w-full items-center justify-center bg-[#1A56DB] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] shadow-sm"
                >
                  Vào ứng dụng Hiệp hội
                </Link>
              ) : (
                <Link
                  to={authPaths.register}
                  className="inline-flex min-h-12 w-full items-center justify-center bg-[#1A56DB] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] shadow-sm"
                >
                  Bắt đầu với Hiệp hội
                </Link>
              )}
            </div>
          </div>

          {/* Cột 2: Dành cho Doanh nghiệp */}
          <div className="flex flex-col justify-between border border-[#E2E7ED] bg-[#F8F9FA] p-8 sm:p-12 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB]">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#1A56DB]">
                DÀNH CHO THƯƠNG GIA
              </span>
              <h3 className="mt-3 font-serif text-2xl font-normal text-[#0F1D30]">
                Bạn là Doanh nghiệp?
              </h3>
              <p className="mt-4 font-sans text-sm font-light leading-[1.8] text-[#3E526A]">
                Tìm kiếm đối tác phù hợp, chia sẻ nhu cầu và nắm bắt các cơ hội kinh doanh mới trong
                cộng đồng doanh nghiệp.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E7ED]">
              {status === 'authenticated' ? (
                <Link
                  to={APP_ENTRY_PATH}
                  className="inline-flex min-h-12 w-full items-center justify-center border border-[#1A56DB] bg-[#FFFFFF] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#1A56DB] transition-colors hover:bg-[#1A56DB] hover:text-[#FFFFFF] shadow-sm"
                >
                  Vào ứng dụng Doanh nghiệp
                </Link>
              ) : (
                <Link
                  to={authPaths.register}
                  className="inline-flex min-h-12 w-full items-center justify-center border border-[#1A56DB] bg-[#FFFFFF] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#1A56DB] transition-colors hover:bg-[#1A56DB] hover:text-[#FFFFFF] shadow-sm"
                >
                  Bắt đầu với Doanh nghiệp
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
