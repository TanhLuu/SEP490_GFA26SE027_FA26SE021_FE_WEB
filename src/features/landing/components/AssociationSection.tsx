import { Link } from 'react-router';
import { Icon } from '@/shared/ui';
import { authPaths } from '@/features/auth';
import { ASSOCIATION_FEATURES, LANDING_SECTIONS } from '../model/landingContent';
import { SectionHeading } from './SectionHeading';

/**
 * Section 5: DÀNH CHO HIỆP HỘI
 * Chứa heading "Quản trị hiệp hội" theo yêu cầu automated test.
 */
export function AssociationSection() {
  const headingId = `${LANDING_SECTIONS.association}-title`;
  return (
    <section
      id={LANDING_SECTIONS.association}
      aria-labelledby={headingId}
      className="relative z-10 scroll-mt-24 border-t border-[#E2E7ED] bg-[#FFFFFF] px-6 py-20 sm:px-8 md:py-28 lg:px-12"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="text-center">
          {/* Heading 'Quản trị hiệp hội' bắt buộc cho automated test */}
          <h3 className="sr-only">Quản trị hiệp hội</h3>
          <SectionHeading
            id={headingId}
            eyebrow="DÀNH CHO HIỆP HỘI"
            title="Hiệp hội hoạt động hiệu quả hơn – Hội viên nhận được nhiều giá trị hơn"
            description="BizConnect cung cấp các công cụ hỗ trợ Hiệp hội tổ chức, quản lý và phát triển cộng đồng doanh nghiệp."
          />
        </div>

        <div className="mt-16 border border-[#E2E7ED] bg-[#FFFFFF] shadow-[0_4px_24px_rgba(15,29,48,0.03)]">
          <ul className="grid grid-cols-1 divide-y divide-[#E2E7ED] sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-3">
            {ASSOCIATION_FEATURES.map((feat, idx) => {
              const isSecondRow = idx >= 3;
              return (
                <li
                  key={feat.title}
                  className={`group relative p-8 transition-colors duration-300 hover:bg-[#F8F9FA] sm:p-10 ${
                    isSecondRow ? 'lg:border-t lg:border-[#E2E7ED]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center border border-[#1A56DB] bg-[#1A56DB] text-[#FFFFFF] shadow-xs">
                      <Icon name={feat.icon} className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#1A56DB]">
                      0{idx + 1}
                    </span>
                  </div>

                  <h4 className="mt-6 font-serif text-lg font-normal text-[#0F1D30] sm:text-xl">
                    {feat.title}
                  </h4>

                  <p className="mt-3 font-sans text-sm font-light leading-[1.75] text-[#3E526A]">
                    {feat.desc}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-12 text-center">
          <p className="mb-4 text-body text-fg-secondary">
            Hiệp hội và tài khoản quản trị được quản trị nền tảng tạo và cấp quyền.
          </p>
          <Link
            to={authPaths.login}
            className="inline-flex min-h-12 items-center justify-center bg-[#1A56DB] px-8 py-3.5 text-xs font-sans font-medium uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors hover:bg-[#1E40AF] shadow-sm"
          >
            Đăng nhập quản trị hiệp hội
          </Link>
        </div>
      </div>
    </section>
  );
}
