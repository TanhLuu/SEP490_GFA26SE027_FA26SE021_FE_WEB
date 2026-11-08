import type { ReactNode } from 'react';
import type { TenantSite } from '@/core/tenantSite';
import { Button, Icon } from '@/shared/ui';
import { BrandImage } from '@/shared/ui/BrandImage';
import { formatDateTime } from '@/shared/utils/formatDateTime';
import type { PublicCommunityLanding, PublicMembershipLanding } from '../api/portalApi';
import { BRAND_SURFACE, initials } from '../model/portalIdentity';
import { PublicPackageBenefits } from './PublicPackageDetails';
import { PublicPackagePrice } from './PublicPackagePrice';

function parseEventDate(dateStr: string): { day: string; month: string } {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { day: '--', month: 'Th --' };
  return { day: String(d.getDate()).padStart(2, '0'), month: `Th ${d.getMonth() + 1}` };
}

export function Section({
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
      className={`scroll-mt-40 ${tinted ? 'border-y border-border bg-surface' : ''}`}
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <div className="mb-8 max-w-2xl sm:mb-10">
          <p className="portal-section-kicker text-caption font-semibold uppercase tracking-[0.2em]">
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

export function Notice({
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

/** Packages the association sells; details open in a dialog owned by the page. */
export function LandingPackageList({
  packages,
  onSelect,
}: {
  packages: PublicMembershipLanding['packages'];
  onSelect: (packageId: string) => void;
}) {
  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {packages.map((p) => (
        <li
          key={p.packageId}
          className="portal-package-card group flex flex-col gap-4 rounded-2xl border border-border bg-[#f8fafd] p-6 transition-all duration-200 hover:-translate-y-1 hover:bg-surface hover:shadow-card"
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
            <Button
              variant="secondary"
              className="portal-secondary-action min-h-11"
              aria-label={`Xem chi tiết gói: ${p.name}`}
              onClick={() => onSelect(p.packageId)}
            >
              Xem chi tiết
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LandingEventList({ events }: { events: PublicCommunityLanding['events'] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {events.map((ev) => {
        const date = parseEventDate(ev.startsAt);
        return (
          <li
            key={ev.eventId}
            className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-4 transition-shadow duration-200 hover:shadow-card sm:gap-5 sm:p-5"
          >
            <div
              aria-hidden="true"
              className="portal-event-date flex h-20 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl sm:w-[4.5rem]"
            >
              <span className="text-caption font-medium uppercase tracking-widest">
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
                <p className="line-clamp-2 pt-1 text-body text-fg-secondary">{ev.description}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** How a business becomes a member, then a link back to the main BizConnect site. */
export function LandingJoinSteps({ homeHref }: { homeHref: string }) {
  return (
    <>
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
            className="portal-join-step flex flex-col gap-3 rounded-2xl bg-surface p-5 sm:p-6"
          >
            <span
              aria-hidden="true"
              className="portal-step-number inline-flex h-10 w-10 items-center justify-center rounded-xl text-body-lg font-semibold"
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
          Khám phá các chức năng dành cho doanh nghiệp trên BizConnect.
        </p>
        <a
          href={homeHref}
          className="relative inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-body-lg font-semibold text-primary transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          Về trang chính BizConnect
          <Icon name="arrowRight" className="h-4 w-4" />
        </a>
      </div>
    </>
  );
}

export function LandingFeaturedMembers({
  members,
}: {
  members: PublicMembershipLanding['featuredMembers'];
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {members.map((m) => (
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
  );
}

export function LandingFooter({
  site,
  contact,
}: {
  site: TenantSite;
  contact: readonly (readonly [string, string])[];
}) {
  const monogram = initials(site.shortName || site.displayName) || 'HH';
  return (
    <footer id="contact" className={`scroll-mt-40 text-white/80 ${BRAND_SURFACE}`}>
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_2fr]">
        <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/30">
              <BrandImage
                src={site.logoUrl}
                alt={`Logo ${site.displayName}`}
                className="h-full w-full object-contain"
                fallback={
                  <span
                    aria-hidden="true"
                    className="inline-flex h-full w-full items-center justify-center font-serif text-white"
                  >
                    {monogram}
                  </span>
                }
              />
            </span>
            <p className="portal-association-name min-w-0 text-body-lg font-semibold text-white">
              {site.displayName}
            </p>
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
  );
}
