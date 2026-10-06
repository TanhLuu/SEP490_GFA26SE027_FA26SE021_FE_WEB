import { BrandMark } from '@/shared/ui';

export function LandingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 md:flex-row md:items-center md:justify-between md:px-6 lg:px-8">
        <div>
          <BrandMark />
          <p className="mt-2 max-w-md text-caption text-fg-muted">
            Nền tảng đa hiệp hội ứng dụng AI cho quản lý thông minh, truyền thông và xúc tiến thương
            mại B2B trong các hiệp hội doanh nghiệp.
          </p>
        </div>
        <p className="text-caption text-fg-muted">© {new Date().getFullYear()} BizConnect</p>
      </div>
    </footer>
  );
}
