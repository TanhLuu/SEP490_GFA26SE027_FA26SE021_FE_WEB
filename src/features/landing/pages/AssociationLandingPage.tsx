import { useCallback, useState, type ReactNode } from 'react';
import { PublicArticleDialog } from '@/features/community/components/PublicArticleDialog';
import { ArticleImage } from '@/features/community/components/ArticleContent';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import type { TenantSite } from '@/core/tenantSite';
import { authPaths } from '@/features/auth';
import { tenantColorStyle } from '@/features/tenant/model/tenantColors';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { Button, Icon } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { PublicPackagePrice } from '../components/PublicPackagePrice';
import { PublicPackageBenefits, PublicPackageDialog } from '../components/PublicPackageDetails';
import {
  portalApi,
  type PublicCommunityLanding,
  type PublicMembershipLanding,
} from '../api/portalApi';

/** Display bounds only; the association chooses the content. */
const LIMITS = { featured: 12, events: 6, articles: 6 } as const;
const JOIN_PATH = '/business/membership-applications/new';

function parseEventDate(dateStr: string): { day: string; month: string } {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return { day: '--', month: 'Tháng --' };
    return {
      day: String(d.getDate()).padStart(2, '0'),
      month: `Tháng ${d.getMonth() + 1}`,
    };
  } catch {
    return { day: '--', month: 'Tháng --' };
  }
}

