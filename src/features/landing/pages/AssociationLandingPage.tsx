import { useCallback, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/core/auth';
import type { TenantSite } from '@/core/tenantSite';
import { authPaths } from '@/features/auth';
import { tenantColorStyle } from '@/features/tenant/model/tenantColors';
import { APP_ENTRY_PATH } from '@/shared/constants/appEntry';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { buttonClassName, TEXT_LINK_CLASS } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import { formatMoney } from '@/shared/utils/formatMoney';
import {
  portalApi,
  type PublicBenefitLimit,
  type PublicCommunityLanding,
  type PublicMembershipLanding,
} from '../api/portalApi';

/** How many items each section asks for; display bounds only, the association chooses the content. */
const LIMITS = { featured: 12, events: 6, articles: 6 } as const;
const JOIN_PATH = '/business/membership-applications/new';

const CYCLE: Record<string, string> = { MONTHLY: 'tháng', YEARLY: 'năm' };
const PERIOD: Record<string, string> = { MONTH: '/tháng', TERM: '/kỳ', NONE: '' };

function limitText(limit: PublicBenefitLimit) {
  return limit.limit === null
    ? `${limit.name}: không giới hạn`
    : `${limit.name}: ${limit.limit.toLocaleString('vi-VN')} ${limit.unit}${PERIOD[limit.resetPeriod] ?? ''}`;
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6"
    >
      <h2 id={`${id}-title`} className="mb-6 text-h2 font-bold text-fg">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * `/` on an association portal (`<subdomain>.<base domain>`): the association's own public page. Every text,
 * number and list comes from that association's data; sections follow its landing settings.
 */
export function AssociationLandingPage({ site }: { site: TenantSite }) {
  const { status } = useAuth();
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
  const name = site.shortName ? `${site.displayName} (${site.shortName})` : site.displayName;
  const signedIn = status === 'authenticated';
  const contact = [
    site.addressText ? ['Địa chỉ', site.addressText] : null,
    site.contactPhone ? ['Điện thoại', site.contactPhone] : null,
    site.contactEmail ? ['Email', site.contactEmail] : null,
  ].filter((x): x is [string, string] => x !== null);

  return (
    <div className="min-h-screen bg-page text-fg" style={tenantColorStyle(site)}>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <p className="text-body-lg font-bold">{site.shortName ?? site.displayName}</p>
          <nav aria-label="Mục trang" className="flex flex-wrap gap-4 text-body">
            <a href="#about" className={TEXT_LINK_CLASS}>
              Giới thiệu
            </a>
            {landing?.showPackages ? (
              <a href="#packages" className={TEXT_LINK_CLASS}>
                Gói hội viên
              </a>
            ) : null}
            {landing?.showEvents ? (
              <a href="#events" className={TEXT_LINK_CLASS}>
                Sự kiện
              </a>
            ) : null}
            {landing?.showNews ? (
              <a href="#news" className={TEXT_LINK_CLASS}>
                Tin tức
              </a>
            ) : null}
            <a href="#contact" className={TEXT_LINK_CLASS}>
              Liên hệ
            </a>
          </nav>
          <div className="flex gap-2">
            {signedIn ? (
              <Link to={APP_ENTRY_PATH} className={buttonClassName('primary')}>
                Vào ứng dụng
              </Link>
            ) : (
              <>
                <Link to={authPaths.login} className={buttonClassName('outline')}>
                  Đăng nhập
                </Link>
                <Link to={authPaths.register} className={buttonClassName('primary')}>
                  Đăng ký gia nhập
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="bg-primary-subtle">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <h1 className="text-display font-bold text-fg">{name}</h1>
            {landing?.tagline ? (
              <p className="mt-4 max-w-3xl text-body-lg text-fg-secondary">{landing.tagline}</p>
            ) : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={signedIn ? JOIN_PATH : authPaths.register}
                className={buttonClassName('primary')}
              >
                Trở thành hội viên
              </Link>
              {site.websiteUrl ? (
                <a
                  href={site.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClassName('outline')}
                >
                  Website hiệp hội
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <Section id="about" title="Giới thiệu">
          {site.description ? (
            <p className="whitespace-pre-line text-body-lg text-fg-secondary">{site.description}</p>
          ) : (
            <p className="text-fg-secondary">Hiệp hội chưa cập nhật phần giới thiệu.</p>
          )}
          {landing?.showMemberCount && membership.data ? (
            <p className="mt-6 text-h3 font-semibold">
              {membership.data.activeMemberCount.toLocaleString('vi-VN')} doanh nghiệp hội viên đang
              hoạt động
            </p>
          ) : null}
        </Section>

        {landing?.showPackages ? (
          <Section id="packages" title="Gói hội viên & quyền lợi">
            {membership.status === 'error' ? (
              <p className="text-fg-secondary">
                Chưa tải được danh sách gói. Vui lòng thử lại sau.
              </p>
            ) : membership.data && membership.data.packages.length === 0 ? (
              <p className="text-fg-secondary">Hiệp hội chưa mở bán gói hội viên.</p>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {membership.data?.packages.map((p) => (
                  <li
                    key={p.packageId}
                    className="flex flex-col gap-3 rounded border border-border bg-surface p-5"
                  >
                    <h3 className="text-h3 font-semibold">{p.name}</h3>
                    {p.price !== null ? (
                      <p className="text-h2 font-bold text-primary">
                        {formatMoney(p.price)} đ
                        {p.billingCycle ? (
                          <span className="text-body font-normal text-fg-secondary">
                            {' '}
                            / {CYCLE[p.billingCycle] ?? p.billingCycle}
                          </span>
                        ) : null}
                      </p>
                    ) : null}
                    {p.description ? <p className="text-fg-secondary">{p.description}</p> : null}
                    {p.limits.length > 0 ? (
                      <ul className="list-disc pl-5 text-body">
                        {p.limits.map((l) => (
                          <li key={l.name}>{limitText(l)}</li>
                        ))}
                      </ul>
                    ) : null}
                    {p.benefits ? (
                      <p className="whitespace-pre-line text-caption text-fg-secondary">
                        {p.benefits}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        {landing?.showEvents ? (
          <Section id="events" title="Sự kiện sắp tới">
            {community.data && community.data.events.length === 0 ? (
              <p className="text-fg-secondary">Chưa có sự kiện công khai sắp diễn ra.</p>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {community.data?.events.map((ev) => (
                  <li key={ev.eventId} className="rounded border border-border bg-surface p-5">
                    <h3 className="text-h3 font-semibold">{ev.title}</h3>
                    <p className="mt-1 text-caption text-fg-secondary">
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
                      <p className="mt-2 line-clamp-3 text-body text-fg-secondary">
                        {ev.description}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        {landing?.showNews ? (
          <Section id="news" title="Tin tức">
            {community.data && community.data.articles.length === 0 ? (
              <p className="text-fg-secondary">Chưa có bài viết công khai.</p>
            ) : (
              <ul className="divide-y divide-border rounded border border-border bg-surface">
                {community.data?.articles.map((a) => (
                  <li key={a.articleId} className="p-5">
                    <h3 className="text-body-lg font-semibold">{a.title}</h3>
                    <p className="text-caption text-fg-secondary">
                      {formatDateTime(a.publishedAt)}
                    </p>
                    {a.summary ? (
                      <p className="mt-1 text-body text-fg-secondary">{a.summary}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        <Section id="join" title="Quy trình gia nhập">
          <ol className="grid gap-4 md:grid-cols-4">
            {[
              [
                'Tạo tài khoản doanh nghiệp',
                'Đăng ký tài khoản và nộp hồ sơ doanh nghiệp trên BizConnect.',
              ],
              ['Duyệt hồ sơ', 'Ban quản trị nền tảng xác minh hồ sơ doanh nghiệp.'],
              [
                'Gửi yêu cầu gia nhập',
                `Chọn ${site.shortName ?? site.displayName} và gửi yêu cầu.`,
              ],
              [
                'Chọn gói & thanh toán',
                'Hiệp hội chấp nhận; doanh nghiệp chọn gói và thanh toán trực tuyến.',
              ],
            ].map(([title, text], index) => (
              <li key={title} className="rounded border border-border bg-surface p-5">
                <p className="text-caption font-semibold text-primary">Bước {index + 1}</p>
                <p className="mt-1 font-semibold">{title}</p>
                <p className="mt-1 text-caption text-fg-secondary">{text}</p>
              </li>
            ))}
          </ol>
        </Section>

        {landing?.showFeaturedMembers &&
        membership.data &&
        membership.data.featuredMembers.length > 0 ? (
          <Section id="members" title="Hội viên tiêu biểu">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {membership.data.featuredMembers.map((m) => (
                <li key={m.companyId} className="rounded border border-border bg-surface p-4">
                  {m.websiteUrl ? (
                    <a
                      href={m.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={TEXT_LINK_CLASS}
                    >
                      {m.displayName}
                    </a>
                  ) : (
                    <span className="font-semibold">{m.displayName}</span>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </main>

      <footer id="contact" className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-10 sm:px-6">
          <p className="text-h3 font-semibold">{site.displayName}</p>
          {contact.length > 0 ? (
            <dl className="grid gap-2 sm:grid-cols-3">
              {contact.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-caption text-fg-secondary">{label}</dt>
                  <dd className="text-body">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <p className="text-caption text-fg-secondary">Vận hành trên BizConnect.</p>
        </div>
      </footer>
    </div>
  );
}
