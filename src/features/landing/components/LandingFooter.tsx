import { BrandMark } from '@/shared/ui';

export function LandingFooter() {
  return (
    <footer className="bg-inverse text-fg-inverse">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-end md:justify-between md:px-6 lg:px-8">
        <div>
          <BrandMark tone="inverse" />
          <p className="mt-3 max-w-md text-caption text-fg-inverse-muted">
            Nền tảng đa hiệp hội ứng dụng AI cho quản lý thông minh, truyền thông và xúc tiến thương
            mại B2B trong các hiệp hội doanh nghiệp.
          </p>
        </div>
        <p className="text-caption text-fg-inverse-muted">
          © {new Date().getFullYear()} BizConnect
        </p>
      </div>
    </footer>
  );
}