function Section({
  id,
  kicker,
  title,
  subtitle,
  children,
  className = '',
}: {
  id: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20 ${className}`}
    >
      <div className="mb-10 text-center sm:text-left">
        {kicker ? (
          <p className="text-caption font-bold tracking-widest uppercase text-slate-500">
            {kicker}
          </p>
        ) : null}
        <h2
          id={`${id}-title`}
          className="mt-1 font-serif text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-2.5 max-w-2xl text-body-lg text-slate-600 leading-relaxed">{subtitle}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/**
 * `/` on an association portal (`<subdomain>.<base domain>`): the association's own public page.
 * Professional, authentic, executive-oriented interface representing business leaders and enterprises.
 */
export function AssociationLandingPage({ site }: { site: TenantSite }) {
  const { status, accessContext } = useAuth();
  const [articleId, setArticleId] = useState<string | null>(null);
  const [packageSelection, setPackageSelection] = useState<{
    tenantId: string;
    packageId: string;
  } | null>(null);

  const landing = site.landing;
  const wantsMembership =
    !!landing && (landing.showPackages || landing.showMemberCount || landing.showFeaturedMembers);
  const wantsCommunity = !!landing && (landing.showEvents || landing.showNews);

  const membershipLoader = useCallback(
    (signal: AbortSignal) =>
      wantsMembership
        ? portalApi.membership(
            site.tenantId,
            landing?.showFeaturedMembers ? LIMITS.featured : 0,
            signal,
          )
        : Promise.resolve<PublicMembershipLanding | null>(null),
    [site.tenantId, wantsMembership, landing?.showFeaturedMembers],
  );

  const communityLoader = useCallback(
    (signal: AbortSignal) =>
      wantsCommunity
        ? portalApi.community(
            site.tenantId,
            {
              events: landing?.showEvents ? LIMITS.events : 0,
              articles: landing?.showNews ? LIMITS.articles : 0,
            },
            signal,
          )
        : Promise.resolve<PublicCommunityLanding | null>(null),
    [site.tenantId, wantsCommunity, landing?.showEvents, landing?.showNews],
  );

  const membership = useAsyncResource(membershipLoader);
  const community = useAsyncResource(communityLoader);

  const selectedPackage =
    landing?.showPackages && packageSelection?.tenantId === site.tenantId
      ? membership.data?.packages.find((pkg) => pkg.packageId === packageSelection.packageId)
      : undefined;

  const name = site.shortName ? `${site.displayName} (${site.shortName})` : site.displayName;
  const signedIn = status === 'authenticated';
  const canApply =
    accessContext?.status === 'resolved' &&
    accessContext.role === 'BUSINESS_OWNER' &&
    accessContext.scopeType === 'COMPANY';
  const registrationPath = !signedIn ? authPaths.register : canApply ? JOIN_PATH : APP_ENTRY_PATH;
  const registrationLabel = !signedIn
    ? 'Đăng ký doanh nghiệp'
    : canApply
      ? 'Tìm hiệp hội để tham gia'
      : 'Vào ứng dụng';
  const monogram = (site.shortName || site.displayName).trim().slice(0, 3).toUpperCase();

  const contact = [
    site.addressText ? ['Trụ sở văn phòng', site.addressText] : null,
    site.contactPhone ? ['Hotline thường trực', site.contactPhone] : null,
    site.contactEmail ? ['Email tiếp nhận', site.contactEmail] : null,
  ].filter((x): x is [string, string] => x !== null);

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased selection:bg-slate-900 selection:text-white"
      style={tenantColorStyle(site)}
    >
      {selectedPackage ? (
        <PublicPackageDialog
          pkg={selectedPackage}
          associationName={site.displayName}
          onClose={() => setPackageSelection(null)}
        />
      ) : null}

      {articleId ? (
        <PublicArticleDialog
          tenantId={site.tenantId}
          articleId={articleId}
          onClose={() => setArticleId(null)}
        />
      ) : null}

      {/* 1. Institutional Top Bar */}
      <div className="border-b border-slate-800 bg-slate-950 py-2 text-caption text-slate-300">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-medium text-slate-200">
              <Icon name="shield" className="h-3.5 w-3.5 text-amber-400" />
              Cổng Thông tin & Dịch vụ Hội viên Trực tuyến
            </span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <span className="hidden sm:inline text-slate-400">
              Giờ làm việc: T2 – T6 (08:00 – 17:30)
            </span>
          </div>

          <div className="flex items-center gap-4 text-slate-300">
            {site.contactPhone ? (
              <a
                href={`tel:${site.contactPhone}`}
                className="hover:text-white transition flex items-center gap-1"
              >
                <span className="text-slate-400">Hotline:</span>
                <span className="font-semibold text-slate-200">{site.contactPhone}</span>
              </a>
            ) : null}
            {site.contactEmail ? (
              <a
                href={`mailto:${site.contactEmail}`}
                className="hover:text-white transition hidden md:inline text-slate-300"
              >
                {site.contactEmail}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {/* 2. Main Executive Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          {/* Association Crest & Name */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-900 text-white font-serif font-bold text-base shadow-sm">
              {monogram}
            </div>
            <div>
              <p className="text-body font-bold text-slate-900 group-hover:text-slate-700 leading-snug">
                {site.displayName}
              </p>
              <p className="text-caption font-medium text-slate-500">
                {site.shortName ? `${site.shortName} · ` : ''}Tổ chức Hội viên Doanh nghiệp
              </p>
            </div>
          </a>

          {/* Nav links */}
          <nav aria-label="Mục trang" className="hidden lg:flex items-center gap-6 text-body">
            <a href="#about" className="font-medium text-slate-600 hover:text-slate-900 transition">
              Về Hiệp hội
            </a>
            {landing?.showPackages ? (
              <a
                href="#packages"
                className="font-medium text-slate-600 hover:text-slate-900 transition"
              >
                Gói Hội viên
              </a>
            ) : null}
            {landing?.showEvents ? (
              <a
                href="#events"
                className="font-medium text-slate-600 hover:text-slate-900 transition"
              >
                Sự kiện & Diễn đàn
              </a>
            ) : null}
            {landing?.showNews ? (
              <a
                href="#news"
                className="font-medium text-slate-600 hover:text-slate-900 transition"
              >
                Bản tin
              </a>
            ) : null}
            <a
              href="#roadmap"
              className="font-medium text-slate-600 hover:text-slate-900 transition"
            >
              Lộ trình Kết nạp
            </a>
            <a
              href="#contact"
              className="font-medium text-slate-600 hover:text-slate-900 transition"
            >
              Liên hệ
            </a>
          </nav>

          {/* Action buttons */}
          <div className="flex items-center gap-2.5">
            {signedIn ? (
              <Link
                to={APP_ENTRY_PATH}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-button text-white hover:bg-slate-800 transition shadow-sm"
              >
                <span>Vào Không gian làm việc</span>
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to={authPaths.login}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-button text-slate-700 hover:bg-slate-50 transition"
                >
                  Đăng nhập
                </Link>
                <Link
                  to={authPaths.register}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-button text-white hover:bg-slate-800 transition shadow-sm"
                >
                  <span>Đăng ký doanh nghiệp</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content">
        {/* 3. Executive Hero Section */}
        <section className="relative overflow-hidden bg-slate-950 text-white py-16 sm:py-24 lg:py-28">
          {/* Subtle architectural grid pattern */}
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`,
              backgroundSize: '48px 48px',
            }}
          />

          <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
            {/* Status Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/90 px-3.5 py-1 text-caption font-semibold tracking-wide uppercase text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Tổ chức Đại diện Doanh nghiệp & Xúc tiến Thương mại
            </div>

            {/* Title */}
            <h1 className="mt-6 font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white max-w-4xl leading-[1.15]">
              {name}
            </h1>

            {/* Tagline / Mission */}
            <p className="mt-6 max-w-3xl text-body-lg sm:text-xl text-slate-300 leading-relaxed font-normal">
              {landing?.tagline?.trim() ||
                'Đại diện tiếng nói, bảo vệ quyền lợi hợp pháp và đồng hành cùng cộng đồng doanh nhân hội viên phát triển bền vững, kết nối giao thương đa ngành và nâng tầm thương hiệu.'}
            </p>

            {/* Call to actions */}
            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <Link
                to={registrationPath}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-3 text-body shadow-lg shadow-amber-500/15 transition"
              >
                <span>{registrationLabel}</span>
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
              {landing?.showPackages ? (
                <a
                  href="#packages"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-5 py-3 text-body font-medium text-white transition backdrop-blur-sm"
                >
                  <span>Chính sách Niên liễm</span>
                </a>
              ) : null}
              <a
                href="#about"
                className="inline-flex items-center gap-1.5 px-3 py-3 text-body font-medium text-slate-400 hover:text-slate-200 transition"
              >
                <span>Tôn chỉ hoạt động</span>
                <span>↓</span>
              </a>
            </div>

            {/* Stats Bar */}
            <div className="mt-14 pt-10 border-t border-slate-800/80 grid grid-cols-2 gap-6 sm:grid-cols-4">
              <div className="space-y-1">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-white">
                  {landing?.showMemberCount && membership.data
                    ? `${membership.data.activeMemberCount.toLocaleString('vi-VN')}+`
                    : '100%'}
                </p>
                <p className="text-caption text-slate-400 font-medium">
                  {landing?.showMemberCount && membership.data
                    ? 'Doanh nghiệp hội viên hoạt động'
                    : 'Xác minh tư cách pháp nhân'}
                </p>
              </div>

              <div className="space-y-1">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-white">B2B Trade</p>
                <p className="text-caption text-slate-400 font-medium">
                  Xúc tiến thương mại liên kết
                </p>
              </div>

              <div className="space-y-1">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-white">Chính sách</p>
                <p className="text-caption text-slate-400 font-medium">
                  Cầu nối đối thoại với chính quyền
                </p>
              </div>

              <div className="space-y-1">
                <p className="font-serif text-2xl sm:text-3xl font-bold text-white">Hợp tác</p>
                <p className="text-caption text-slate-400 font-medium">
                  Chuỗi cung ứng & mạng lưới chuyên gia
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Section: Về Hiệp hội & Tôn chỉ (About & 4 Strategic Pillars) */}
        <Section
          id="about"
          kicker="TÔN CHỈ & SỨ MỆNH"
          title="Về Hiệp hội & Tôn chỉ Hoạt động"
          subtitle="Đồng hành, liên kết và thúc đẩy sức mạnh cộng đồng doanh nghiệp trong kỷ nguyên mới."
        >
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            {/* Left Column: Official Overview */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm">
                <h3 className="font-serif text-xl font-bold text-slate-900 mb-3">
                  Thông điệp Thường trực Hiệp hội
                </h3>
                {site.description ? (
                  <p className="whitespace-pre-line text-body text-slate-600 leading-relaxed">
                    {site.description}
                  </p>
                ) : (
                  <p className="text-body text-slate-600 leading-relaxed">
                    Hiệp hội là tổ chức xã hội - nghề nghiệp tự nguyện của các doanh nghiệp, tổ chức
                    và doanh nhân. Hiệp hội đại diện và bảo vệ quyền, lợi ích hợp pháp của hội viên,
                    làm cầu nối giữa doanh nghiệp với các cơ quan quản lý nhà nước; thúc đẩy quan hệ
                    hợp tác kinh tế, thương mại và hội nhập quốc tế.
                  </p>
                )}

                {landing?.showMemberCount && membership.data ? (
                  <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="text-caption font-semibold uppercase tracking-wider text-slate-500">
                      Quy mô mạng lưới
                    </p>
                    <p className="mt-1 font-serif text-2xl font-bold text-slate-900">
                      {membership.data.activeMemberCount.toLocaleString('vi-VN')} Doanh nghiệp
                    </p>
                    <p className="mt-0.5 text-caption text-slate-500">
                      Đang sinh hoạt và tham gia giao thương thường niên
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Secretariat Box */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm space-y-3">
                <p className="text-caption font-bold uppercase tracking-wider text-slate-700">
                  Thông tin Thường trực Hiệp hội
                </p>
                <dl className="space-y-2 text-body">
                  {site.addressText ? (
                    <div>
                      <dt className="text-caption text-slate-500">Văn phòng đặt tại:</dt>
                      <dd className="font-medium text-slate-800">{site.addressText}</dd>
                    </div>
                  ) : null}
                  {site.contactPhone ? (
                    <div>
                      <dt className="text-caption text-slate-500">Điện thoại liên hệ:</dt>
                      <dd className="font-medium text-slate-800">{site.contactPhone}</dd>
                    </div>
                  ) : null}
                  {site.contactEmail ? (
                    <div>
                      <dt className="text-caption text-slate-500">Thư ký tiếp nhận:</dt>
                      <dd className="font-medium text-slate-800">{site.contactEmail}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </div>

            {/* Right Column: 4 Strategic Pillars */}
            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm hover:shadow-md transition">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-bold mb-4">
                  01
                </div>
                <h4 className="text-body-lg font-bold text-slate-900">
                  Đại diện & Bảo vệ Quyền lợi
                </h4>
                <p className="mt-2 text-body text-slate-600 leading-relaxed">
                  Lắng nghe tâm tư, tổng hợp khó khăn và đề xuất chính sách thiết thực tới các cơ
                  quan quản lý nhà nước, đồng hành cùng doanh nghiệp giải quyết các vướng mắc pháp
                  lý.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm hover:shadow-md transition">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 font-bold mb-4">
                  02
                </div>
                <h4 className="text-body-lg font-bold text-slate-900">
                  Xúc tiến Thương mại & Cung - Cầu
                </h4>
                <p className="mt-2 text-body text-slate-600 leading-relaxed">
                  Tổ chức kết nối giao thương B2B chéo ngành, ngày hội xúc tiến bán lẻ và kết nối
                  chuỗi cung ứng khu vực; tạo đòn bẩy tiếp cận các nhà mua hàng và đối tác chiến
                  lược.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm hover:shadow-md transition">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700 font-bold mb-4">
                  03
                </div>
                <h4 className="text-body-lg font-bold text-slate-900">
                  Đào tạo & Nâng tầm Quản trị
                </h4>
                <p className="mt-2 text-body text-slate-600 leading-relaxed">
                  Cập nhật các chương trình hội thảo chuyên sâu về quản trị điều hành, chuyển đổi
                  số, tối ưu chi phí thuế - tài chính và sở hữu trí tuệ cho đội ngũ lãnh đạo doanh
                  nghiệp.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm hover:shadow-md transition">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50 text-purple-700 font-bold mb-4">
                  04
                </div>
                <h4 className="text-body-lg font-bold text-slate-900">
                  Văn hóa Doanh nhân & Xã hội
                </h4>
                <p className="mt-2 text-body text-slate-600 leading-relaxed">
                  Gắn kết mạng lưới những người đứng đầu doanh nghiệp, chia sẻ văn hóa kinh doanh
                  thượng tôn pháp luật, tương thân tương ái và phụng sự sự phát triển của cộng đồng.
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* 5. Section: Gói Hội viên & Đặc quyền (Packages) */}
        {landing?.showPackages ? (
          <div className="bg-slate-100/60 border-y border-slate-200/80">
            <Section
              id="packages"
              kicker="CHÍNH SÁCH HỘI PHÍ & QUYỀN LỢI"
              title="Gói Hội viên & Đặc quyền Doanh nghiệp"
              subtitle="Lựa chọn mức niên liễm phù hợp với quy mô và lộ trình mở rộng giao thương của quý công ty."
            >
              {membership.status === 'error' ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
                  <p className="text-body text-red-700">
                    Chưa tải được bảng biểu phí hội viên. Vui lòng thử lại sau.
                  </p>
                </div>
              ) : membership.data && membership.data.packages.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
                  <p className="text-body">
                    Hiệp hội đang hoàn thiện quy chế biểu phí và mở bán đợt kết nạp mới.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {membership.data?.packages.map((p) => (
                      <div
                        key={p.packageId}
                        className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm hover:shadow-md transition hover:border-slate-300"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-serif text-xl font-bold text-slate-900">
                              {p.name}
                            </h3>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-caption font-semibold text-slate-700">
                              Hội viên chính thức
                            </span>
                          </div>

                          <div className="border-t border-slate-100 pt-3">
                            <PublicPackagePrice pkg={p} />
                          </div>

                          {p.description ? (
                            <p className="line-clamp-3 text-body text-slate-600 leading-relaxed">
                              {p.description}
                            </p>
                          ) : null}

                          {p.limits.length > 0 ? (
                            <div className="border-t border-slate-100 pt-3">
                              <p className="text-caption font-semibold uppercase tracking-wider text-slate-500 mb-2">
                                Hạn mức đặc quyền
                              </p>
                              <PublicPackageBenefits limits={p.limits} preview />
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-6 border-t border-slate-100 pt-4 flex gap-2">
                          <Button
                            variant="primary"
                            className="w-full text-center justify-center font-semibold"
                            aria-label={`Xem chi tiết gói: ${p.name}`}
                            onClick={() =>
                              setPackageSelection({
                                tenantId: site.tenantId,
                                packageId: p.packageId,
                              })
                            }
                          >
                            Xem chi tiết gói
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* VAT / Finance Note */}
                  <div className="rounded-lg border border-slate-200 bg-white p-4 text-caption text-slate-600 flex items-start gap-3">
                    <Icon name="document" className="h-5 w-5 shrink-0 text-slate-500 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">
                        Căn cứ pháp lý & Chứng từ tài chính
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        Hội phí thường niên đóng góp vào hoạt động của Hiệp hội được hạch toán vào
                        chi phí quản lý hợp lý theo quy định của Luật Thuế Thu nhập Doanh nghiệp.
                        Hóa đơn điện tử hợp pháp được xuất tự động sau khi thanh toán thành công.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </Section>
          </div>
        ) : null}

        {/* 6. Section: Sự kiện & Diễn đàn (Events) */}
        {landing?.showEvents ? (
          <Section
            id="events"
            kicker="LỊCH TRÌNH HOẠT ĐỘNG"
            title="Sự kiện, Tọa đàm & Diễn đàn Doanh nghiệp"
            subtitle="Cơ hội cập nhật kiến thức kinh tế, tiếp cận chính sách và giao lưu cùng các nhà lãnh đạo doanh nghiệp."
          >
            {community.data && community.data.events.length === 0 ? (
              <div className="rounded-xl border border-slate-200/90 bg-white p-8 text-center text-slate-500 shadow-sm space-y-1">
                <p className="text-body font-medium text-slate-700">
                  Lịch họp Ban Chấp hành và các Diễn đàn tiếp theo đang được Ban Thư ký tổng hợp.
                </p>
                <p className="text-caption text-slate-400">
                  Thư mời tham dự chính thức sẽ được gửi tới hòm thư của đại diện doanh nghiệp hội
                  viên.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {community.data?.events.map((ev) => {
                  const dateInfo = parseEventDate(ev.startsAt);
                  return (
                    <div
                      key={ev.eventId}
                      className="flex flex-col sm:flex-row gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm hover:shadow-md transition hover:border-slate-300"
                    >
                      {/* Date Badge */}
                      <div className="flex sm:flex-col items-center justify-center rounded-lg bg-slate-900 text-white p-3 min-w-[76px] text-center shrink-0">
                        <span className="font-serif text-2xl font-bold leading-none">
                          {dateInfo.day}
                        </span>
                        <span className="text-caption uppercase tracking-wider text-slate-300 font-medium mt-1">
                          {dateInfo.month}
                        </span>
                      </div>

                      {/* Content */}
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-caption font-semibold text-slate-700">
                            {ev.online ? 'Trực tuyến' : 'Trực tiếp'}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-caption font-semibold ${ev.paymentRequired ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}
                          >
                            {ev.paymentRequired ? 'Có thu phí' : 'Miễn phí Hội viên'}
                          </span>
                          {ev.registrationOpen ? (
                            <span className="rounded bg-blue-100 text-blue-800 px-2 py-0.5 text-caption font-semibold">
                              Đang mở đăng ký
                            </span>
                          ) : null}
                        </div>

                        <h3 className="text-body-lg font-bold text-slate-900 leading-snug">
                          {ev.title}
                        </h3>

                        <p className="text-caption text-slate-500">
                          {formatDateTime(ev.startsAt)} – {formatDateTime(ev.endsAt)}
                        </p>

                        <p className="text-caption text-slate-600">
                          📍{' '}
                          {ev.online
                            ? 'Nền tảng họp trực tuyến bảo mật'
                            : [ev.venueName, ev.addressText].filter(Boolean).join(', ') ||
                              'Địa điểm sẽ được gửi trong giấy mời'}
                        </p>

                        {ev.description ? (
                          <p className="line-clamp-2 text-body text-slate-600 pt-1 leading-relaxed">
                            {ev.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        ) : null}

        {/* 7. Section: Tin tức & Bản tin Doanh nghiệp (News) */}
        {landing?.showNews ? (
          <div className="bg-slate-100/60 border-y border-slate-200/80">
            <Section
              id="news"
              kicker="TIẾNG NÓI & HOẠT ĐỘNG"
              title="Bản tin Hoạt động & Thông tin Kinh tế"
              subtitle="Cập nhật thông tin hoạt động thường kỳ, chính sách thị trường và tin tức kết nối hội viên."
            >
              {community.status === 'error' ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
                  <p className="text-body text-red-700">Chưa tải được danh sách bản tin.</p>
                  <Button variant="outline" onClick={community.reload}>
                    Thử lại
                  </Button>
                </div>
              ) : community.status === 'loading' && !community.data ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
                  <p className="text-body">Đang tải bản tin...</p>
                </div>
              ) : community.data && community.data.articles.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
                  <p className="text-body">Hiệp hội chưa đăng tải bài viết công khai.</p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {community.data?.articles.map((a) => (
                    <article
                      key={a.articleId}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm hover:shadow-md transition hover:border-slate-300"
                    >
                      {a.coverObjectKey ? (
                        <ArticleImage
                          key={a.coverObjectKey}
                          path={`/community-event/api/public/tenants/${encodeURIComponent(site.tenantId)}/articles/${encodeURIComponent(a.articleId)}/files/${encodeURIComponent(a.coverObjectKey)}`}
                          alt={`Ảnh bìa: ${a.title}`}
                          authenticated={false}
                          className="aspect-video w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-video w-full items-center justify-center bg-slate-900 text-slate-400">
                          <Icon name="document" className="h-10 w-10 opacity-40 text-white" />
                        </div>
                      )}

                      <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-caption text-slate-500">
                            <span className="font-semibold uppercase text-slate-600">
                              Bản tin Hiệp hội
                            </span>
                            <span>{formatDateTime(a.publishedAt)}</span>
                          </div>

                          <h3 className="font-serif text-lg font-bold text-slate-900 leading-snug hover:text-slate-700 transition">
                            <button
                              type="button"
                              className="text-left font-serif"
                              onClick={() => setArticleId(a.articleId)}
                            >
                              {a.title}
                            </button>
                          </h3>

                          {a.summary ? (
                            <p className="line-clamp-3 text-body text-slate-600 leading-relaxed">
                              {a.summary}
                            </p>
                          ) : null}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          <Button
                            variant="outline"
                            className="text-caption font-semibold"
                            onClick={() => setArticleId(a.articleId)}
                          >
                            Đọc toàn văn bài viết →
                          </Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </Section>
          </div>
        ) : null}

        {/* 8. Section: Lộ trình 4 Bước Gia nhập Chuẩn mực */}
        <Section
          id="roadmap"
          kicker="QUY TRÌNH KẾT NẠP"
          title="Quy trình 4 Bước Gia nhập Hiệp hội"
          subtitle="Đăng ký tài khoản chưa tạo tư cách hội viên. Sau khi hồ sơ doanh nghiệp được duyệt, bạn tự chọn hiệp hội để xin gia nhập."
        >
          <div className="grid gap-5 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Đăng ký tài khoản doanh nghiệp',
                desc: 'Tạo tài khoản doanh nghiệp và xác thực email. Tài khoản chưa gắn với hiệp hội nào.',
              },
              {
                step: '02',
                title: 'Nộp hồ sơ doanh nghiệp',
                desc: 'Hoàn thiện thông tin và giấy tờ doanh nghiệp để quản trị nền tảng xét duyệt. Nếu được yêu cầu bổ sung, cập nhật và gửi lại hồ sơ.',
              },
              {
                step: '03',
                title: 'Chọn hiệp hội và gửi yêu cầu',
                desc: 'Sau khi hồ sơ được duyệt, tự chọn hiệp hội trong danh sách và gửi yêu cầu gia nhập. Hiệp hội xem hồ sơ đã duyệt để quyết định tiếp nhận.',
              },
              {
                step: '04',
                title: 'Chọn gói và thanh toán',
                desc: 'Khi hiệp hội chấp nhận, chọn gói hội viên và thanh toán. Tư cách hội viên được kích hoạt khi hệ thống xác nhận thanh toán thành công.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white font-serif font-bold text-base mb-4">
                    {item.step}
                  </div>
                  <h4 className="text-body-lg font-bold text-slate-900">{item.title}</h4>
                  <p className="mt-2 text-body text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-slate-200/80 bg-white p-5 text-center text-body text-slate-600 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="font-medium text-slate-700">
              Tạo tài khoản trước, chọn hiệp hội sau khi hồ sơ doanh nghiệp được duyệt.
            </span>
            <Link
              to={registrationPath}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-button text-white hover:bg-slate-800 transition shrink-0"
            >
              <span>{registrationLabel}</span>
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
        </Section>

        {/* 9. Section: Danh bạ Hội viên Tiêu biểu */}
        {landing?.showFeaturedMembers &&
        membership.data &&
        membership.data.featuredMembers.length > 0 ? (
          <Section
            id="members"
            kicker="MẠNG LƯỚI DOANH NGHIỆP"
            title="Hội viên Tiêu biểu"
            subtitle="Các doanh nghiệp thành viên đang tích cực đồng hành và tham gia chuỗi xúc tiến thương mại."
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {membership.data.featuredMembers.map((m) => (
                <div
                  key={m.companyId}
                  className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800 font-bold text-body">
                    {m.displayName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900 text-body">
                      {m.displayName}
                    </p>
                    <p className="text-caption text-emerald-700 font-medium">
                      ✓ Đã xác thực pháp lý
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        ) : null}
      </main>

      {/* 10. Institutional Footer */}
      <footer id="contact" className="border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            {/* Column 1: Association Crest & Mandate */}
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-white font-serif font-bold text-base">
                  {monogram}
                </div>
                <div>
                  <p className="font-bold text-white text-body-lg leading-snug">
                    {site.displayName}
                  </p>
                  <p className="text-caption text-slate-400">
                    {site.shortName ? `${site.shortName} · ` : ''}Tổ chức Hội viên chính thức
                  </p>
                </div>
              </div>
              <p className="text-body text-slate-400 leading-relaxed">
                Đại diện, bảo vệ quyền lợi hợp pháp của cộng đồng doanh nhân hội viên. Cầu nối tin
                cậy giữa chính quyền và doanh nghiệp trong các hoạt động xúc tiến giao thương và
                phát triển kinh tế.
              </p>
            </div>

            {/* Column 2: Secretariat Office */}
            <div className="md:col-span-4 space-y-3">
              <p className="text-caption font-bold tracking-wider uppercase text-slate-200">
                Văn phòng Thường trực Hiệp hội
              </p>
              {contact.length > 0 ? (
                <dl className="space-y-2 text-body">
                  {contact.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-caption text-slate-400">{label}:</dt>
                      <dd className="font-medium text-slate-200">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-caption text-slate-400">
                  Địa chỉ văn phòng và kênh liên lạc đang được cập nhật bởi Ban Thư ký.
                </p>
              )}
            </div>

            {/* Column 3: Member Services & Legal Trust */}
            <div className="md:col-span-3 space-y-3">
              <p className="text-caption font-bold tracking-wider uppercase text-slate-200">
                Dịch vụ & Pháp lý
              </p>
              <ul className="space-y-2 text-body text-slate-400">
                <li>
                  <a href="#about" className="hover:text-white transition">
                    Quy chế hoạt động
                  </a>
                </li>
                <li>
                  <a href="#packages" className="hover:text-white transition">
                    Chính sách hội phí niên liễm
                  </a>
                </li>
                <li>
                  <a href="#roadmap" className="hover:text-white transition">
                    Quy trình thẩm định hồ sơ
                  </a>
                </li>
                <li className="pt-2 text-caption text-slate-400">
                  Vận hành trên nền tảng{' '}
                  <span className="font-semibold text-slate-200">BizConnect</span> theo tiêu chuẩn
                  an toàn thông tin doanh nghiệp.
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-slate-900 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-caption text-slate-400">
            <p>
              © {new Date().getFullYear()} {site.displayName}. Bản quyền được bảo lưu.
            </p>
            <p>Hệ thống Quản trị & Kết nối Hội viên Hiệp hội Doanh nghiệp</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
