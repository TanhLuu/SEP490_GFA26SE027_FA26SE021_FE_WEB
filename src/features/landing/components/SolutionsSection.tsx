import { Icon } from '@/shared/ui';
import { CORE_VALUES, LANDING_SECTIONS } from '../model/landingContent';

/**
 * Section 4: GIỚI THIỆU GIẢI PHÁP
 * Tiêu đề: "Năng lực của nền tảng" (Bắt buộc cho automated test)
 * Phụ đề: "Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác"
 */
export function SolutionsSection() {
  const headingId = `${LANDING_SECTIONS.solutions}-title`;
  return (
    <section
      id={LANDING_SECTIONS.solutions}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#F8F9FA] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <span className="mb-3 inline-flex items-center gap-2 font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-[#1A56DB]">
            <span className="h-1 w-1 bg-[#1A56DB]" aria-hidden="true" />
            GIẢI PHÁP ĐỘT PHÁ
          </span>
          {/* Tiêu đề bắt buộc đúng "Năng lực của nền tảng" cho automated test */}
          <h2
            id={headingId}
            className="font-serif text-3xl font-normal tracking-tight text-[#0F1D30] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.2]"
          >
            Năng lực của nền tảng
          </h2>
          <p className="mt-3 font-serif text-lg font-normal text-[#1A56DB] sm:text-xl">
            Một nền tảng – Hai đối tượng – Nhiều cơ hội hợp tác
          </p>
          <p className="mt-5 font-sans text-sm font-light leading-[1.8] text-[#3E526A] sm:text-base">
            BizConnect kết nối hoạt động quản lý Hiệp hội với nhu cầu phát triển kinh doanh của doanh nghiệp.
            Thay vì chỉ là một công cụ quản lý hội viên, BizConnect hướng đến xây dựng một môi trường nơi Hiệp hội
            chủ động thúc đẩy kết nối, còn doanh nghiệp có thể tìm kiếm cơ hội kinh doanh, gặp gỡ đối tác và phát triển
            quan hệ hợp tác lâu dài.
          </p>
        </div>

        {/* 3 Giá trị cốt lõi */}
        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3">
          {CORE_VALUES.map((val) => (
            <div
              key={val.title}
              className="border border-[#E2E7ED] bg-[#FFFFFF] p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,29,48,0.03)] transition-all duration-300 hover:border-[#1A56DB] hover:shadow-[0_8px_30px_rgba(26,86,219,0.08)]"
            >
              <span className="flex h-10 w-10 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] text-[#FFFFFF] shadow-xs">
                <Icon name={val.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-6 font-serif text-2xl font-normal text-[#0F1D30]">
                {val.title}
              </h3>
              <p className="mt-3 font-sans text-sm font-light leading-[1.8] text-[#3E526A]">
                {val.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

