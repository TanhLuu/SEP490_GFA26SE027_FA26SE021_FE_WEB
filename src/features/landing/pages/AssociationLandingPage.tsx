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
import { LegalVerifiedBadge } from '../components/LegalVerifiedBadge';
import { PublicPackageBenefits, PublicPackageDialog } from '../components/PublicPackageDetails';
import {
  portalApi,
  type PublicCommunityLanding,
  type PublicMembershipLanding,
} from '../api/portalApi';

/** Display bounds only; the association chooses the content. */
const LIMITS = { featured: 12, events: 6, articles: 6 } as const;
const JOIN_PATH = '/business/membership-applications/new';

/** Deep surface in the association's own color (tenantColorStyle keeps it readable with white). */
const BRAND_SURFACE = 'bg-[color-mix(in_srgb,var(--bc-color-action-primary)_78%,#050b18)]';
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

function parseEventDate(dateStr: string): { day: string; month: string } {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { day: '--', month: 'Th --' };
  return { day: String(d.getDate()).padStart(2, '0'), month: `Th ${d.getMonth() + 1}` };
}

function initials(value: string) {
  const words = value.split(/\s+/).filter((word) => /^\p{L}/u.test(word));
  // A one-word short name is usually an acronym (HBBA): keep its first two letters.
  if (words.length === 1) return (words[0] ?? '').slice(0, 2).toUpperCase();
  return words
    .slice(-2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}

function Section({
  id,
  kicker,
  title,
  subtitle,
  children,
  tinted = false,
}: {
  id: string;
  kicker: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  tinted?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-20 ${tinted ? 'border-y border-border bg-surface' : ''}`}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="mb-10 max-w-2xl">
          <p className="text-caption font-semibold uppercase tracking-[0.2em] text-primary">
            {kicker}
          </p>
          <h2
            id={`${id}-title`}
            className="mt-3 font-serif text-[2rem] font-medium leading-tight text-fg sm:text-[2.5rem]"
          >
            {title}
          </h2>
          {subtitle ? <p className="mt-3 text-body-lg text-fg-secondary">{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

function Notice({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'danger';
}) {
  return (
    <div
      className={`rounded-2xl border p-6 text-body ${tone === 'danger' ? 'border-danger/30 bg-danger/5 text-fg' : 'border-border bg-surface text-fg-secondary'}`}
    >
      {children}
    </div>
  );
}

/**
 * `/` on an association portal (`<subdomain>.<base domain>`): the association's own public page,
 * in the association's colors. Everything shown comes from the association's data and settings.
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
  // Package cards and the phone bar invite to join; signed-in visitors keep their own next step.
  const joinLabel = signedIn ? registrationLabel : 'Đăng ký gia nhập';
  const monogram = initials(site.shortName || site.displayName) || 'HH';

  const contact = [
    site.addressText ? ['Địa chỉ', site.addressText] : null,
    site.contactPhone ? ['Điện thoại', site.contactPhone] : null,
    site.contactEmail ? ['Email', site.contactEmail] : null,
  ].filter((x): x is [string, string] => x !== null);

  const navItems = [
    { href: '#about', label: 'Giới thiệu', show: true },
    { href: '#packages', label: 'Gói hội viên', show: !!landing?.showPackages },
    { href: '#events', label: 'Sự kiện', show: !!landing?.showEvents },
    { href: '#news', label: 'Tin tức', show: !!landing?.showNews },
    { href: '#join', label: 'Quy trình gia nhập', show: true },
    { href: '#contact', label: 'Liên hệ', show: true },
  ].filter((item) => item.show);
  const memberCount =
    landing?.showMemberCount && membership.data
      ? `${membership.data.activeMemberCount.toLocaleString('vi-VN')} doanh nghiệp hội viên đang hoạt động`
      : null;

  return (
    <div
      className="min-h-screen scroll-smooth bg-[#f4f6fa] pb-24 text-fg antialiased md:pb-0"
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

      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <a
            href="#main-content"
            className={`flex min-w-0 flex-[1_1_0%] items-center gap-3 rounded-xl xl:flex-none ${FOCUS}`}
          >
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary font-serif text-base text-fg-on-action"
            >
              {monogram}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-body font-bold text-fg">{site.displayName}</span>
              {site.shortName ? (
                <span className="block truncate text-caption text-fg-muted">{site.shortName}</span>
              ) : null}
            </span>
          </a>
          <div className="ml-auto flex items-center gap-2 xl:order-3">
            {signedIn ? null : (
              <Link
                to={authPaths.login}
                className={`inline-flex h-10 items-center rounded-xl px-3.5 text-body font-semibold text-fg transition-colors hover:bg-subtle ${FOCUS}`}
              >
                Đăng nhập
              </Link>
            )}
            <Link
              to={registrationPath}
              className={`hidden h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-body font-semibold text-fg-on-action transition-colors hover:bg-primary-hover sm:inline-flex ${FOCUS}`}
            >
              {registrationLabel}
            </Link>
          </div>
          <nav
            aria-label="Mục trang"
            className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 xl:order-2 xl:mx-0 xl:w-auto xl:flex-1 xl:justify-center xl:px-0"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-2 text-body font-medium text-fg-secondary transition-colors hover:bg-subtle hover:text-fg ${FOCUS}`}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className={`relative overflow-hidden text-white ${BRAND_SURFACE}`}>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-48 -top-56 h-[40rem] w-[40rem] rounded-full border border-white/15"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-32 h-[26rem] w-[26rem] rounded-full border border-white/10"
          />
          <div className="relative mx-auto flex w-full max-w-6xl flex-wrap items-center gap-10 px-4 py-16 sm:px-6 lg:py-24">
            <div className="min-w-0 flex-[999_1_32rem]">
              <p className="flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.24em] text-white/75">
                <span aria-hidden="true" className="h-px w-8 bg-white/60" />
                Hiệp hội doanh nghiệp
              </p>
              <h1 className="mt-5 font-serif text-[2.25rem] font-medium leading-[1.12] sm:text-[3.25rem] lg:text-[3.75rem]">
                {name}
              </h1>
              <div className="mt-4">
                <LegalVerifiedBadge tenantId={site.tenantId} />
              </div>
              {landing?.tagline ? (
                <p className="mt-5 max-w-2xl text-body-lg text-white/80 sm:text-[1.125rem] sm:leading-8">
                  {landing.tagline}
                </p>
              ) : null}
              <div className="mt-9 flex flex-wrap gap-3">
                <Link
                  to={registrationPath}
                  className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-body-lg font-semibold text-primary shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  {registrationLabel}
                  <Icon name="arrowRight" className="h-4 w-4" />
                </Link>
                {landing?.showPackages ? (
                  <a
                    href="#packages"
                    className="inline-flex h-12 items-center rounded-2xl border border-white/30 px-6 text-body-lg font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    Xem gói hội viên
                  </a>
                ) : null}
              </div>
            </div>
            {memberCount ? (
              <aside
                aria-label="Quy mô hội viên"
                className="flex-[1_1_18rem] rounded-3xl border border-white/15 bg-white/[0.07] p-7"
              >
                <Icon name="members" className="h-7 w-7 text-white/70" />
                <p className="mt-4 font-serif text-[1.75rem] leading-snug">{memberCount}</p>
              </aside>
            ) : null}
          </div>
        </section>

        <Section id="about" kicker="Về hiệp hội" title="Giới thiệu">
          <div className="max-w-3xl">
            {site.description ? (
              <p className="whitespace-pre-line text-body-lg leading-8 text-fg-secondary">
                {site.description}
              </p>
            ) : (
              <p className="text-fg-secondary">Hiệp hội chưa cập nhật phần giới thiệu.</p>
            )}
          </div>
        </Section>

        {landing?.showPackages ? (
          <Section
            id="packages"
            tinted
            kicker="Gói hội viên"
            title="Gói hội viên & quyền lợi"
            subtitle="Giá và quyền lợi của từng gói hiệp hội đang mở."
          >
            {membership.status === 'error' ? (
              <Notice tone="danger">Chưa tải được danh sách gói. Vui lòng thử lại sau.</Notice>
            ) : membership.data && membership.data.packages.length === 0 ? (
              <Notice>Hiệp hội chưa mở bán gói hội viên.</Notice>
            ) : (
              <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {membership.data?.packages.map((p) => (
                  <li
                    key={p.packageId}
                    className="group flex flex-col gap-4 rounded-3xl border border-border bg-[#f8fafd] p-6 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:bg-surface hover:shadow-[0_18px_40px_rgb(14_35_71/0.1)]"
                  >
                    <h3 className="font-serif text-[1.5rem] leading-snug text-fg">{p.name}</h3>
                    <PublicPackagePrice pkg={p} />
                    {p.description ? (
                      <p className="line-clamp-3 text-body text-fg-secondary">{p.description}</p>
                    ) : null}
                    {p.limits.length > 0 ? (
                      <div className="border-t border-border pt-4">
                        <PublicPackageBenefits limits={p.limits} preview />
                      </div>
                    ) : null}
                    <div className="mt-auto flex flex-col gap-2 pt-2">
                      <Link
                        to={registrationPath}
                        className={`inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-body font-semibold text-fg-on-action transition-colors hover:bg-primary-hover ${FOCUS}`}
                      >
                        {joinLabel}
                      </Link>
                      <Button
                        variant="ghost"
                        aria-label={`Xem chi tiết gói: ${p.name}`}
                        onClick={() =>
                          setPackageSelection({ tenantId: site.tenantId, packageId: p.packageId })
                        }
                      >
                        Xem chi tiết
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        {landing?.showEvents ? (
          <Section id="events" kicker="Sự kiện" title="Sự kiện sắp tới">
            {community.data && community.data.events.length === 0 ? (
              <Notice>Chưa có sự kiện công khai sắp diễn ra.</Notice>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {community.data?.events.map((ev) => {
                  const date = parseEventDate(ev.startsAt);
                  return (
                    <li
                      key={ev.eventId}
                      className="flex gap-5 rounded-3xl border border-border bg-surface p-5 transition-shadow duration-200 hover:shadow-[0_14px_32px_rgb(14_35_71/0.08)]"
                    >
                      <div
                        aria-hidden="true"
                        className={`flex h-20 w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl text-white ${BRAND_SURFACE}`}
                      >
                        <span className="text-[0.6875rem] uppercase tracking-widest text-white/70">
                          {date.month}
                        </span>
                        <span className="font-serif text-[1.75rem] leading-none">{date.day}</span>
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <h3 className="text-title text-fg">{ev.title}</h3>
                        <p className="text-caption text-fg-muted">
                          {formatDateTime(ev.startsAt)} – {formatDateTime(ev.endsAt)}
                        </p>
                        <p className="text-caption text-fg-secondary">
                          {ev.online
                            ? 'Trực tuyến'
                            : [ev.venueName, ev.addressText].filter(Boolean).join(', ') ||
                              'Địa điểm sẽ thông báo'}
                          {ev.paymentRequired ? ' · Có thu phí' : ' · Miễn phí'}
                          {ev.registrationOpen ? ' · Đang mở đăng ký' : ''}
                        </p>
                        {ev.description ? (
                          <p className="line-clamp-2 pt-1 text-body text-fg-secondary">
                            {ev.description}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        ) : null}

        {landing?.showNews ? (
          <Section id="news" tinted kicker="Bản tin" title="Tin tức">
            {community.status === 'error' ? (
              <div role="alert" className="space-y-3">
                <Notice tone="danger">Chưa tải được tin tức. Vui lòng thử lại.</Notice>
                <Button variant="outline" onClick={community.reload}>
                  Thử lại
                </Button>
              </div>
            ) : community.status === 'loading' && !community.data ? (
              <p role="status" className="text-fg-secondary">
                Đang tải tin tức…
              </p>
            ) : community.data && community.data.articles.length === 0 ? (
              <Notice>Chưa có bài viết công khai.</Notice>
            ) : (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {community.data?.articles.map((a) => (
                  <li
                    key={a.articleId}
                    className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-[#f8fafd] transition-all duration-200 hover:-translate-y-1 hover:bg-surface hover:shadow-[0_18px_40px_rgb(14_35_71/0.1)]"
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
                      <div
                        aria-hidden="true"
                        className="flex aspect-video w-full items-center justify-center bg-primary-subtle text-primary/50"
                      >
                        <Icon name="document" className="h-9 w-9" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col gap-2 p-5">
                      <p className="text-caption text-fg-muted">{formatDateTime(a.publishedAt)}</p>
                      <h3 className="font-serif text-[1.3rem] leading-snug text-fg">
                        <button
                          type="button"
                          className={`rounded text-left transition-colors hover:text-primary ${FOCUS}`}
                          onClick={() => setArticleId(a.articleId)}
                        >
                          {a.title}
                        </button>
                      </h3>
                      {a.summary ? (
                        <p className="line-clamp-3 text-body text-fg-secondary">{a.summary}</p>
                      ) : null}
                      <div className="mt-auto pt-3">
                        <Button
                          variant="outline"
                          aria-label={`Đọc bài viết: ${a.title}`}
                          onClick={() => setArticleId(a.articleId)}
                        >
                          Đọc bài viết
                          <Icon name="arrowRight" className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        <Section
          id="join"
          kicker="Quy trình gia nhập"
          title="4 bước trở thành hội viên"
          subtitle="Đăng ký tài khoản chưa tạo tư cách hội viên. Sau khi hồ sơ doanh nghiệp được duyệt, bạn tự chọn hiệp hội để xin gia nhập."
        >
          <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: 'Đăng ký tài khoản doanh nghiệp',
                desc: 'Tạo tài khoản doanh nghiệp và xác thực email. Tài khoản chưa gắn với hiệp hội nào.',
              },
              {
                title: 'Nộp hồ sơ doanh nghiệp',
                desc: 'Hoàn thiện thông tin và giấy tờ doanh nghiệp để quản trị nền tảng xét duyệt. Nếu được yêu cầu bổ sung, cập nhật và gửi lại hồ sơ.',
              },
              {
                title: 'Chọn hiệp hội và gửi yêu cầu',
                desc: 'Sau khi hồ sơ được duyệt, tự chọn hiệp hội trong danh sách và gửi yêu cầu gia nhập. Hiệp hội xem hồ sơ đã duyệt để quyết định tiếp nhận.',
              },
              {
                title: 'Chọn gói và thanh toán',
                desc: 'Khi hiệp hội chấp nhận, chọn gói hội viên và thanh toán. Tư cách hội viên được kích hoạt khi hệ thống xác nhận thanh toán thành công.',
              },
            ].map((item, index) => (
              <li
                key={item.title}
                className="flex flex-col gap-3 rounded-3xl bg-surface p-6 shadow-card"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full font-serif text-lg text-white ${BRAND_SURFACE}`}
                >
                  {index + 1}
                </span>
                <h3 className="text-title text-fg">{item.title}</h3>
                <p className="text-body text-fg-secondary">{item.desc}</p>
              </li>
            ))}
          </ol>
          <div
            className={`relative mt-10 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-[1.75rem] px-8 py-9 text-white ${BRAND_SURFACE}`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full border border-white/15"
            />
            <p className="relative max-w-xl font-serif text-[1.6rem] leading-snug">
              Tạo tài khoản trước, chọn hiệp hội sau khi hồ sơ doanh nghiệp được duyệt.
            </p>
            <Link
              to={registrationPath}
              className="relative inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-body-lg font-semibold text-primary transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              {registrationLabel}
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
        </Section>

        {landing?.showFeaturedMembers &&
        membership.data &&
        membership.data.featuredMembers.length > 0 ? (
          <Section id="members" tinted kicker="Mạng lưới" title="Hội viên tiêu biểu">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {membership.data.featuredMembers.map((m) => (
                <li
                  key={m.companyId}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-[#f8fafd] p-4"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-body font-bold text-primary"
                  >
                    {initials(m.displayName) || 'DN'}
                  </span>
                  <span className="min-w-0 truncate font-semibold text-fg">{m.displayName}</span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </main>

      <footer id="contact" className={`scroll-mt-20 text-white/80 ${BRAND_SURFACE}`}>
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_2fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/30 font-serif text-white"
              >
                {monogram}
              </span>
              <p className="text-body-lg font-semibold text-white">{site.displayName}</p>
            </div>
          </div>
          <div>
            <p className="text-caption font-semibold uppercase tracking-[0.2em] text-white/60">
              Liên hệ
            </p>
            {contact.length > 0 ? (
              <dl className="mt-4 grid gap-5 sm:grid-cols-3">
                {contact.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-caption text-white/60">{label}</dt>
                    <dd className="mt-1 break-words text-body text-white">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 text-body text-white/70">
                Hiệp hội chưa cập nhật thông tin liên hệ.
              </p>
            )}
          </div>
        </div>
        <div className="mx-auto w-full max-w-6xl border-t border-white/10 px-4 py-6 text-caption text-white/60 sm:px-6">
          Vận hành trên BizConnect.
        </div>
      </footer>

      {/* Phones keep the next step one tap away while reading. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pb-5 pt-3 backdrop-blur md:hidden">
        <Link
          to={registrationPath}
          className={`flex h-12 items-center justify-center rounded-2xl bg-primary text-body-lg font-semibold text-fg-on-action ${FOCUS}`}
        >
          {joinLabel}
        </Link>
      </div>
    </div>
  );
}
